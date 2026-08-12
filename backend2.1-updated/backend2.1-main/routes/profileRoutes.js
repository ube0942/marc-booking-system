const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");
const { uploadProfile } = require("../middeware/upload");

const { getProfile, updateProfile, getAllClients, uploadAvatar } = require("../controllers/profileController");

router.get("/me", verifyToken, getProfile);
router.put("/me", verifyToken, updateProfile);
router.post("/me/avatar", verifyToken, uploadProfile.single("avatar"), uploadAvatar);
router.get("/", verifyToken, requireAdmin, getAllClients);
router.get("/:id", verifyToken, getProfile);
router.put("/:id", verifyToken, updateProfile);

module.exports = router;
