const { rateLimit } = require("express-rate-limit");

const isProduction = process.env.NODE_ENV === "production";

const genericMessage = {
  message: "Trop de requêtes. Veuillez réessayer plus tard.",
};

// In development the rate limits are removed entirely so local flows (login,
// register and general API usage) are never blocked. In production they apply,
// with higher thresholds for auth endpoints.
const makeLimiter = (config) => {
  if (!isProduction) {
    return rateLimit({
      windowMs: 60 * 1000,
      limit: Number.MAX_SAFE_INTEGER,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: genericMessage,
    });
  }
  return rateLimit(config);
};

const login = makeLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Trop de tentatives de connexion. Réessayez dans 15 minutes." },
  skipSuccessfulRequests: false,
});

const register = makeLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 50,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Trop de créations de compte. Réessayez plus tard." },
});

const api = makeLimiter({
  windowMs: Number(process.env.API_RATE_LIMIT_MS) || 15 * 60 * 1000,
  limit: Number(process.env.API_RATE_LIMIT_MAX) || 600,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: genericMessage,
});

module.exports = { login, register, api };