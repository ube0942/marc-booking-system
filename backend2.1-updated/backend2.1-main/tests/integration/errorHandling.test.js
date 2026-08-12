// Integration tests for the global error handler + Multer upload
// rejection, exercised through the real middleware chain — these
// specifically couldn't be tested at the controller-unit level, since
// body-parser's JSON parsing and Multer's fileFilter both run BEFORE
// any controller function is ever called. db is mocked.
// Run with: npm test

jest.mock("../../config/db");

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../../server");

const JWT_SECRET = process.env.JWT_SECRET || "secretkey";

function makeToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: "1h" });
}

describe("malformed JSON body", () => {
    it("returns a clean 400 instead of Express's default HTML error page", async () => {
        const res = await request(app)
            .post("/api/auth/login")
            .set("Content-Type", "application/json")
            .send('{"email": "broken json'); // deliberately malformed

        expect(res.status).toBe(400);
        expect(res.body).toEqual(
            expect.objectContaining({ success: false, message: "Malformed JSON body." })
        );
    });
});

describe("payment proof upload — file type rejection", () => {
    // Regression test for a real bug: the fileFilter error had no
    // .status, so this used to return 500 instead of 400. This is the
    // one place that bug was actually reachable — through the real
    // Multer middleware, not a mocked controller call.
    it("rejects a non-image file with 400, not 500", async () => {
        const token = makeToken({ id: 5, role: "client" });

        const res = await request(app)
            .post("/api/payment")
            .set("Authorization", `Bearer ${token}`)
            .field("booking_id", "3")
            .field("amount", "500")
            .field("reference_number", "REF123")
            .attach("proof", Buffer.from("not an image"), "receipt.txt");

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/jpg|jpeg|png|webp/i);
    });
});

describe("body size limit", () => {
    it("rejects a request body over 1mb", async () => {
        const hugeString = "x".repeat(2 * 1024 * 1024); // 2MB, over the 1mb express.json() limit

        const res = await request(app)
            .post("/api/auth/register")
            .send({ fullname: hugeString, phone: "1", address: "a", email: "a@b.com", password: "pw123456" });

        expect([400, 413]).toContain(res.status);
    });
});
