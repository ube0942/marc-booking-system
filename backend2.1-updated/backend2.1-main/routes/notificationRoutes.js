const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");

const {
    getMyNotifications,
    getNotifications,
    createNotification,
    markAsRead,
    deleteNotification
} = require("../controllers/notificationController");

// Self — must come before /:userId or "me" would be read as a userId.
router.get("/me", verifyToken, getMyNotifications);

// Admin.
router.get("/", verifyToken, requireAdmin, getNotifications);
router.get("/:userId", verifyToken, requireAdmin, getNotifications);
router.post("/", verifyToken, requireAdmin, createNotification);

// The controller itself now checks ownership (or admin) before
// acting, so verifyToken alone is enough here — see
// notificationController.markAsRead/deleteNotification.
router.put("/:id/read", verifyToken, markAsRead);
router.delete("/:id", verifyToken, deleteNotification);

module.exports = router;
