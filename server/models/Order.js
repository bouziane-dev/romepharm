const mongoose = require("mongoose");

const orderLineSchema = new mongoose.Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  detail: { type: String, required: true },
  category: { type: String },
  price: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  quantity: { type: Number, required: true, min: 1 },
  art: { type: String },
  stock: { type: String },
  maxOrder: { type: Number },
}, { _id: false });

const statusEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["En attente", "Confirmée", "Livrée", "Terminée", "Archivée", "Annulée"],
      required: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ["En attente", "Confirmée", "Livrée", "Terminée", "Archivée", "Annulée"],
      default: "En attente",
    },
    total: {
      type: Number,
      required: true,
    },
    delivery: {
      type: String,
      enum: ["livraison", "ramassage"],
      default: "livraison",
    },
    deliveryPrice: {
      type: Number,
    },
    notes: {
      type: String,
    },
    note: {
      type: String,
    },
    eta: {
      type: String,
      default: "Livraison estimée sous 24 h",
    },
    lines: [orderLineSchema],
    statusHistory: {
      type: [statusEntrySchema],
      default: [],
    },
    idempotencyKey: {
      type: String,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

orderSchema.virtual("id").get(function () {
  return this.orderNumber;
});

orderSchema.virtual("date").get(function () {
  const d = this.createdAt || new Date();
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hour = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} à ${hour}:${min}`;
});

module.exports = mongoose.model("Order", orderSchema);
