const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");

const {
    sendMessage,
    getMyMessages,
    getMessagesForAdmin,
    sendMessageAsAdmin
} = require("../controllers/chatController");

// Client — FAQ bot, scoped to their own thread.
router.get("/me", verifyToken, getMyMessages);
router.post("/", verifyToken, sendMessage);

// Admin — read/reply to any client's thread directly.
router.get("/:userId", verifyToken, requireAdmin, getMessagesForAdmin);
router.post("/:userId", verifyToken, requireAdmin, sendMessageAsAdmin);

module.exports = router;
