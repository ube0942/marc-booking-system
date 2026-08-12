const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");

const {
    createBooking,
    getBookings,
    getBookingById,
    getMyBookings,
    updateBooking,
    approveBooking,
    rejectBooking,
    setStatus,
    deleteBooking
} = require("../controllers/bookingController");

// IMPORTANT: /mine must come before /:id or Express will treat "mine" as an id.
router.get("/mine", verifyToken, getMyBookings);

router.post("/", verifyToken, createBooking);
router.get("/", verifyToken, requireAdmin, getBookings);
router.get("/:id", verifyToken, getBookingById);
router.put("/:id", verifyToken, updateBooking);
router.put("/:id/approve", verifyToken, requireAdmin, approveBooking);
router.put("/:id/reject", verifyToken, requireAdmin, rejectBooking);
router.put("/:id/status", verifyToken, requireAdmin, setStatus);
router.delete("/:id", verifyToken, requireAdmin, deleteBooking);

module.exports = router;
