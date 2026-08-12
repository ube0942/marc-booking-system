// Unit tests for controllers/profileController.js — db is fully mocked.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));

const db = require("../config/db");
const { getProfile, updateProfile, getAllClients, uploadAvatar } = require("../controllers/profileController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
});

describe("getProfile", () => {
    // Regression test for a real routing bug found while writing this
    // suite: /me is registered as its own static route ahead of /:id,
    // so Express never actually puts "me" into req.params.id for that
    // route — it's undefined, not the string "me". The previous
    // `req.params.id === "me"` check could never be true, so hitting
    // /api/profile/me always 400'd instead of returning your own profile.
    it("falls back to the authenticated user's id when there is no route id param (the /me route)", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 5, fullname: "Jane" }]));

        const req = { params: {}, user: { id: 5 } }; // what Express actually gives you on /me
        const res = mockRes();

        getProfile(req, res);

        expect(db.query.mock.calls[0][1]).toEqual([5]);
        expect(res.status).not.toHaveBeenCalledWith(400);
    });

    it("uses the route id param when present (admin looking up a specific user)", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 8, fullname: "Bob" }]));

        const req = { params: { id: "8" }, user: { id: 1, role: "admin" } };
        const res = mockRes();

        getProfile(req, res);

        expect(db.query.mock.calls[0][1]).toEqual(["8"]);
    });

    it("returns 404 when the user doesn't exist", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, []));

        const req = { params: { id: "999" }, user: { id: 1, role: "admin" } };
        const res = mockRes();

        getProfile(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns 400 when there's genuinely no id available at all", () => {
        const req = { params: {}, user: undefined };
        const res = mockRes();

        getProfile(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });
});

describe("updateProfile", () => {
    it("falls back to the authenticated user's id on the /me route", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = { params: {}, user: { id: 5 }, body: { fullname: "New Name" } };
        const res = mockRes();

        updateProfile(req, res);

        const [, params] = db.query.mock.calls[0];
        expect(params[params.length - 1]).toBe(5); // id is the last bound param
    });
});

describe("getAllClients", () => {
    it("only returns users with role = client", () => {
        db.query.mockImplementation((sql, cb) => cb(null, [{ id: 1, role: "client" }]));

        const req = {};
        const res = mockRes();

        getAllClients(req, res);

        const [sql] = db.query.mock.calls[0];
        expect(sql).toMatch(/role = 'client'/);
    });
});

describe("uploadAvatar", () => {
    it("rejects when no file was uploaded", () => {
        const req = { user: { id: 5 }, file: undefined };
        const res = mockRes();

        uploadAvatar(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    it("saves the uploaded file path against the authenticated user's own id", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = { user: { id: 5 }, file: { filename: "1699999999-abc.jpg" } };
        const res = mockRes();

        uploadAvatar(req, res);

        const [, params] = db.query.mock.calls[0];
        expect(params).toEqual(["/uploads/profiles/1699999999-abc.jpg", 5]);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: true, avatar: "/uploads/profiles/1699999999-abc.jpg" })
        );
    });
});
