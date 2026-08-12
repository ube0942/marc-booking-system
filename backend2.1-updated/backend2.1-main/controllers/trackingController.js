const db = require("../config/db");
const pool = db.promise();

// Fixed roadmap shown on the Tracking Page / admin Build page mockups.
const STAGES = [
    "Initial Consultation",
    "Design Proposal",
    "Material Selection",
    "Execution",
    "Final Handover"
];

// Creates the 5 default milestone rows for a booking the first time it
// gets a tracking row (called from bookingController.approveBooking).
// Exported so approveBooking can reuse it without duplicating the SQL.
async function seedMilestones(bookingId) {
    const values = STAGES.map((label, i) => [bookingId, label, i]);
    await pool.query(
        "INSERT INTO tracking_milestones (booking_id, label, position) VALUES ?",
        [values]
    );
}

// GET /api/tracking/:id — tracking row + per-milestone checklist for
// one booking. Falls back to synthesizing milestones from current_stage
// for any booking approved before this table existed.
const getTracking = async (req, res) => {
    const bookingId = req.params.id;

    if (!bookingId) {
        return res.status(400).json({ success: false, message: "booking id required." });
    }

    try {
        // Previously any authenticated client could view any other
        // client's project progress just by guessing sequential
        // booking ids — this endpoint only required verifyToken, with
        // no check on whether the booking was actually theirs.
        if (req.user.role !== "admin") {
            const [bookingRows] = await pool.query("SELECT user_id FROM bookings WHERE id = ?", [bookingId]);
            if (bookingRows.length === 0) {
                return res.status(404).json({ success: false, message: "Booking not found." });
            }
            if (bookingRows[0].user_id !== req.user.id) {
                return res.status(403).json({ success: false, message: "Not your booking." });
            }
        }

        const [trackingRows] = await pool.query("SELECT * FROM tracking WHERE booking_id = ?", [bookingId]);

        if (trackingRows.length === 0) {
            return res.json({
                booking_id: Number(bookingId),
                progress: 0,
                current_stage: STAGES[0],
                stages: STAGES,
                milestones: STAGES.map((label, i) => ({ label, position: i, completed: false })),
            });
        }

        const tracking = trackingRows[0];
        const [milestoneRows] = await pool.query(
            "SELECT id, label, position, completed FROM tracking_milestones WHERE booking_id = ? ORDER BY position ASC",
            [bookingId]
        );

        const milestones = milestoneRows.length > 0
            ? milestoneRows.map((m) => ({ ...m, completed: !!m.completed }))
            : STAGES.map((label, i) => ({
                label,
                position: i,
                completed: STAGES.indexOf(tracking.current_stage) > i,
            }));

        res.json({ ...tracking, stages: STAGES, milestones });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// Admin sets an explicit % / stage directly (used by the client Track
// page's underlying data and quick admin overrides).
const updateTracking = (req, res) => {
    const { progress, current_stage } = req.body;
    const bookingId = req.params.id;

    if (current_stage && !STAGES.includes(current_stage)) {
        return res.status(400).json({
            success: false,
            message: `current_stage must be one of: ${STAGES.join(", ")}`
        });
    }

    db.query(
        "SELECT id FROM tracking WHERE booking_id = ?",
        [bookingId],
        (err, existing) => {
            if (err) return res.status(500).json(err);

            if (existing.length === 0) {
                return db.query(
                    "INSERT INTO tracking (booking_id, progress, current_stage) VALUES (?, ?, ?)",
                    [bookingId, progress || 0, current_stage || STAGES[0]],
                    (err2) => {
                        if (err2) return res.status(500).json(err2);
                        res.status(201).json({ success: true, message: "Tracking created." });
                    }
                );
            }

            db.query(
                "UPDATE tracking SET progress = COALESCE(?, progress), current_stage = COALESCE(?, current_stage) WHERE booking_id = ?",
                [progress ?? null, current_stage || null, bookingId],
                (err2) => {
                    if (err2) return res.status(500).json(err2);
                    res.json({ success: true, message: "Tracking updated." });
                }
            );
        }
    );
};

// PUT /api/tracking/:id/milestones  { milestones: [{ label, completed }] }
// Admin toggles the Build page checklist — this is what actually
// drives progress %, not a free-typed number. Matched by label rather
// than id: a Pending booking's milestones start out synthetic (no id
// yet, since nothing's been seeded), so requiring an id would silently
// no-op the very first toggle.
const updateMilestones = async (req, res) => {
    const bookingId = req.params.id;
    const { milestones } = req.body;

    if (!Array.isArray(milestones) || milestones.length === 0) {
        return res.status(400).json({ success: false, message: "milestones array is required." });
    }

    try {
        const [existingRows] = await pool.query(
            "SELECT id FROM tracking_milestones WHERE booking_id = ?",
            [bookingId]
        );

        // Legacy/not-yet-approved booking with no milestone rows yet —
        // seed them now so the toggle has real rows to update.
        if (existingRows.length === 0) {
            await seedMilestones(bookingId);
        }

        await Promise.all(
            milestones
                .filter((m) => m.label)
                .map((m) =>
                    pool.query(
                        "UPDATE tracking_milestones SET completed = ? WHERE booking_id = ? AND label = ?",
                        [!!m.completed, bookingId, m.label]
                    )
                )
        );

        const [rows] = await pool.query(
            "SELECT label, completed FROM tracking_milestones WHERE booking_id = ? ORDER BY position ASC",
            [bookingId]
        );

        const completedCount = rows.filter((r) => r.completed).length;
        const progress = Math.round((completedCount / rows.length) * 100);
        // current_stage = the last completed milestone, or the first
        // one if nothing is completed yet — keeps the client Track
        // page's simpler single-stage view in sync with the checklist.
        const lastCompleted = [...rows].reverse().find((r) => r.completed);
        const current_stage = progress >= 100 ? STAGES[STAGES.length - 1] : (lastCompleted ? lastCompleted.label : STAGES[0]);

        const [trackingExists] = await pool.query("SELECT id FROM tracking WHERE booking_id = ?", [bookingId]);
        if (trackingExists.length === 0) {
            await pool.query(
                "INSERT INTO tracking (booking_id, progress, current_stage) VALUES (?, ?, ?)",
                [bookingId, progress, current_stage]
            );
        } else {
            await pool.query(
                "UPDATE tracking SET progress = ?, current_stage = ? WHERE booking_id = ?",
                [progress, current_stage, bookingId]
            );
        }

        res.json({ success: true, progress, current_stage });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

module.exports = {
    getTracking,
    updateTracking,
    updateMilestones,
    seedMilestones,
    STAGES
};
