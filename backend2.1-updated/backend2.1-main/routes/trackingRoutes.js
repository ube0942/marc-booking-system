const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");

const { getTracking, updateTracking, updateMilestones } = require("../controllers/trackingController");

router.get("/:id", verifyToken, getTracking);
router.put("/:id", verifyToken, requireAdmin, updateTracking);
router.put("/:id/milestones", verifyToken, requireAdmin, updateMilestones);

module.exports = router;
