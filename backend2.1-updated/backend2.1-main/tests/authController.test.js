// Unit tests for controllers/authController.js. db/bcrypt/jsonwebtoken
// are all mocked, so these run without a real database or real hashing.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));
jest.mock("bcrypt");
jest.mock("jsonwebtoken");

const db = require("../config/db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { register, login } = require("../controllers/authController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
    bcrypt.hash.mockReset();
    bcrypt.compare.mockReset();
    jwt.sign.mockReset();
});

describe("register", () => {
    it("rejects when any required field is missing", async () => {
        const req = { body: { fullname: "Jane", email: "jane@x.com" } }; // missing phone/address/password
        const res = mockRes();

        await register(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    // Regression test for a real gap: only presence was checked, not
    // length — the frontend's "at least 6 characters" message was
    // purely cosmetic, since a direct API call could register with
    // password="a".
    it("rejects a password shorter than 6 characters", async () => {
        const req = {
            body: { fullname: "Jane", phone: "123", address: "Addr", email: "jane@x.com", password: "abc" },
        };
        const res = mockRes();

        await register(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    it("rejects a malformed email address", async () => {
        const req = {
            body: { fullname: "Jane", phone: "123", address: "Addr", email: "not-an-email", password: "pw123456" },
        };
        const res = mockRes();

        await register(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    it("rejects an email that's already registered", async () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 1 }]));

        const req = {
            body: { fullname: "Jane", phone: "123", address: "Addr", email: "jane@x.com", password: "pw123456" },
        };
        const res = mockRes();

        await register(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ message: "Email already exists." })
        );
    });

    it("hashes the password and inserts a new client (default role) on success", async () => {
        let insertedParams;
        db.query
            .mockImplementationOnce((sql, params, cb) => cb(null, [])) // email lookup: not found
            .mockImplementationOnce((sql, params, cb) => {
                insertedParams = params;
                cb(null, { insertId: 10 });
            });
        bcrypt.hash.mockResolvedValue("hashed_pw");

        const req = {
            body: {
                fullname: "Jane",
                phone: "123",
                address: "Addr",
                email: "jane@x.com",
                password: "pw123456",
                role: "admin", // a client trying to self-assign admin — the INSERT query
                               // never references req.body.role, so this must be ignored
            },
        };
        const res = mockRes();

        await register(req, res);

        expect(bcrypt.hash).toHaveBeenCalledWith("pw123456", 10);
        expect(insertedParams).toEqual(["Jane", "123", "Addr", "jane@x.com", "hashed_pw"]);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: true })
        );
    });
});

describe("login", () => {
    it("rejects an email that doesn't exist", async () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, []));

        const req = { body: { email: "nope@x.com", password: "pw" } };
        const res = mockRes();

        await login(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: "Invalid Email" }));
    });

    it("rejects an incorrect password", async () => {
        db.query.mockImplementation((sql, params, cb) =>
            cb(null, [{ id: 1, email: "jane@x.com", password: "hashed", role: "client" }])
        );
        bcrypt.compare.mockResolvedValue(false);

        const req = { body: { email: "jane@x.com", password: "wrong" } };
        const res = mockRes();

        await login(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: "Incorrect Password" }));
    });

    it("returns a token and user object that both include the role", async () => {
        const dbUser = {
            id: 1,
            fullname: "Jane",
            email: "jane@x.com",
            phone: "123",
            address: "Addr",
            password: "hashed",
            role: "admin",
        };
        db.query.mockImplementation((sql, params, cb) => cb(null, [dbUser]));
        bcrypt.compare.mockResolvedValue(true);
        jwt.sign.mockReturnValue("signed.jwt.token");

        const req = { body: { email: "jane@x.com", password: "correct" } };
        const res = mockRes();

        await login(req, res);

        // Regression check — role used to be missing from both the JWT
        // payload and the response body, which meant there was no way
        // to distinguish an admin from a client after logging in.
        expect(jwt.sign).toHaveBeenCalledWith(
            { id: 1, role: "admin" },
            expect.any(String),
            expect.objectContaining({ expiresIn: "1d" })
        );
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                token: "signed.jwt.token",
                user: expect.objectContaining({ id: 1, role: "admin" }),
            })
        );
    });
});
