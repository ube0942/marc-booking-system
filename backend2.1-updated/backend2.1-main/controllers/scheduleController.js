const db = require("../config/db");

// Book a consultation/visit date against an existing booking.
// Matches the "Schedule Project — Select your target start date" modal.
const scheduleVisit = (req, res) => {
    const { booking_id, visit_date } = req.body;

    if (!booking_id || !visit_date) {
        return res.status(400).json({
            success: false,
            message: "booking_id and visit_date are required."
        });
    }

    // Previously inserted straight away, trusting booking_id — the
    // same class of bug fixed in bookingController.createBooking. A
    // client could schedule a visit against someone else's booking.
    db.query(
        "SELECT user_id FROM bookings WHERE id = ?",
        [booking_id],
        (err, rows) => {
            if (err) return res.status(500).json(err);
            if (rows.length === 0) {
                return res.status(404).json({ success: false, message: "Booking not found." });
            }
            if (rows[0].user_id !== req.user.id && req.user.role !== "admin") {
                return res.status(403).json({ success: false, message: "Not your booking." });
            }

            db.query(
                "INSERT INTO schedules (booking_id, visit_date) VALUES (?, ?)",
                [booking_id, visit_date],
                (err2, result) => {
                    if (err2) return res.status(500).json(err2);

                    res.status(201).json({
                        success: true,
                        message: "Schedule submitted.",
                        scheduleId: result.insertId
                    });
                }
            );
        }
    );
};

// GET /api/schedule           -> all schedules (admin)
// GET /api/schedule/:id       -> one schedule by its own id
// GET /api/schedule/booking/:bookingId -> schedules for one booking (client)
const getSchedules = (req, res) => {
    if (req.params.bookingId) {
        // Previously any authenticated client could view another
        // client's scheduled visit dates by guessing booking ids.
        return db.query(
            "SELECT user_id FROM bookings WHERE id = ?",
            [req.params.bookingId],
            (ownerErr, ownerRows) => {
                if (ownerErr) return res.status(500).json(ownerErr);
                if (ownerRows.length === 0) {
                    return res.status(404).json({ success: false, message: "Booking not found." });
                }
                if (ownerRows[0].user_id !== req.user.id && req.user.role !== "admin") {
                    return res.status(403).json({ success: false, message: "Not your booking." });
                }

                db.query(
                    "SELECT * FROM schedules WHERE booking_id = ? ORDER BY id DESC",
                    [req.params.bookingId],
                    (err, result) => {
                        if (err) return res.status(500).json(err);
                        res.json(result);
                    }
                );
            }
        );
    }

    if (req.params.id) {
        return db.query(
            "SELECT * FROM schedules WHERE id = ?",
            [req.params.id],
            (err, result) => {
                if (err) return res.status(500).json(err);
                res.json(result[0] || null);
            }
        );
    }

    db.query(
        `SELECT s.*, b.service_type, u.fullname AS client_name, u.address AS client_address
         FROM schedules s
         LEFT JOIN bookings b ON s.booking_id = b.id
         LEFT JOIN users u ON b.user_id = u.id
         ORDER BY s.id DESC`,
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.json(result);
        }
    );
};

// Admin confirms/reschedules a visit date.
const updateSchedule = (req, res) => {
    const { visit_date, status } = req.body;

    db.query(
        "UPDATE schedules SET visit_date = COALESCE(?, visit_date), status = COALESCE(?, status) WHERE id = ?",
        [visit_date || null, status || null, req.params.id],
        (err) => {
            if (err) return res.status(500).json(err);
            res.json({ success: true, message: "Schedule updated." });
        }
    );
};

const deleteSchedule = (req, res) => {
    db.query("DELETE FROM schedules WHERE id = ?", [req.params.id], (err) => {
        if (err) return res.status(500).json(err);
        res.json({ success: true, message: "Schedule deleted." });
    });
};

module.exports = {
    scheduleVisit,
    getSchedules,
    updateSchedule,
    deleteSchedule
};
