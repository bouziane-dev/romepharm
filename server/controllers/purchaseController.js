const mongoose = require("mongoose");
const Product = require("../models/Product");
const PurchaseBatch = require("../models/PurchaseBatch");
const { escapeRegExp } = require("../utils/validation");
const { getInventorySummary, roundDA } = require("../utils/inventory");

const httpError = (message, status = 400) =>
  Object.assign(new Error(message), { status });

const parsePositiveInt = (value, label) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) {
    throw httpError(`${label} doit être un entier supérieur à 0.`);
  }
  return n;
};

const parseCost = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw httpError("Le prix d'achat unitaire doit être supérieur ou égal à 0.");
  }
  return roundDA(n);
};

const parseDate = (value) => {
  if (!value) return new Date();
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw httpError("Date d'achat invalide.");
  }
  return d;
};

const parseOptionalDate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw httpError("Date de péremption invalide.");
  }
  return d;
};

const withProduct = (batch) => {
  const obj = typeof batch.toObject === "function" ? batch.toObject() : { ...batch };
  if (obj.product && typeof obj.product === "object" && obj.product.name) {
    obj.productName = obj.product.name;
    obj.productCategory = obj.product.category;
    obj.productId = String(obj.product._id || obj.product.id);
  } else {
    obj.productId = String(obj.product);
  }
  return obj;
};

exports.list = async (req, res, next) => {
  try {
    const { product, search, from, to } = req.query;
    const filter = {};
    if (product && mongoose.Types.ObjectId.isValid(product)) {
      filter.product = product;
    }
    if (from || to) {
      filter.purchaseDate = {};
      if (from) {
        const d = new Date(from);
        if (!Number.isNaN(d.getTime())) filter.purchaseDate.$gte = d;
      }
      if (to) {
        const d = new Date(to);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          filter.purchaseDate.$lte = d;
        }
      }
    }

    let batches = await PurchaseBatch.find(filter)
      .populate("product", "name category")
      .sort({ purchaseDate: -1, createdAt: -1 })
      .lean();

    if (search) {
      const regex = new RegExp(escapeRegExp(search), "i");
      batches = batches.filter(
        (b) =>
          regex.test(b.product?.name || "") ||
          regex.test(b.reference || "") ||
          regex.test(b.supplier || "") ||
          regex.test(b.note || "")
      );
    }

    res.json(batches.map(withProduct));
  } catch (error) {
    next(error);
  }
};

exports.forProduct = async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      throw httpError("Produit introuvable.", 404);
    }
    const product = await Product.findById(productId).lean();
    if (!product) {
      throw httpError("Produit introuvable.", 404);
    }

    const batches = await PurchaseBatch.find({ product: productId })
      .sort({ purchaseDate: 1, createdAt: 1, _id: 1 })
      .lean();
    const summary = await getInventorySummary();
    const inv = summary.byProduct.get(String(productId)) || {
      trackedStock: 0,
      untrackedStock: 0,
      batchCount: 0,
      inventoryValue: 0,
      purchaseSpend: 0,
    };

    res.json({
      productId: String(product._id),
      productName: product.name,
      untrackedStock: Number(product.untrackedStock) || 0,
      ...inv,
      batches,
    });
  } catch (error) {
    next(error);
  }
};

exports.create = async (req, res, next) => {
  try {
    const {
      product: productId,
      quantity,
      unitCost,
      sellingPrice,
      purchaseDate,
      expiryDate,
      reference,
      supplier,
      note,
    } = req.body;
    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      throw httpError("Sélectionnez un produit valide.");
    }
    const product = await Product.findById(productId);
    if (!product) {
      throw httpError("Produit introuvable.", 404);
    }

    const qty = parsePositiveInt(quantity, "La quantité achetée");
    const cost = parseCost(unitCost);
    const date = parseDate(purchaseDate);
    const expiry = parseOptionalDate(expiryDate);

    let nextSellingPrice = null;
    if (
      sellingPrice !== undefined &&
      sellingPrice !== null &&
      String(sellingPrice).trim() !== ""
    ) {
      nextSellingPrice = Number(sellingPrice);
      if (!Number.isFinite(nextSellingPrice) || nextSellingPrice <= 0) {
        throw httpError("Le prix de vente doit être supérieur à 0.");
      }
      nextSellingPrice = roundDA(nextSellingPrice);
    }

    const batch = await PurchaseBatch.create({
      product: product._id,
      quantity: qty,
      remainingQuantity: qty,
      unitCost: cost,
      purchaseDate: date,
      expiryDate: expiry,
      reference: typeof reference === "string" ? reference.trim().slice(0, 120) : "",
      supplier: typeof supplier === "string" ? supplier.trim().slice(0, 120) : "",
      note: typeof note === "string" ? note.trim().slice(0, 500) : "",
      createdBy: req.user._id,
    });

    try {
      if (nextSellingPrice !== null) {
        product.price = nextSellingPrice;
      }
      if (product.stock === "Rupture") {
        product.stock = "Disponible";
      }
      if (nextSellingPrice !== null || product.isModified()) {
        await product.save();
      }
    } catch (error) {
      await PurchaseBatch.deleteOne({ _id: batch._id }).catch(() => {});
      throw error;
    }

    res.status(201).json(withProduct(batch.toObject()));
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const batch = await PurchaseBatch.findById(req.params.id);
    if (!batch) {
      throw httpError("Lot d'achat introuvable.", 404);
    }

    const patch = {};
    const filter = { _id: batch._id };
    if (req.body.unitCost !== undefined) patch.unitCost = parseCost(req.body.unitCost);
    if (req.body.purchaseDate !== undefined) patch.purchaseDate = parseDate(req.body.purchaseDate);
    if (req.body.expiryDate !== undefined) patch.expiryDate = parseOptionalDate(req.body.expiryDate);
    if (req.body.reference !== undefined) {
      patch.reference = String(req.body.reference || "").trim().slice(0, 120);
    }
    if (req.body.supplier !== undefined) {
      patch.supplier = String(req.body.supplier || "").trim().slice(0, 120);
    }
    if (req.body.note !== undefined) {
      patch.note = String(req.body.note || "").trim().slice(0, 500);
    }
    if (req.body.quantity !== undefined) {
      const newQty = parsePositiveInt(req.body.quantity, "La quantité achetée");
      const consumed = Number(batch.quantity) - Number(batch.remainingQuantity);
      if (newQty < consumed) {
        throw httpError(
          `Impossible de réduire la quantité sous ${consumed} unité(s) déjà vendue(s).`
        );
      }
      patch.quantity = newQty;
      patch.remainingQuantity = newQty - consumed;
      // Guard against concurrent sales or another edit between the read and
      // the write: the lot must still have the exact counters we computed from.
      filter.quantity = batch.quantity;
      filter.remainingQuantity = batch.remainingQuantity;
    }

    const updated = await PurchaseBatch.findOneAndUpdate(filter, patch, {
      new: true,
      runValidators: true,
    }).populate("product", "name category");
    if (!updated) {
      throw httpError(
        "Ce lot a été modifié par une autre opération. Veuillez réessayer.",
        409
      );
    }

    res.json(withProduct(updated));
  } catch (error) {
    next(error);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const batch = await PurchaseBatch.findById(req.params.id);
    if (!batch) {
      throw httpError("Lot d'achat introuvable.", 404);
    }
    if (Number(batch.remainingQuantity) < Number(batch.quantity)) {
      throw httpError(
        "Ce lot a déjà été consommé par des ventes et ne peut pas être supprimé."
      );
    }
    await batch.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
};

exports.setUntrackedStock = async (req, res, next) => {
  try {
    const productId = req.params.productId || req.params.id;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      throw httpError("Produit introuvable.", 404);
    }
    const n = Number(req.body.quantity);
    if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
      throw httpError("Le stock initial doit être un entier supérieur ou égal à 0.");
    }
    const product = await Product.findByIdAndUpdate(
      productId,
      { untrackedStock: n },
      { new: true, runValidators: true }
    );
    if (!product) {
      throw httpError("Produit introuvable.", 404);
    }
    if (n > 0 && product.stock === "Rupture") {
      product.stock = "Disponible";
      await product.save();
    }
    res.json(product);
  } catch (error) {
    next(error);
  }
};
