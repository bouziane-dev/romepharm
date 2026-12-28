const Product = require("../models/Product");
const User = require("../models/User");
const PurchaseBatch = require("../models/PurchaseBatch");
const { escapeRegExp } = require("../utils/validation");
const { getInventorySummary } = require("../utils/inventory");

// Adds effectiveDiscount: the client's personal override for a product when
// one exists (including 0 %), otherwise the product's catalogue discount.
// Admins always see the catalogue discount. Also attaches live batch inventory
// (availableStock is null for legacy products with no recorded stock at all).
const withEffectiveDiscount = (products, user, inventoryByProduct = new Map()) => {
  const list = Array.isArray(products) ? products : [products];
  const overrides = new Map();
  if (user && user.role === "client" && Array.isArray(user.productDiscounts)) {
    for (const d of user.productDiscounts) {
      overrides.set(String(d.product), Number(d.discount));
    }
  }
  return list.map((product) => {
    const obj = typeof product.toObject === "function" ? product.toObject() : { ...product };
    const key = String(obj._id || obj.id);
    obj.effectiveDiscount = overrides.has(key)
      ? overrides.get(key)
      : Number(obj.discount) || 0;
    const inv = inventoryByProduct.get(key);
    obj.trackedStock = inv ? inv.trackedStock : 0;
    obj.untrackedStock = inv ? inv.untrackedStock : Number(obj.untrackedStock) || 0;
    obj.batchCount = inv ? inv.batchCount : 0;
    obj.inventoryValue = inv ? Math.round(inv.inventoryValue) : 0;
    obj.availableStock =
      inv && (inv.batchCount > 0 || inv.untrackedStock > 0)
        ? inv.trackedStock + inv.untrackedStock
        : null;
    return obj;
  });
};

exports.getAll = async (req, res, next) => {
  try {
    const { category, stock, search } = req.query;
    const filter = {};

    if (category && category !== "Toutes les catégories") {
      filter.category = category;
    }
    if (stock && stock !== "Tous les stocks") {
      filter.stock = stock;
    }
    if (search) {
      const regex = new RegExp(escapeRegExp(search), "i");
      filter.$or = [{ name: regex }, { detail: regex }];
    }

    const [products, user, inventory] = await Promise.all([
      Product.find(filter).sort({ createdAt: 1 }),
      req.user.role === "client"
        ? User.findById(req.user._id).select("role productDiscounts")
        : Promise.resolve(null),
      getInventorySummary(),
    ]);
    res.json(withEffectiveDiscount(products, user, inventory.byProduct));
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const [product, user, inventory] = await Promise.all([
      Product.findById(req.params.id),
      req.user.role === "client"
        ? User.findById(req.user._id).select("role productDiscounts")
        : Promise.resolve(null),
      getInventorySummary(),
    ]);
    if (!product) {
      return res.status(404).json({ message: "Produit introuvable." });
    }
    res.json(withEffectiveDiscount(product, user, inventory.byProduct)[0]);
  } catch (error) {
    next(error);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { name, detail, category, price, stock, discount, maxOrder } = req.body;

    if (!name || !price) {
      return res.status(400).json({ message: "Nom et prix requis." });
    }

    const product = await Product.create({
      name,
      detail,
      category,
      price,
      stock,
      discount: discount || 0,
      maxOrder: stock === "Stock limité" ? maxOrder : undefined,
    });

    res.status(201).json(product);
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!product) {
      return res.status(404).json({ message: "Produit introuvable." });
    }
    res.json(product);
  } catch (error) {
    next(error);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ message: "Produit introuvable." });
    }
    // Remove the product's purchase lots so they cannot linger as orphans.
    await PurchaseBatch.deleteMany({ product: product._id });
    res.json({ message: "Produit supprimé." });
  } catch (error) {
    next(error);
  }
};

exports.updateMaxOrder = async (req, res, next) => {
  try {
    const { maxOrder } = req.body;
    const parsed = Number.parseInt(maxOrder, 10);
    const value = Number.isNaN(parsed) ? 1 : Math.max(1, parsed);

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { maxOrder: value },
      { new: true, runValidators: true }
    );
    if (!product) {
      return res.status(404).json({ message: "Produit introuvable." });
    }
    res.json(product);
  } catch (error) {
    next(error);
  }
};
