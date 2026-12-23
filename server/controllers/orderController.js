const Order = require("../models/Order");
const Product = require("../models/Product");
const Notification = require("../models/Notification");
const User = require("../models/User");
const { escapeRegExp } = require("../utils/validation");

const generateOrderNumber = () => {
  const num = Math.floor(6000 + Math.random() * 3000);
  return `#${num}`;
};

const formatDate = () => {
  const d = new Date();
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hour = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} à ${hour}:${min}`;
};

exports.getAll = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (status && status !== "Tous") {
      filter.status = status;
    }
    if (search) {
      filter.orderNumber = new RegExp(escapeRegExp(search.replace("#", "")), "i");
    }

    if (req.user.role !== "admin") {
      filter.clientId = req.user._id;
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Commande introuvable." });
    }
    if (req.user.role !== "admin" && order.clientId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Accès refusé." });
    }
    res.json(order);
  } catch (error) {
    next(error);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { lines, delivery, notes, idempotencyKey } = req.body;

    if (!lines || !lines.length) {
      return res.status(400).json({ message: "La commande doit contenir au moins un article." });
    }

    // Idempotency: if the same buyer retries the same submission, return the
    // existing order instead of creating a duplicate.
    if (idempotencyKey) {
      const existing = await Order.findOne({
        idempotencyKey,
        clientId: req.user._id,
      });
      if (existing) {
        return res.status(200).json(existing);
      }
    }

    const productIds = lines.map((l) => l.id && l.id.toString());
    const [products, buyer] = await Promise.all([
      Product.find({ _id: { $in: productIds } }),
      User.findById(req.user._id).select("productDiscounts"),
    ]);
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));
    const overrides = new Map(
      (buyer?.productDiscounts || []).map((d) => [String(d.product), Number(d.discount)])
    );

    let total = 0;
    const validLines = lines.map((line) => {
      const quantity = Number(line.quantity);
      if (!quantity || quantity < 1) {
        throw Object.assign(new Error("La quantité d'un article doit être supérieure à 0."), {
          status: 400,
        });
      }

      const product = productMap.get(String(line.id || "").toString());
      if (!product) {
        throw Object.assign(new Error("Un article de la commande est introuvable."), {
          status: 400,
        });
      }

      let quantityCap = quantity;
      if (product.stock === "Stock limité" && product.maxOrder) {
        quantityCap = Math.min(quantity, product.maxOrder);
      }

      if (product.stock === "En arrivée") {
        throw Object.assign(
          new Error(`Le produit "${product.name}" n'est pas encore disponible à la commande.`),
          { status: 400 }
        );
      }

      // Authoritative pricing from the catalogue — never trust client-supplied
      // price/discount values.
      const price = Number(product.price) || 0;
      if (price <= 0) {
        throw Object.assign(new Error("Le prix d'un article est invalide."), { status: 400 });
      }

      const override = overrides.get(product._id.toString());
      const discount = override !== undefined ? override : Number(product.discount) || 0;
      const unit = discount > 0 && discount < 100 ? price - (price * discount) / 100 : price;
      total += Math.round(unit * quantityCap);

      return {
        id: product._id.toString(),
        name: product.name,
        detail: product.detail,
        category: product.category,
        price,
        discount,
        quantity: quantityCap,
        art: product.art,
        stock: product.stock,
        maxOrder: product.maxOrder,
      };
    });

    if (total <= 0) {
      return res.status(400).json({ message: "Le total de la commande est invalide." });
    }

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      total,
      delivery: delivery || "livraison",
      notes,
      lines: validLines,
      clientId: req.user._id,
      idempotencyKey: idempotencyKey || undefined,
      eta: "Livraison estimée sous 24 h",
      statusHistory: [
        {
          status: "En attente",
          at: new Date(),
          note: "Commande enregistrée",
        },
      ],
    });

    await Notification.create({
      type: "order",
      title: `Commande ${order.orderNumber} reçue`,
      message: "Votre commande a bien été enregistrée et est en attente de confirmation.",
      time: "À l'instant",
      userId: req.user._id,
    });

    const admins = await User.find({ role: "admin" });
    await Notification.create(
      admins.map((a) => ({
        type: "order",
        title: `Nouvelle commande ${order.orderNumber}`,
        message: `${req.user.name} a passé une commande en attente de confirmation.`,
        time: "À l'instant",
        userId: a._id,
      }))
    );

    res.status(201).json(order);
  } catch (error) {
    next(error);
  }
};

exports.confirm = async (req, res, next) => {
  try {
    const { deliveryPrice } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Commande introuvable." });
    }
    if (order.status !== "En attente") {
      return res.status(400).json({ message: `Impossible de confirmer une commande en statut "${order.status}".` });
    }

    order.status = "Confirmée";
    if (deliveryPrice !== undefined) order.deliveryPrice = deliveryPrice;
    order.statusHistory.push({
      status: "Confirmée",
      at: new Date(),
      note: deliveryPrice !== undefined ? `Prix de livraison: ${deliveryPrice} DA` : "Commande confirmée",
    });
    await order.save();

    await Notification.create({
      type: "order",
      title: `Commande ${order.orderNumber} confirmée`,
      message: deliveryPrice !== undefined ? `Prix de livraison: ${deliveryPrice} DA. Préparation en cours.` : "Préparation en cours.",
      time: "À l'instant",
      userId: order.clientId,
    });

    res.json(order);
  } catch (error) {
    next(error);
  }
};

exports.cancel = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Commande introuvable." });
    }
    if (order.status !== "En attente" && order.status !== "Confirmée") {
      return res.status(400).json({ message: `Impossible d'annuler une commande en statut "${order.status}".` });
    }

    order.status = "Annulée";
    order.statusHistory.push({
      status: "Annulée",
      at: new Date(),
      note: "Annulée par le fournisseur",
    });
    await order.save();

    await Notification.create({
      type: "order",
      title: `Commande ${order.orderNumber} annulée`,
      message: "Votre commande a été annulée par le fournisseur.",
      time: "À l'instant",
      userId: order.clientId,
    });

    res.json(order);
  } catch (error) {
    next(error);
  }
};

exports.deliver = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Commande introuvable." });
    }
    if (order.status !== "Confirmée") {
      return res.status(400).json({ message: `Impossible de livrer une commande en statut "${order.status}".` });
    }

    order.status = "Livrée";
    order.statusHistory.push({
      status: "Livrée",
      at: new Date(),
      note: "Commande livrée",
    });
    await order.save();

    await Notification.create({
      type: "truck",
      title: `Commande ${order.orderNumber} livrée`,
      message: "Votre commande a été livrée dans votre officine.",
      time: "À l'instant",
      userId: order.clientId,
    });

    res.json(order);
  } catch (error) {
    next(error);
  }
};

exports.complete = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Commande introuvable." });
    }
    if (order.status !== "Livrée") {
      return res.status(400).json({ message: `Impossible de terminer une commande en statut "${order.status}".` });
    }
    if (
      req.user.role !== "admin" &&
      order.clientId?.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "Accès refusé." });
    }

    order.status = "Terminée";
    order.statusHistory.push({
      status: "Terminée",
      at: new Date(),
      note: "Commande confirmée comme reçue par le client",
    });
    await order.save();

    const admins = await User.find({ role: "admin" });
    await Notification.create(
      admins.map((a) => ({
        type: "order",
        title: `Commande ${order.orderNumber} réceptionnée`,
        message: `${req.user.name} a confirmé la réception de la commande.`,
        time: "À l'instant",
        userId: a._id,
      }))
    );

    res.json(order);
  } catch (error) {
    next(error);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Commande introuvable." });
    }

    await order.deleteOne();

    await Notification.deleteMany({
      title: new RegExp(escapeRegExp(order.orderNumber)),
    });

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
};

exports.archive = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Commande introuvable." });
    }
    if (order.status !== "Livrée" && order.status !== "Terminée") {
      return res.status(400).json({ message: `Impossible d'archiver une commande en statut "${order.status}".` });
    }

    order.status = "Archivée";
    order.statusHistory.push({
      status: "Archivée",
      at: new Date(),
      note: "Commande archivée par le fournisseur",
    });
    await order.save();

    await Notification.create({
      type: "order",
      title: `Commande ${order.orderNumber} archivée`,
      message: "La commande a été déplacée vers les archives.",
      time: "À l'instant",
      userId: order.clientId,
    });

    res.json(order);
  } catch (error) {
    next(error);
  }
};
