// Used by the Docker CMD (see Dockerfile) to block until MySQL is
// actually accepting connections before running migrations — a fresh
// `mysql:8` container takes a few seconds to initialize, and the
// backend container tends to start faster than that.
require("dotenv").config();
const mysql = require("mysql2");

const MAX_RETRIES = 30;
let attempts = 0;

function tryConnect() {
    const conn = mysql.createConnection({
        host: process.env.DB_HOST || "localhost",
        user: process.env.DB_USER || "root",
        password: process.env.DB_PASSWORD || "",
    });

    conn.connect((err) => {
        if (!err) {
            conn.end();
            console.log("✅ MySQL is ready.");
            process.exit(0);
        }

        attempts += 1;
        if (attempts >= MAX_RETRIES) {
            console.error("❌ MySQL never became ready:", err.message);
            process.exit(1);
        }

        console.log(`⏳ Waiting for MySQL... (${attempts}/${MAX_RETRIES})`);
        setTimeout(tryConnect, 2000);
    });
}

tryConnect();
