const db = require("../config/db");

// GET /api/notifications/me — the logged-in user's own notifications.
const getMyNotifications = (req, res) => {
    db.query(
        "SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC",
        [req.user.id],
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.json(result);
        }
    );
};

// GET /api/notifications/:userId — admin looking up one user's notifications.
// GET /api/notifications        — all notifications (admin).
const getNotifications = (req, res) => {
    if (req.params.userId) {
        return db.query(
            "SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC",
            [req.params.userId],
            (err, result) => {
                if (err) return res.status(500).json(err);
                res.json(result);
            }
        );
    }

    db.query("SELECT * FROM notifications ORDER BY id DESC", (err, result) => {
        if (err) return res.status(500).json(err);
        res.json(result);
    });
};

// Admin/system-triggered — e.g. after approving a booking.
const createNotification = (req, res) => {
    const { user_id, title, message } = req.body;

    if (!user_id || !title) {
        return res.status(400).json({
            success: false,
            message: "user_id and title are required."
        });
    }

    db.query(
        "INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)",
        [user_id, title, message || null],
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.status(201).json({
                success: true,
                notificationId: result.insertId
            });
        }
    );
};

// Previously any authenticated user could mark/delete ANY
// notification by guessing sequential ids — the route only required
// verifyToken, and neither function checked who the notification
// actually belonged to. Both now confirm the requester owns it (or is
// an admin) before acting.
const markAsRead = (req, res) => {
    db.query(
        "SELECT user_id FROM notifications WHERE id = ?",
        [req.params.id],
        (err, rows) => {
            if (err) return res.status(500).json(err);
            if (rows.length === 0) {
                return res.status(404).json({ success: false, message: "Notification not found." });
            }
            if (rows[0].user_id !== req.user.id && req.user.role !== "admin") {
                return res.status(403).json({ success: false, message: "Not your notification." });
            }

            db.query(
                "UPDATE notifications SET is_read = TRUE WHERE id = ?",
                [req.params.id],
                (err2) => {
                    if (err2) return res.status(500).json(err2);
                    res.json({ success: true, message: "Marked as read." });
                }
            );
        }
    );
};

const deleteNotification = (req, res) => {
    db.query(
        "SELECT user_id FROM notifications WHERE id = ?",
        [req.params.id],
        (err, rows) => {
            if (err) return res.status(500).json(err);
            if (rows.length === 0) {
                return res.status(404).json({ success: false, message: "Notification not found." });
            }
            if (rows[0].user_id !== req.user.id && req.user.role !== "admin") {
                return res.status(403).json({ success: false, message: "Not your notification." });
            }

            db.query("DELETE FROM notifications WHERE id = ?", [req.params.id], (err2) => {
                if (err2) return res.status(500).json(err2);
                res.json({ success: true, message: "Notification deleted." });
            });
        }
    );
};

module.exports = {
    getMyNotifications,
    getNotifications,
    createNotification,
    markAsRead,
    deleteNotification
};
