const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");

const {
    scheduleVisit,
    getSchedules,
    updateSchedule,
    deleteSchedule
} = require("../controllers/scheduleController");

router.post("/", verifyToken, scheduleVisit);
router.get("/booking/:bookingId", verifyToken, getSchedules);
router.get("/", verifyToken, requireAdmin, getSchedules);
router.get("/:id", verifyToken, getSchedules);
router.put("/:id", verifyToken, requireAdmin, updateSchedule);
router.delete("/:id", verifyToken, requireAdmin, deleteSchedule);

module.exports = router;
