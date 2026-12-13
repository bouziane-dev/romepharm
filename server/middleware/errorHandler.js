const isProduction = process.env.NODE_ENV === "production";

const errorHandler = (err, req, res, _next) => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err.message);

  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: "Erreur de validation", errors: messages });
  }

  if (err.name === "CastError" && err.kind === "ObjectId") {
    return res.status(400).json({ message: "Identifiant invalide." });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({ message: `Un enregistrement avec ce ${field} existe déjà.` });
  }

  const status = err.statusCode || err.status || 500;

  if (status >= 500) {
    if (!isProduction) {
      console.error("[ERROR] Stack:", err.stack);
    }
    return res.status(status).json({ message: "Erreur interne du serveur." });
  }

  res.status(status).json({ message: err.message || "Une erreur est survenue." });
};

module.exports = errorHandler;