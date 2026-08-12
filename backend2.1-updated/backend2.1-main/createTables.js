const db = require("./config/db");

// Tables that didn't exist yet, even though controllers already query
// them (users, designs, inquiries) — register/login would fail on a
// fresh database without this.
const createTableQueries = [

`CREATE TABLE IF NOT EXISTS users(
id INT AUTO_INCREMENT PRIMARY KEY,
fullname VARCHAR(150) NOT NULL,
phone VARCHAR(30),
address VARCHAR(255),
email VARCHAR(150) UNIQUE NOT NULL,
password VARCHAR(255) NOT NULL,
role ENUM('client','admin') DEFAULT 'client',
avatar VARCHAR(255),
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS portfolio(
id INT AUTO_INCREMENT PRIMARY KEY,
title VARCHAR(150),
description TEXT,
image VARCHAR(255),
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS bookings(
id INT AUTO_INCREMENT PRIMARY KEY,
user_id INT,
service_type VARCHAR(100),
project_description TEXT,
status VARCHAR(50) DEFAULT 'Pending',
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS schedules(
id INT AUTO_INCREMENT PRIMARY KEY,
booking_id INT,
visit_date DATE,
status VARCHAR(30) DEFAULT 'Pending',
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS payments(
id INT AUTO_INCREMENT PRIMARY KEY,
booking_id INT,
user_id INT,
amount DECIMAL(10,2),
reference_number VARCHAR(100),
payment_method VARCHAR(50) DEFAULT 'GCash',
proof_image VARCHAR(255),
status VARCHAR(30) DEFAULT 'Pending',
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS tracking(
id INT AUTO_INCREMENT PRIMARY KEY,
booking_id INT,
progress INT DEFAULT 0,
current_stage VARCHAR(100) DEFAULT 'Initial Consultation',
updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS notifications(
id INT AUTO_INCREMENT PRIMARY KEY,
user_id INT,
title VARCHAR(150),
message TEXT,
is_read BOOLEAN DEFAULT FALSE,
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS messages(
id INT AUTO_INCREMENT PRIMARY KEY,
user_id INT,
sender ENUM('user','assistant'),
message TEXT,
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS designs(
id INT AUTO_INCREMENT PRIMARY KEY,
user_id INT,
title VARCHAR(150),
description TEXT,
status VARCHAR(50) DEFAULT 'Pending',
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS inquiries(
id INT AUTO_INCREMENT PRIMARY KEY,
fullname VARCHAR(150),
email VARCHAR(150),
subject VARCHAR(200),
message TEXT,
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS tracking_milestones(
id INT AUTO_INCREMENT PRIMARY KEY,
booking_id INT NOT NULL,
label VARCHAR(100) NOT NULL,
position INT NOT NULL,
completed BOOLEAN DEFAULT FALSE
)`,

`CREATE TABLE IF NOT EXISTS design_concepts(
id INT AUTO_INCREMENT PRIMARY KEY,
booking_id INT NOT NULL,
title VARCHAR(150),
image_url VARCHAR(500),
description TEXT,
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`

];

// For anyone who already ran the old createTables.js and has a
// "payments" table from before those columns existed. ALTER TABLE ADD
// COLUMN has no "IF NOT EXISTS" in older MySQL, so we just try each one
// and swallow the "Duplicate column name" error — safe to re-run anytime.
const alterQueries = [
    "ALTER TABLE payments ADD COLUMN user_id INT",
    "ALTER TABLE payments ADD COLUMN payment_method VARCHAR(50) DEFAULT 'GCash'",
    "ALTER TABLE payments ADD COLUMN proof_image VARCHAR(255)",
    "ALTER TABLE messages MODIFY sender ENUM('user','assistant','admin')",
    "ALTER TABLE users ADD COLUMN avatar VARCHAR(255)",
];

function runCreates(done) {
    let remaining = createTableQueries.length;
    createTableQueries.forEach((sql, index) => {
        db.query(sql, (err) => {
            if (err) console.log(`❌ Table ${index + 1} failed:`, err.message);
            else console.log(`✅ Table ${index + 1} ready`);

            remaining -= 1;
            if (remaining === 0) done();
        });
    });
}

function runAlters(done) {
    let remaining = alterQueries.length;
    alterQueries.forEach((sql) => {
        db.query(sql, (err) => {
            if (err && err.code !== "ER_DUP_FIELDNAME") {
                console.log("❌ Migration failed:", sql, err.message);
            }
            remaining -= 1;
            if (remaining === 0) done();
        });
    });
}

runCreates(() => {
    runAlters(() => {
        console.log("✅ Schema is up to date.");
        process.exit();
    });
});
