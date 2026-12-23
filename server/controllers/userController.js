const mongoose = require("mongoose");
const User = require("../models/User");
const Product = require("../models/Product");
const {
  badRequest,
  validateName,
  validatePassword,
  validateEmail,
} = require("../utils/validation");

// Validates the per-client product discount overrides. Each entry maps one
// product to a 0-100 % discount that overrides the catalogue discount for this
// client only. Duplicate product entries keep the last value.
const parseProductDiscounts = async (value) => {
  if (!Array.isArray(value)) return null;
  const map = new Map();
  for (const entry of value) {
    if (!entry || !entry.product) return null;
    const id = String(entry.product);
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const discount = Number(entry.discount);
    if (!Number.isFinite(discount) || discount < 0 || discount > 99) return null;
    map.set(id, discount);
  }
  const entries = Array.from(map, ([product, discount]) => ({ product, discount }));
  if (entries.length) {
    const found = await Product.countDocuments({
      _id: { $in: entries.map((e) => e.product) },
    });
    if (found !== entries.length) return null;
  }
  return entries;
};

const sanitizeUserInput = (body, { partial = false } = {}) => {
  const out = {};
  const fields = ["name", "email", "phone", "address", "zone", "pharmacyName"];
  for (const f of fields) {
    if (body[f] !== undefined) out[f] = String(body[f]).trim();
  }
  if (body.role !== undefined && ["admin", "client"].includes(body.role)) {
    out.role = body.role;
  }
  if (body.status !== undefined && ["Actif", "Suspendu", "En attente"].includes(body.status)) {
    out.status = body.status;
  }
  if (body.encours !== undefined) {
    const encours = Number(body.encours);
    if (Number.isFinite(encours) && encours >= 0) out.encours = encours;
  }
  if (body.password !== undefined && body.password !== "") {
    out.password = String(body.password);
  }
  return out;
};

exports.getAll = async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: 1 });
    res.json(users);
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "Utilisateur introuvable." });
    }
    res.json(user);
  } catch (error) {
    next(error);
  }
};

exports.create = async (req, res, next) => {
  try {
    const data = sanitizeUserInput(req.body);

    if (!data.name) {
      return badRequest(res, "Nom d'utilisateur et mot de passe requis.");
    }

    const nameError = validateName(data.name);
    if (nameError) return badRequest(res, nameError);

    if (data.email !== undefined) {
      const emailError = validateEmail(data.email);
      if (emailError) return badRequest(res, emailError);
    }

    if (data.password === undefined) {
      return badRequest(res, "Mot de passe requis.");
    }

    const passwordError = validatePassword(data.password);
    if (passwordError) return badRequest(res, passwordError);

    const existing = await User.findOne({ name: data.name });
    if (existing) {
      return res.status(409).json({ message: "Ce nom d'utilisateur est déjà pris." });
    }

    let productDiscounts = [];
    if (req.body.productDiscounts !== undefined) {
      productDiscounts = await parseProductDiscounts(req.body.productDiscounts);
      if (!productDiscounts) {
        return badRequest(res, "Remises personnalisées invalides (produit ou pourcentage entre 0 et 99 %).");
      }
    }

    const user = await User.create({
      name: data.name,
      password: data.password,
      role: data.role || "client",
      pharmacyName: data.pharmacyName || "",
      phone: data.phone || "",
      address: data.address || "",
      zone: data.zone || "",
      status: data.status || "Actif",
      encours: data.encours || 0,
      productDiscounts,
    });

    res.status(201).json(user);
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "Utilisateur introuvable." });
    }

    const data = sanitizeUserInput(req.body, { partial: true });

    if (data.name !== undefined) {
      const nameError = validateName(data.name);
      if (nameError) return badRequest(res, nameError);
    }
    if (data.email !== undefined) {
      const emailError = validateEmail(data.email);
      if (emailError) return badRequest(res, emailError);
    }
    if (data.password !== undefined) {
      const passwordError = validatePassword(data.password);
      if (passwordError) return badRequest(res, passwordError);
      user.password = data.password;
    }

    const fields = ["name", "role", "status", "pharmacyName", "phone", "address", "zone", "encours"];
    for (const f of fields) {
      if (data[f] !== undefined) user[f] = data[f];
    }

    if (req.body.productDiscounts !== undefined) {
      const parsed = await parseProductDiscounts(req.body.productDiscounts);
      if (!parsed) {
        return badRequest(res, "Remises personnalisées invalides (produit ou pourcentage entre 0 et 99 %).");
      }
      user.productDiscounts = parsed;
    }

    if (data.email !== undefined) user.email = data.email;

    await user.save();
    res.json(user);
  } catch (error) {
    next(error);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "Utilisateur introuvable." });
    }

    if (user.name === "romadmin" && user.role === "admin") {
      return res.status(403).json({
        message: "Impossible de supprimer le compte administrateur principal.",
      });
    }

    await user.deleteOne();
    res.json({ message: "Utilisateur supprimé." });
  } catch (error) {
    next(error);
  }
};
