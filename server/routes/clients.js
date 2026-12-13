const express = require("express");
const router = express.Router();
const clientController = require("../controllers/clientController");
const { auth, adminOnly } = require("../middleware/auth");

router.get("/", auth, adminOnly, clientController.getAll);
router.get("/:id", auth, adminOnly, clientController.getById);
router.post("/", auth, adminOnly, clientController.create);
router.put("/:id", auth, adminOnly, clientController.update);
router.delete("/:id", auth, adminOnly, clientController.remove);

module.exports = router;
