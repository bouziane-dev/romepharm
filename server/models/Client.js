const mongoose = require("mongoose");

const clientSchema = new mongoose.Schema(
  {
    clientId: {
      type: String,
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
    },
    zone: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      required: true,
    },
    encours: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["Actif", "Suspendu", "En attente"],
      default: "Actif",
    },
    lastOrder: {
      type: String,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

clientSchema.virtual("id").get(function () {
  return this._id.toString();
});

module.exports = mongoose.model("Client", clientSchema);
