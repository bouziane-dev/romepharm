const express = require("express");
const router = express.Router();
const orderController = require("../controllers/orderController");
const { auth, adminOnly } = require("../middleware/auth");

router.get("/", auth, orderController.getAll);
router.get("/:id", auth, orderController.getById);
router.post("/", auth, orderController.create);
router.put("/:id/delivery", auth, orderController.setDelivery);
router.put("/:id/confirm", auth, adminOnly, orderController.confirm);
router.put("/:id/cancel", auth, adminOnly, orderController.cancel);
router.put("/:id/deliver", auth, adminOnly, orderController.deliver);
router.put("/:id/complete", auth, orderController.complete);
router.put("/:id/archive", auth, adminOnly, orderController.archive);
router.delete("/:id", auth, adminOnly, orderController.remove);

module.exports = router;
