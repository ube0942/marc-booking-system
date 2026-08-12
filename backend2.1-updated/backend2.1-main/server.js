require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const db = require("./config/db"); // ✅ Correct path

const authRoutes = require("./routes/authRoutes");
const homeRoutes = require("./routes/homeRoutes");
const landingRoutes = require("./routes/landingRoutes");
const portfolioRoutes = require("./routes/portfolioRoutes"); // ✅ Correct path
const bookingRoutes = require("./routes/bookingRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const trackingRoutes = require("./routes/trackingRoutes");
const chatRoutes = require("./routes/chatRoutes");
const profileRoutes = require("./routes/profileRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const designRoutes = require("./routes/designRoutes");
const inquiryRoutes = require("./routes/inquiryRoutes");
const reportRoutes = require("./routes/reportRoutes");
const conceptRoutes = require("./routes/conceptRoutes");


const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:3000" }));
app.use(express.json({ limit: "1mb" }));

// So the frontend can render uploaded portfolio images / payment proofs
// at http://localhost:5000/uploads/portfolio/<file>, etc.
// Absolute path — a bare "uploads" string resolves against process.cwd(),
// which breaks if the server is ever started from a different directory.
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/home", homeRoutes);
app.use("/api/landing", landingRoutes);
app.use("/api/portfolio", portfolioRoutes); // ✅ Correct path
app.use("/api/booking", bookingRoutes);
app.use("/api/schedule", scheduleRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/tracking", trackingRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/designs", designRoutes);
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/concepts", conceptRoutes);

app.get("/", (req, res) => {
    res.send("MARC Interior Design API is Running...");
});

// Deployment platforms (Render, Railway, etc.) poll this to know the
// app actually booted — pings the DB too, since "the process is alive"
// and "the app can serve real requests" aren't the same thing.
app.get("/api/health", (req, res) => {
    db.query("SELECT 1", (err) => {
        if (err) {
            return res.status(503).json({ status: "error", database: "unreachable" });
        }
        res.json({ status: "ok", database: "connected" });
    });
});

const PORT = process.env.PORT || 5000;

// Anything that didn't match a route above.
app.use((req, res) => {
    res.status(404).json({ success: false, message: "Not found." });
});

// Catches everything that would otherwise become Express's default
// HTML error page (with a stack trace) — most importantly Multer
// errors (wrong file type, file too large from middeware/upload.js)
// and malformed JSON bodies from express.json(), neither of which had
// anywhere to go before this existed.
app.use((err, req, res, next) => {
    console.error(err);

    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ success: false, message: "Malformed JSON body." });
    }

    if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ success: false, message: "File too large (max 5MB)." });
    }

    res.status(err.status || 500).json({
        success: false,
        message: process.env.NODE_ENV === "production" ? "Something went wrong." : err.message,
    });
});

module.exports = app;

// Only actually bind a port when this file is run directly (`node
// server.js`, `npm start`, `npm run dev`) — not when it's imported,
// e.g. by a future integration test using supertest, which needs the
// Express app itself without a real listening server.
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}