const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");
const { uploadPortfolio } = require("../middeware/upload");

const {
    getPortfolio,
    addPortfolio,
    updatePortfolio,
    deletePortfolio
} = require("../controllers/portfolioController");

// Public — anyone can browse the portfolio (Work page, Landing page).
router.get("/", getPortfolio);
router.get("/:id", getPortfolio);

// Admin-only writes.
router.post("/", verifyToken, requireAdmin, uploadPortfolio.single("image"), addPortfolio);
router.put("/:id", verifyToken, requireAdmin, uploadPortfolio.single("image"), updatePortfolio);
router.delete("/:id", verifyToken, requireAdmin, deletePortfolio);

module.exports = router;
