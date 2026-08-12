const db = require("../config/db");
const pool = db.promise();
const { seedMilestones } = require("./trackingController");

// Create Booking
const createBooking = (req, res) => {

    const {
        service_type,
        project_description
    } = req.body;

    // Previously had no validation at all — an empty POST body would
    // silently create a booking with NULL service_type/description,
    // showing up as blank/garbled cards throughout the admin UI with
    // no indication of what went wrong.
    if (!service_type || !project_description) {
        return res.status(400).json({
            success: false,
            message: "service_type and project_description are required."
        });
    }

    // Was previously trusting req.body.user_id (a client could book on
    // someone else's behalf, or omit it entirely). Use the authenticated
    // user's id from the JWT instead.
    const user_id = req.user.id;

    db.query(
        "INSERT INTO bookings(user_id, service_type, project_description) VALUES(?,?,?)",
        [user_id, service_type, project_description],
        (err, result) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.status(201).json({
                success: true,
                message: "Booking created successfully.",
                bookingId: result.insertId
            });

        }
    );
};

// Get all bookings — joined with the client's name/contact info so the
// admin dashboard can show who a booking belongs to without a second
// round trip per row.
const getBookings = (req, res) => {

    db.query(
        `SELECT b.*, u.fullname AS client_name, u.phone AS client_phone, u.address AS client_address
         FROM bookings b
         LEFT JOIN users u ON b.user_id = u.id
         ORDER BY b.id DESC`,
        (err, result) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(result);

        }
    );
};

// Get one booking
const getBookingById = (req, res) => {

    db.query(
        "SELECT * FROM bookings WHERE id=?",
        [req.params.id],
        (err, result) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(result);

        }
    );
};

// Update booking
const updateBooking = (req, res) => {

    const {
        service_type,
        project_description,
        status
    } = req.body;

    // Previously this always overwrote all three columns, even when
    // undefined — a partial update like { status: "Approved" } would
    // silently NULL out service_type and project_description. COALESCE
    // keeps whatever's already there when a field isn't provided.
    db.query(
        "UPDATE bookings SET service_type=COALESCE(?,service_type), project_description=COALESCE(?,project_description), status=COALESCE(?,status) WHERE id=?",
        [
            service_type ?? null,
            project_description ?? null,
            status ?? null,
            req.params.id
        ],
        (err) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json({
                success: true,
                message: "Booking updated."
            });

        }
    );
};

// Delete booking
const deleteBooking = (req, res) => {

    db.query(
        "DELETE FROM bookings WHERE id=?",
        [req.params.id],
        (err) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json({
                success: true,
                message: "Booking deleted."
            });

        }
    );
};

// Bookings for the currently logged-in client (req.user.id from the JWT).
const getMyBookings = (req, res) => {
    db.query(
        "SELECT * FROM bookings WHERE user_id = ? ORDER BY id DESC",
        [req.user.id],
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.json(result);
        }
    );
};

// Admin approves a booking — flips status, starts tracking at stage 1
// (only if it doesn't already have a tracking row — re-approving an
// already-approved booking used to insert a second duplicate tracking
// row every time), and notifies the client.
const approveBooking = async (req, res) => {
    const bookingId = req.params.id;

    try {
        await pool.query("UPDATE bookings SET status = 'Approved' WHERE id = ?", [bookingId]);

        const [bookingRows] = await pool.query("SELECT user_id FROM bookings WHERE id = ?", [bookingId]);
        const userId = bookingRows[0]?.user_id;

        const [existingTracking] = await pool.query("SELECT id FROM tracking WHERE booking_id = ?", [bookingId]);

        if (existingTracking.length === 0) {
            await pool.query(
                "INSERT INTO tracking (booking_id, progress, current_stage) VALUES (?, 0, 'Initial Consultation')",
                [bookingId]
            );
            await seedMilestones(bookingId);
        }

        if (userId) {
            await pool.query(
                "INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)",
                [userId, "Booking approved", "Your booking has been approved and is now in progress."]
            );
        }

        res.json({ success: true, message: "Booking approved." });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

const rejectBooking = (req, res) => {
    const bookingId = req.params.id;
    const { reason } = req.body;

    db.query(
        "UPDATE bookings SET status = 'Rejected' WHERE id = ?",
        [bookingId],
        (err) => {
            if (err) return res.status(500).json(err);

            db.query(
                "SELECT user_id FROM bookings WHERE id = ?",
                [bookingId],
                (err2, rows) => {
                    if (err2) return res.status(500).json(err2);
                    const userId = rows[0]?.user_id;

                    if (userId) {
                        db.query(
                            "INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)",
                            [userId, "Booking not approved", reason || "Your booking could not be approved. Please contact us for details."]
                        );
                    }

                    res.json({ success: true, message: "Booking rejected." });
                }
            );
        }
    );
};

// Admin directly sets bookings.status with no side effects (no
// notification, no tracking row). Used by the Build page's status
// dropdown, which needs a plain override rather than approve/reject's
// notification + tracking-row side effects.
const setStatus = (req, res) => {
    const { status } = req.body;
    const allowed = ["Pending", "Approved", "Rejected"];

    if (!allowed.includes(status)) {
        return res.status(400).json({ success: false, message: `status must be one of: ${allowed.join(", ")}` });
    }

    db.query(
        "UPDATE bookings SET status = ? WHERE id = ?",
        [status, req.params.id],
        (err) => {
            if (err) return res.status(500).json(err);
            res.json({ success: true, message: `Status set to ${status}.` });
        }
    );
};

module.exports = {
    createBooking,
    getBookings,
    getBookingById,
    getMyBookings,
    updateBooking,
    approveBooking,
    rejectBooking,
    setStatus,
    deleteBooking
};