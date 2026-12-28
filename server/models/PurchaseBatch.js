const mongoose = require("mongoose");

const purchaseBatchSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    remainingQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    unitCost: {
      type: Number,
      required: true,
      min: 0,
    },
    purchaseDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    reference: {
      type: String,
      trim: true,
      default: "",
    },
    supplier: {
      type: String,
      trim: true,
      default: "",
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    note: {
      type: String,
      trim: true,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

purchaseBatchSchema.virtual("id").get(function () {
  return this._id.toString();
});

purchaseBatchSchema.virtual("totalCost").get(function () {
  return Math.round((Number(this.quantity) || 0) * (Number(this.unitCost) || 0));
});

purchaseBatchSchema.virtual("remainingValue").get(function () {
  return Math.round(
    (Number(this.remainingQuantity) || 0) * (Number(this.unitCost) || 0)
  );
});

purchaseBatchSchema.pre("validate", function (next) {
  if (this.remainingQuantity > this.quantity) {
    this.remainingQuantity = this.quantity;
  }
  next();
});

module.exports = mongoose.model("PurchaseBatch", purchaseBatchSchema);
