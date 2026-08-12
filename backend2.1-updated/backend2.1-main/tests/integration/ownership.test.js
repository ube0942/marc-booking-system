// Integration tests for the cross-tenant authorization fixes,
// exercised through REAL routing (real verifyToken middleware, real
// route registration) rather than calling the controller function
// directly. This is what actually confirms the fix is wired to the
// right route, not just that the function behaves correctly in
// isolation. db is mocked. Run with: npm test

jest.mock("../../config/db");

const request = require("supertest");
const jwt = require("jsonwebtoken");
const db = require("../../config/db");
const app = require("../../server");

const JWT_SECRET = process.env.JWT_SECRET || "secretkey";

function makeToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: "1h" });
}

beforeEach(() => {
    db.query.mockReset();
    db.__promiseQuery.mockReset().mockResolvedValue([[]]);
});

describe("GET /api/tracking/:id — ownership, through real routing", () => {
    it("rejects a client viewing another client's booking (403), not just 'not admin'", async () => {
        db.__promiseQuery.mockImplementation((sql) => {
            if (sql.includes("SELECT user_id FROM bookings")) {
                return Promise.resolve([[{ user_id: 999 }]]); // booking belongs to someone else
            }
            return Promise.resolve([[]]);
        });

        const token = makeToken({ id: 5, role: "client" });

        const res = await request(app)
            .get("/api/tracking/3")
            .set("Authorization", `Bearer ${token}`);

        expect(res.status).toBe(403);
    });

    it("allows a client to view their own booking's tracking", async () => {
        db.__promiseQuery.mockImplementation((sql) => {
            if (sql.includes("SELECT user_id FROM bookings")) {
                return Promise.resolve([[{ user_id: 5 }]]); // their own booking
            }
            if (sql.includes("SELECT * FROM tracking")) {
                return Promise.resolve([[]]); // no tracking row yet -> synthetic response
            }
            return Promise.resolve([[]]);
        });

        const token = makeToken({ id: 5, role: "client" });

        const res = await request(app)
            .get("/api/tracking/3")
            .set("Authorization", `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ booking_id: 3, progress: 0 });
    });
});

describe("PUT /api/notifications/:id/read — ownership, through real routing", () => {
    it("rejects marking another user's notification as read (403)", async () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ user_id: 999 }]));

        const token = makeToken({ id: 5, role: "client" });

        const res = await request(app)
            .put("/api/notifications/7/read")
            .set("Authorization", `Bearer ${token}`);

        expect(res.status).toBe(403);
    });
});

describe("POST /api/schedule — ownership, through real routing", () => {
    it("rejects scheduling a visit against someone else's booking (403)", async () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ user_id: 999 }]));

        const token = makeToken({ id: 5, role: "client" });

        const res = await request(app)
            .post("/api/schedule")
            .set("Authorization", `Bearer ${token}`)
            .send({ booking_id: 3, visit_date: "2026-08-01" });

        expect(res.status).toBe(403);
    });
});
