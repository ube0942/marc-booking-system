// Integration tests hitting the real Express app (routes + middleware
// + error handlers) through supertest, not just calling controller
// functions directly like the rest of the suite does. db is mocked
// via config/__mocks__/db.js. Run with: npm test

jest.mock("../../config/db");

const request = require("supertest");
const db = require("../../config/db");
const app = require("../../server");

describe("GET /api/health", () => {
    it("returns ok when the database responds", async () => {
        const res = await request(app).get("/api/health");

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ status: "ok", database: "connected" });
    });

    it("returns 503 when the database is unreachable", async () => {
        db.query.mockImplementationOnce((sql, cb) => cb(new Error("connection refused")));

        const res = await request(app).get("/api/health");

        expect(res.status).toBe(503);
        expect(res.body.status).toBe("error");
    });
});

describe("unknown routes", () => {
    it("returns a clean JSON 404, not Express's default HTML page", async () => {
        const res = await request(app).get("/api/this-route-does-not-exist");

        expect(res.status).toBe(404);
        expect(res.body).toEqual({ success: false, message: "Not found." });
    });
});
