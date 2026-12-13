const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    detail: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: ["Médicaments", "Dermocosmétique", "Bébé", "Parapharmacie"],
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    stock: {
      type: String,
      required: true,
      enum: ["Disponible", "Stock limité", "En arrivée", "Rupture"],
    },
    art: {
      type: String,
      default: "art-blue",
    },
    discount: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    maxOrder: {
      type: Number,
      min: 1,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.virtual("id").get(function () {
  return this._id.toString();
});

const CATEGORY_ART = {
  Médicaments: "art-blue",
  "Dermocosmétique": "art-mint",
  Bébé: "art-lilac",
  Parapharmacie: "art-coral",
};

productSchema.pre("save", function (next) {
  this.art = CATEGORY_ART[this.category] || "art-blue";
  if (this.stock !== "Stock limité") {
    this.maxOrder = undefined;
  }
  next();
});

productSchema.pre("findOneAndUpdate", function (next) {
  const update = this.getUpdate();
  if (update.category) {
    update.art = CATEGORY_ART[update.category] || "art-blue";
  }
  if (update.stock && update.stock !== "Stock limité") {
    update.maxOrder = undefined;
  }
  next();
});

module.exports = mongoose.model("Product", productSchema);
