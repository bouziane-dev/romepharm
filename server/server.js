require("dotenv").config();

const mongoose = require("mongoose");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const errorHandler = require("./middleware/errorHandler");
const rateLimiter = require("./middleware/rateLimiter");

const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const orderRoutes = require("./routes/orders");
const notificationRoutes = require("./routes/notifications");
const userRoutes = require("./routes/users");
const siteSettingsRoutes = require("./routes/siteSettings");
const clientRoutes = require("./routes/clients");
const statsRoutes = require("./routes/stats");
const purchaseRoutes = require("./routes/purchases");

const NODE_ENV = process.env.NODE_ENV || "development";
const isProduction = NODE_ENV === "production";

// Storefront origins allowed by CORS. Requires the production client domain so
// direct cross-origin calls to the API keep working even if CLIENT_URL is not
// set. CLIENT_URL may hold a comma-separated list of origins.
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
if (isProduction) {
  allowedOrigins.push("https://romepharm.vercel.app");
}

const app = express();

// Behind a reverse proxy (HTTPS termination), trust the forwarded headers.
app.set("trust proxy", 1);

// Security headers.
app.use(
  helmet({
    contentSecurityPolicy: false,
    hsts: isProduction
      ? { maxAge: 31536000, includeSubDomains: true, preload: true }
      : false,
  })
);

// Enforce HTTPS at the application level when served behind a TLS proxy.
if (isProduction) {
  app.use((req, res, next) => {
    const forwardedProto = req.headers["x-forwarded-proto"];
    if (forwardedProto && forwardedProto !== "https") {
      return res.redirect(`https://${req.headers.host}${req.originalUrl}`);
    }
    next();
  });
}

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests without an Origin header (same-origin rewrites, curl,
      // server-to-server) and any explicitly allowed storefront origin.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use((req, _res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// Cached, long-lived MongoDB connection. In a serverless runtime the module is
// loaded once per warm instance and invocations reuse the same connection, so
// the connect() promise is resolved a single time and awaited per request.
let mongoConnectPromise = null;
const connectDB = () => {
  if (!mongoConnectPromise) {
    mongoConnectPromise = mongoose.connect(process.env.MONGO_URI).then(() => {
      console.log("Connecté à MongoDB");
      return mongoose.connection;
    });
  }
  return mongoConnectPromise;
};

app.use((req, _res, next) => {
  connectDB().then(() => next()).catch(next);
});

app.use("/api", rateLimiter.api);
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/users", userRoutes);
app.use("/api/site-settings", siteSettingsRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/purchases", purchaseRoutes);

app.get("/", (_req, res) => {
  res.json({ message: "Romepharm API" });
});

app.use(errorHandler);

// Export the app so Vercel (zero-config Express) can serve it as a function.
module.exports = app;

// Local development only: start the HTTP listener when this file is run
// directly, never inside a serverless runtime.
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Serveur en écoute sur http://localhost:${PORT} (${NODE_ENV})`);
      });
    })
    .catch((error) => {
      console.error("Erreur de connexion à MongoDB:", error.message);
      process.exit(1);
    });
}