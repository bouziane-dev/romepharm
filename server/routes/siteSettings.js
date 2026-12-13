const express = require("express");
const router = express.Router();
const siteSettingsController = require("../controllers/siteSettingsController");
const { auth, adminOnly } = require("../middleware/auth");

router.get("/", auth, siteSettingsController.get);
router.put("/", auth, adminOnly, siteSettingsController.update);

module.exports = router;
