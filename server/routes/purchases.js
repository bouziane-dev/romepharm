const express = require("express");
const router = express.Router();
const purchaseController = require("../controllers/purchaseController");
const { auth, adminOnly } = require("../middleware/auth");

router.get("/", auth, adminOnly, purchaseController.list);
router.get("/product/:productId", auth, adminOnly, purchaseController.forProduct);
router.post("/", auth, adminOnly, purchaseController.create);
router.put("/:id", auth, adminOnly, purchaseController.update);
router.delete("/:id", auth, adminOnly, purchaseController.remove);

module.exports = router;
