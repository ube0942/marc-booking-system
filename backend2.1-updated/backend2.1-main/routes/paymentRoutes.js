const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");
const { uploadPayment } = require("../middeware/upload");

const {
    createPayment,
    getPayments,
    verifyPayment,
    deletePayment
} = require("../controllers/paymentController");

router.post("/", verifyToken, uploadPayment.single("proof"), createPayment);
router.get("/mine", verifyToken, getPayments);
router.get("/", verifyToken, requireAdmin, getPayments);
router.get("/:id", verifyToken, getPayments);
router.put("/:id/verify", verifyToken, requireAdmin, verifyPayment);
router.delete("/:id", verifyToken, requireAdmin, deletePayment);

module.exports = router;
