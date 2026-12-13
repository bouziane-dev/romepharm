const express = require("express");
const router = express.Router();
const authLimiter = require("../middleware/rateLimiter");
const authController = require("../controllers/authController");
const { auth } = require("../middleware/auth");

router.post("/login", authLimiter.login, authController.login);
router.post("/register", authLimiter.register, authController.register);
router.post("/logout", authController.logout);
router.get("/me", auth, authController.getMe);
router.put("/me", auth, authController.updateMe);

module.exports = router;