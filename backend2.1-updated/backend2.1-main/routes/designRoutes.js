const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middeware/auth");

const {
    createDesign,
    getDesigns,
    getDesignById,
    updateDesign,
    deleteDesign
} = require("../controllers/designController");

// Was previously wide open with no auth at all — anyone could create,
// read, update, or delete any design request for any user.
router.post("/", verifyToken, createDesign);
router.get("/", verifyToken, requireAdmin, getDesigns);
router.get("/:id", verifyToken, getDesignById);
router.put("/:id", verifyToken, updateDesign);
router.delete("/:id", verifyToken, requireAdmin, deleteDesign);

module.exports = router;
