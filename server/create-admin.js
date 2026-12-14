require("dotenv").config();

const mongoose = require("mongoose");
const User = require("./models/User");

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/romepharm";

const ADMIN_DEFAULT = {
  name: "romadmin",
  password: "romepharm31admin",
  role: "admin",
  pharmacyName: "Romepharm Service",
  phone: "021 55 72 44",
  address: "Zone industrielle, Bab Ezzouar, Alger",
  zone: "Bab Ezzouar",
  status: "Actif",
};

const createAdmin = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("Connecté à MongoDB");

    const existing = await User.findOne({ name: ADMIN_DEFAULT.name });
    if (existing) {
      console.log(`L'administrateur "${ADMIN_DEFAULT.name}" existe déjà (id: ${existing._id}).`);
      console.log("Aucun compte créé — les données existantes sont conservées.");
    } else {
      const user = await User.create(ADMIN_DEFAULT);
      console.log(`Administrateur créé: ${user.name} (id: ${user._id})`);
    }

    console.log("\nCompte administrateur:");
    console.log("  Admin  -> romadmin / romepharm31admin");
    console.log("\n⚠ Ce script ne supprime aucune donnée existante. Utilisez-le uniquement");
    console.log("  pour garantir la présence du compte administrateur sur une base réelle.");

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Erreur lors de la création de l'administrateur:", error);
    await mongoose.disconnect();
    process.exit(1);
  }
};

createAdmin();
