const jwt = require("jsonwebtoken");
const User = require("../models/User");

const isProduction = process.env.NODE_ENV === "production";

let JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  if (isProduction) {
    throw new Error("JWT_SECRET est requis en production.");
  }
  console.warn(
    "[auth] JWT_SECRET non défini — utilisation du secret de développement. " +
      "Définissez JWT_SECRET avant le déploiement."
  );
  JWT_SECRET = "romepharm-dev-secret";
}

const extractToken = (req) => {
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) return header.split(" ")[1];
  // Cookies may carry the token for Next.js middleware / page gating, but
  // cross-site CSRF protection only permits cookie-authenticated requests for
  // read-only methods. State-changing requests must present the Bearer header.
  const method = (req.method || "").toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) {
    if (req.cookies && req.cookies.romepharm_token) return req.cookies.romepharm_token;
  }
  return null;
};

const auth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ message: "Accès non autorisé. Token manquant." });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ message: "Utilisateur introuvable." });
    }

    if (user.status === "Suspendu") {
      return res.status(403).json({
        message: "Votre compte est suspendu. Contactez votre fournisseur.",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Token expiré." });
    }
    return res.status(401).json({ message: "Token invalide." });
  }
};

const adminOnly = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Accès réservé aux administrateurs." });
  }
  next();
};

const COOKIE_NAME = "romepharm_token";

const authCookieOptions = () => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
});

module.exports = { auth, adminOnly, JWT_SECRET, extractToken, COOKIE_NAME, authCookieOptions };