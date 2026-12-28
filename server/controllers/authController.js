const jwt = require("jsonwebtoken");
const User = require("../models/User");
const {
  badRequest,
  validateName,
  validatePassword,
  validateEmail,
} = require("../utils/validation");
const {
  JWT_SECRET,
  COOKIE_NAME,
  authCookieOptions,
} = require("../middleware/auth");

const generateToken = (user) => {
  return jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, {
    expiresIn: "7d",
  });
};

const setAuthCookie = (res, token) => {
  res.cookie(COOKIE_NAME, token, authCookieOptions());
};

const clearAuthCookie = (res) => {
  const { maxAge: _maxAge, ...options } = authCookieOptions();
  res.clearCookie(COOKIE_NAME, options);
};

exports.login = async (req, res, next) => {
  try {
    const { name, password } = req.body;

    if (!name || !password) {
      return badRequest(res, "Nom et mot de passe requis.");
    }

    const user = await User.findOne({ name: String(name).trim() });
    if (!user) {
      return res.status(401).json({ message: "Nom d'utilisateur ou mot de passe incorrect." });
    }

    const isMatch = await user.comparePassword(String(password));
    if (!isMatch) {
      return res.status(401).json({ message: "Nom d'utilisateur ou mot de passe incorrect." });
    }

    if (user.status === "Suspendu") {
      return res.status(403).json({ message: "Votre compte est suspendu. Contactez votre fournisseur." });
    }

    const token = generateToken(user);
    setAuthCookie(res, token);
    res.json({ token, user });
  } catch (error) {
    next(error);
  }
};

exports.register = async (req, res, next) => {
  try {
    const { name, password } = req.body;

    const nameError = validateName(name);
    if (nameError) return badRequest(res, nameError);

    const passwordError = validatePassword(password);
    if (passwordError) return badRequest(res, passwordError);

    const existing = await User.findOne({ name: String(name).trim() });
    if (existing) {
      return res.status(409).json({ message: "Ce nom d'utilisateur est déjà pris." });
    }

    // Public self-registration always creates a client; admins are provisioned
    // via the admin-only user endpoint.
    const user = await User.create({
      name: String(name).trim(),
      password: String(password),
      role: "client",
    });

    const token = generateToken(user);
    setAuthCookie(res, token);
    res.status(201).json({ token, user });
  } catch (error) {
    next(error);
  }
};

exports.logout = (req, res) => {
  clearAuthCookie(res);
  res.json({ message: "Déconnexion réussie." });
};

exports.updateMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "Utilisateur introuvable." });
    }

    const fields = ["name", "shortName", "email", "phone", "address"];
    for (const f of fields) {
      if (req.body[f] !== undefined) user[f] = req.body[f];
    }

    if (req.body.name !== undefined) {
      const nameError = validateName(req.body.name);
      if (nameError) return badRequest(res, nameError);
    }
    if (req.body.email !== undefined) {
      const emailError = validateEmail(req.body.email);
      if (emailError) return badRequest(res, emailError);
    }

    if (req.body.password) {
      const passwordError = validatePassword(req.body.password);
      if (passwordError) return badRequest(res, passwordError);
      user.password = String(req.body.password);
    }

    await user.save();
    res.json({ user });
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res) => {
  res.json({ user: req.user });
};