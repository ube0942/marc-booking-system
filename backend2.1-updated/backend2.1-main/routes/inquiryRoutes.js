const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");

const {
    createInquiry,
    getInquiries,
    deleteInquiry
} = require("../controllers/inquiryController");

// Public contact-form submission — no login required to reach out.
router.post("/", createInquiry);

// Staff-only to read or remove submitted inquiries.
// The previous version had `router.put("/:id", getInquiries)` — a PUT
// route wired to a GET handler that didn't update anything. There's no
// real "update an inquiry" concept, so it's removed rather than faked.
router.get("/", verifyToken, requireAdmin, getInquiries);
router.get("/:id", verifyToken, requireAdmin, getInquiries);
router.delete("/:id", verifyToken, requireAdmin, deleteInquiry);

module.exports = router;
