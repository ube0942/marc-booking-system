const multer = require("multer");
const path = require("path");
const fs = require("fs");

/**
 * Returns a multer instance that saves into uploads/<subfolder>/,
 * creating the folder if it doesn't exist yet. Matches the
 * uploads/payments, uploads/portfolio, uploads/profiles structure
 * from the original project spec instead of dumping everything into
 * one flat uploads/ directory.
 */
function makeUploader(subfolder) {
    const dir = path.join(__dirname, "..", "uploads", subfolder);
    fs.mkdirSync(dir, { recursive: true });

    const storage = multer.diskStorage({
        destination: (req, file, cb) => cb(null, dir),
        filename: (req, file, cb) => {
            const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
            cb(null, uniqueName);
        }
    });

    return multer({
        storage,
        limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
        fileFilter: (req, file, cb) => {
            const allowed = /jpeg|jpg|png|webp/;
            if (allowed.test(path.extname(file.originalname).toLowerCase())) {
                cb(null, true);
            } else {
                const err = new Error("Only .jpg, .jpeg, .png, .webp files are allowed.");
                // Without a status, this fell through to the global
                // error handler's generic 500 branch — a bad file type
                // is a client mistake (400), not a server failure.
                err.status = 400;
                cb(err);
            }
        }
    });
}

module.exports = {
    uploadPayment: makeUploader("payments"),
    uploadPortfolio: makeUploader("portfolio"),
    uploadProfile: makeUploader("profiles")
};
