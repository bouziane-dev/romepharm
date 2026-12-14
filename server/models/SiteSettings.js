const mongoose = require("mongoose");

const siteSettingsSchema = new mongoose.Schema(
  {
    phone: { type: String, default: "021 63 48 19" },
    email: { type: String, default: "contact@romepharm.dz" },
    address: { type: String, default: "Zone industrielle, Rouiba" },
    hours: { type: String, default: "Dim – Jeu : 08:00 – 17:00" },
    supportHours: { type: String, default: "Réponse sous 2 heures" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SiteSettings", siteSettingsSchema);
