const db = require("../config/db");

// Aggregated numbers for the admin Reports page. Uses db.promise() for
// this one controller only — mysql2 pools support it even when the
// rest of the codebase is callback-style, so this doesn't require
// touching db.js or any other controller.
const pool = db.promise();

const getSummary = async (req, res) => {
    try {
        const [
            [{ totalClients }],
            bookingsByStatus,
            [{ verifiedRevenue }],
            [{ pendingRevenue }],
            recentBookings,
            recentPayments,
        ] = await Promise.all([
            pool.query("SELECT COUNT(*) AS totalClients FROM users WHERE role = 'client'").then(([rows]) => rows),
            pool.query("SELECT status, COUNT(*) AS count FROM bookings GROUP BY status").then(([rows]) => rows),
            pool.query("SELECT COALESCE(SUM(amount), 0) AS verifiedRevenue FROM payments WHERE status = 'Verified'").then(([rows]) => rows),
            pool.query("SELECT COALESCE(SUM(amount), 0) AS pendingRevenue FROM payments WHERE status = 'Pending'").then(([rows]) => rows),
            pool.query(
                `SELECT b.id, b.service_type, b.status, b.created_at, u.fullname AS client_name
                 FROM bookings b LEFT JOIN users u ON b.user_id = u.id
                 ORDER BY b.id DESC LIMIT 5`
            ).then(([rows]) => rows),
            pool.query(
                `SELECT p.id, p.amount, p.status, p.created_at, u.fullname AS client_name
                 FROM payments p LEFT JOIN users u ON p.user_id = u.id
                 ORDER BY p.id DESC LIMIT 5`
            ).then(([rows]) => rows),
        ]);

        res.json({
            totalClients,
            bookingsByStatus,
            verifiedRevenue,
            pendingRevenue,
            recentBookings,
            recentPayments,
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

module.exports = { getSummary };
