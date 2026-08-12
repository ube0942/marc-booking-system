const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");

const { createConcept, getConceptsForBooking, deleteConcept } = require("../controllers/conceptController");

router.post("/", verifyToken, requireAdmin, createConcept);

// Admin-only: previously any authenticated client could view any
// booking's design concepts by guessing booking ids (only verifyToken
// was required, no ownership check). Only the admin Build page
// actually calls this today — if a client-facing view is ever added,
// it should get the same ownership check used in trackingController
// and scheduleController rather than reopening this without one.
router.get("/booking/:bookingId", verifyToken, requireAdmin, getConceptsForBooking);

router.delete("/:id", verifyToken, requireAdmin, deleteConcept);

module.exports = router;
