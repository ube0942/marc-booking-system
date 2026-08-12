const db = require("../config/db");

// Design "concept" reference images an admin attaches to a project on
// the Build page — a title, an image URL, and a short description.
// This is a plain URL field (matching the existing Build page form),
// not a file upload.

const createConcept = (req, res) => {
    const { booking_id, title, image_url, description } = req.body;

    if (!booking_id || !title) {
        return res.status(400).json({ success: false, message: "booking_id and title are required." });
    }

    db.query(
        "INSERT INTO design_concepts (booking_id, title, image_url, description) VALUES (?, ?, ?, ?)",
        [booking_id, title, image_url || null, description || null],
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.status(201).json({ success: true, conceptId: result.insertId });
        }
    );
};

const getConceptsForBooking = (req, res) => {
    db.query(
        "SELECT * FROM design_concepts WHERE booking_id = ? ORDER BY id ASC",
        [req.params.bookingId],
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.json(result);
        }
    );
};

const deleteConcept = (req, res) => {
    db.query("DELETE FROM design_concepts WHERE id = ?", [req.params.id], (err) => {
        if (err) return res.status(500).json(err);
        res.json({ success: true, message: "Concept deleted." });
    });
};

module.exports = { createConcept, getConceptsForBooking, deleteConcept };
