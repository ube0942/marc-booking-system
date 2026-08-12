// package.json's "db:seed" script pointed here, but this file never
// existed either. Creates one admin account so there's a way to log
// into /admin without hand-editing the database.
//
// Run with: npm run db:seed
require("dotenv").config();
const bcrypt = require("bcrypt");
const db = require("../../config/db");

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || "marc@gmail.com";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "12345678";

async function seedAdmin() {
    const hashed = await bcrypt.hash(ADMIN_PASSWORD, 10);

    db.query("SELECT id FROM users WHERE email = ?", [ADMIN_EMAIL], (err, rows) => {
        if (err) {
            console.error("❌ Seed failed:", err.message);
            process.exit(1);
        }

        if (rows.length > 0) {
            // Already seeded — just make sure the role/password are right.
            db.query(
                "UPDATE users SET role='admin', password=? WHERE email=?",
                [hashed, ADMIN_EMAIL],
                (err2) => {
                    if (err2) console.error("❌ Update failed:", err2.message);
                    else console.log(`✅ Admin account updated: ${ADMIN_EMAIL}`);
                    process.exit();
                }
            );
            return;
        }

        db.query(
            "INSERT INTO users (fullname, phone, address, email, password, role) VALUES (?, ?, ?, ?, ?, 'admin')",
            ["MARC Admin", "0000000000", "MARC Studio HQ", ADMIN_EMAIL, hashed],
            (err2) => {
                if (err2) {
                    console.error("❌ Seed failed:", err2.message);
                    process.exit(1);
                }
                console.log(`✅ Admin account created: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
                console.log("   Change this password after first login.");
                process.exit();
            }
        );
    });
}

seedAdmin();
