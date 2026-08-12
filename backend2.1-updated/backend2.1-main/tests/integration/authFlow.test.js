// Integration tests for the real auth routes + middleware chain
// (verifyToken, requireAdmin) wired through actual Express routing —
// not just calling the controller functions directly. db is mocked.
// Run with: npm test

jest.mock("../../config/db");
jest.mock("bcrypt");

const request = require("supertest");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const db = require("../../config/db");
const app = require("../../server");

const JWT_SECRET = process.env.JWT_SECRET || "secretkey";

function makeToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: "1h" });
}

beforeEach(() => {
    db.query.mockReset();
    bcrypt.compare.mockReset();
    bcrypt.hash.mockReset();
});

describe("POST /api/auth/register", () => {
    it("rejects a short password through the real route (not just the controller)", async () => {
        const res = await request(app).post("/api/auth/register").send({
            fullname: "Jane",
            phone: "123",
            address: "Addr",
            email: "jane@x.com",
            password: "abc",
        });

        expect(res.status).toBe(400);
    });

    it("registers successfully with a valid body", async () => {
        db.query
            .mockImplementationOnce((sql, params, cb) => cb(null, [])) // email lookup: not found
            .mockImplementationOnce((sql, params, cb) => cb(null, { insertId: 1 })); // insert
        bcrypt.hash.mockResolvedValue("hashed");

        const res = await request(app).post("/api/auth/register").send({
            fullname: "Jane",
            phone: "123",
            address: "Addr",
            email: "jane@x.com",
            password: "pw123456",
        });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
    });
});

describe("POST /api/auth/login", () => {
    it("returns a real, usable JWT on success", async () => {
        db.query.mockImplementation((sql, params, cb) =>
            cb(null, [{ id: 1, fullname: "Jane", email: "jane@x.com", password: "hashed", role: "client" }])
        );
        bcrypt.compare.mockResolvedValue(true);

        const res = await request(app).post("/api/auth/login").send({
            email: "jane@x.com",
            password: "correct",
        });

        expect(res.status).toBe(200);
        expect(res.body.token).toBeTruthy();

        // Confirm the token is actually valid, not just present.
        const decoded = jwt.verify(res.body.token, JWT_SECRET);
        expect(decoded).toMatchObject({ id: 1, role: "client" });
    });
});

describe("admin-only routes, exercised through the real middleware chain", () => {
    it("rejects with 401 when no token is sent at all", async () => {
        const res = await request(app).get("/api/booking");
        expect(res.status).toBe(401);
    });

    it("rejects with 401 for a garbage token", async () => {
        const res = await request(app).get("/api/booking").set("Authorization", "Bearer not-a-real-token");
        expect(res.status).toBe(401);
    });

    it("rejects a valid token that isn't an admin with 403", async () => {
        const token = makeToken({ id: 5, role: "client" });

        const res = await request(app).get("/api/booking").set("Authorization", `Bearer ${token}`);

        expect(res.status).toBe(403);
    });

    it("allows a valid admin token through", async () => {
        const token = makeToken({ id: 1, role: "admin" });

        const res = await request(app).get("/api/booking").set("Authorization", `Bearer ${token}`);

        expect(res.status).toBe(200);
    });
});
