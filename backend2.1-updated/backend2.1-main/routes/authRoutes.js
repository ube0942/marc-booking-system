const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middeware/auth");

const { register, login, deleteAccount } = require("../controllers/authController");

console.log("✅ authRoutes.js loaded");

router.get("/test", (req, res) => {
    res.send("Auth Route Works!");
});

router.post("/register", register);
router.post("/login", login);
router.delete("/me", verifyToken, deleteAccount);

module.exports = router;