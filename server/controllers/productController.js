const Product = require("../models/Product");
const { escapeRegExp } = require("../utils/validation");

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

    const products = await Product.find(filter).sort({ createdAt: 1 });
    res.json(products);
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: "Produit introuvable." });
    }
    res.json(product);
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
