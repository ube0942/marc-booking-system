const db = require("../config/db");

const SAFE_FIELDS =
    "id, fullname, phone, address, email, role, avatar, created_at";

// GET /api/profile/me — current user's own profile (from the JWT).
// GET /api/profile/:id — look up by id (admin use).
//
// /me is registered as its own static route ahead of /:id, so Express
// never actually puts the string "me" into req.params.id for that
// route — it's undefined. Checking `req.params.id === "me"` (the
// previous version) meant that check could never be true, and /me
// always fell through to the wrong branch and 400'd. Using ?? instead
// covers both cases correctly: /:id gives a real id string, /me gives
// undefined and falls back to the authenticated user.
const getProfile = (req, res) => {
    const id = req.params.id ?? req.user?.id;

    if (!id) {
        return res.status(400).json({ success: false, message: "No user id." });
    }

    db.query(
        `SELECT ${SAFE_FIELDS} FROM users WHERE id = ?`,
        [id],
        (err, result) => {
            if (err) return res.status(500).json(err);
            if (result.length === 0) {
                return res.status(404).json({ success: false, message: "User not found." });
            }
            res.json(result[0]);
        }
    );
};

// PUT /api/profile/me — client updates their own name/phone/address.
// PUT /api/profile/:id — admin updates any profile.
const updateProfile = (req, res) => {
    const id = req.params.id ?? req.user?.id;
    const { fullname, phone, address } = req.body;

    if (!id) {
        return res.status(400).json({ success: false, message: "No user id." });
    }

    db.query(
        "UPDATE users SET fullname = COALESCE(?, fullname), phone = COALESCE(?, phone), address = COALESCE(?, address) WHERE id = ?",
        [fullname || null, phone || null, address || null, id],
        (err) => {
            if (err) return res.status(500).json(err);
            res.json({ success: true, message: "Profile updated." });
        }
    );
};

// GET /api/profile — admin-only directory of all client accounts.
const getAllClients = (req, res) => {
    db.query(
        `SELECT ${SAFE_FIELDS} FROM users WHERE role = 'client' ORDER BY fullname ASC`,
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.json(result);
        }
    );
};

// POST /api/profile/me/avatar — the camera-icon buttons on the client
// Profile and admin Settings pages were both just alert() placeholders
// before this; the uploadProfile multer instance existed but nothing
// ever actually called it.
const uploadAvatar = (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, message: "No image file provided." });
    }

    const avatarPath = `/uploads/profiles/${req.file.filename}`;

    db.query(
        "UPDATE users SET avatar = ? WHERE id = ?",
        [avatarPath, req.user.id],
        (err) => {
            if (err) return res.status(500).json(err);
            res.json({ success: true, avatar: avatarPath });
        }
    );
};

module.exports = {
    getProfile,
    updateProfile,
    getAllClients,
    uploadAvatar
};
