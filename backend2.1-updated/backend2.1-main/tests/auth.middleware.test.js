// Unit tests for middeware/auth.js — no database or network needed.
// Run with: npm test

jest.mock("jsonwebtoken");
const jwt = require("jsonwebtoken");
const { verifyToken, requireAdmin } = require("../middeware/auth");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

describe("verifyToken", () => {
    it("rejects a request with no Authorization header", () => {
        const req = { headers: {} };
        const res = mockRes();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: false })
        );
        expect(next).not.toHaveBeenCalled();
    });

    it("rejects an invalid/expired token", () => {
        jwt.verify.mockImplementation(() => {
            throw new Error("jwt expired");
        });

        const req = { headers: { authorization: "Bearer bad.token.here" } };
        const res = mockRes();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    it("attaches the decoded payload to req.user and calls next() for a valid token", () => {
        jwt.verify.mockReturnValue({ id: 7, role: "client" });

        const req = { headers: { authorization: "Bearer good.token.here" } };
        const res = mockRes();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(req.user).toEqual({ id: 7, role: "client" });
        expect(next).toHaveBeenCalledTimes(1);
        expect(res.status).not.toHaveBeenCalled();
    });

    it("strips the 'Bearer ' prefix before verifying", () => {
        jwt.verify.mockReturnValue({ id: 1, role: "admin" });
        const req = { headers: { authorization: "Bearer abc.def.ghi" } };
        const res = mockRes();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(jwt.verify).toHaveBeenCalledWith("abc.def.ghi", expect.any(String));
    });
});

describe("requireAdmin", () => {
    it("rejects when req.user is missing (verifyToken didn't run first)", () => {
        const req = {};
        const res = mockRes();
        const next = jest.fn();

        requireAdmin(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    it("rejects a logged-in client (non-admin role)", () => {
        const req = { user: { id: 1, role: "client" } };
        const res = mockRes();
        const next = jest.fn();

        requireAdmin(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    it("allows an admin through", () => {
        const req = { user: { id: 1, role: "admin" } };
        const res = mockRes();
        const next = jest.fn();

        requireAdmin(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(res.status).not.toHaveBeenCalled();
    });
});
