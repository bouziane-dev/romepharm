const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");
const purchaseController = require("../controllers/purchaseController");
const { auth, adminOnly } = require("../middleware/auth");

router.get("/", auth, productController.getAll);
router.get("/:id", auth, productController.getById);
router.post("/", auth, adminOnly, productController.create);
router.put("/:id", auth, adminOnly, productController.update);
router.delete("/:id", auth, adminOnly, productController.remove);
router.put("/:id/max-order", auth, adminOnly, productController.updateMaxOrder);
router.put("/:id/untracked-stock", auth, adminOnly, purchaseController.setUntrackedStock);

module.exports = router;
