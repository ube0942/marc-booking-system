const db = require("../config/db");

// POST /api/payment  (multipart/form-data via uploadPayment.single("proof"))
// body: booking_id, amount, reference_number
const createPayment = (req, res) => {
    const { booking_id, amount, reference_number } = req.body;
    const user_id = req.user?.id;

    if (!booking_id || !amount || !reference_number) {
        return res.status(400).json({
            success: false,
            message: "booking_id, amount, and reference_number are required."
        });
    }

    const proofPath = req.file ? `/uploads/payments/${req.file.filename}` : null;

    db.query(
        "INSERT INTO payments (booking_id, user_id, amount, reference_number, proof_image) VALUES (?, ?, ?, ?, ?)",
        [booking_id, user_id, amount, reference_number, proofPath],
        (err, result) => {
            if (err) return res.status(500).json(err);

            res.status(201).json({
                success: true,
                message: "Payment submitted for verification.",
                paymentId: result.insertId
            });
        }
    );
};

// GET /api/payment       -> all payments (admin)
// GET /api/payment/:id   -> one payment by id
// GET /api/payment/mine  -> current user's payment history
const getPayments = (req, res) => {
    if (req.path === "/mine") {
        return db.query(
            "SELECT * FROM payments WHERE user_id = ? ORDER BY id DESC",
            [req.user.id],
            (err, result) => {
                if (err) return res.status(500).json(err);
                res.json(result);
            }
        );
    }

    if (req.params.id) {
        return db.query(
            "SELECT * FROM payments WHERE id = ?",
            [req.params.id],
            (err, result) => {
                if (err) return res.status(500).json(err);
                res.json(result[0] || null);
            }
        );
    }

    db.query(
        `SELECT p.*, u.fullname AS client_name
         FROM payments p
         LEFT JOIN users u ON p.user_id = u.id
         ORDER BY p.id DESC`,
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.json(result);
        }
    );
};

// Admin marks a GCash reference as verified/rejected.
const verifyPayment = (req, res) => {
    const { status } = req.body; // "Verified" | "Rejected"

    db.query(
        "UPDATE payments SET status = ? WHERE id = ?",
        [status || "Verified", req.params.id],
        (err) => {
            if (err) return res.status(500).json(err);
            res.json({ success: true, message: `Payment marked as ${status || "Verified"}.` });
        }
    );
};

const deletePayment = (req, res) => {
    db.query("DELETE FROM payments WHERE id = ?", [req.params.id], (err) => {
        if (err) return res.status(500).json(err);
        res.json({ success: true, message: "Payment deleted." });
    });
};

module.exports = {
    createPayment,
    getPayments,
    verifyPayment,
    deletePayment
};
