const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");
const { getSummary } = require("../controllers/reportController");

router.get("/summary", verifyToken, requireAdmin, getSummary);

module.exports = router;
