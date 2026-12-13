const express = require("express");
const router = express.Router();
const statsController = require("../controllers/statsController");
const { auth, adminOnly } = require("../middleware/auth");

router.get("/overview", auth, adminOnly, statsController.getOverview);

module.exports = router;
