const mysql = require("mysql2");

// Pool instead of a single connection — a single mysql2 connection dies
// silently after MySQL's idle timeout, which was going to bite this app
// the first time it sat overnight. Pool auto-reconnects per-query.
const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",       // XAMPP default
    database: process.env.DB_NAME || "design_booking_db",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

db.getConnection((err, connection) => {
    if (err) {
        console.error("❌ Database Connection Failed:", err.message);
    } else {
        console.log("✅ MySQL Connected");
        connection.release();
    }
});

module.exports = db;
