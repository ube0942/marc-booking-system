// Unit tests for controllers/notificationController.js — db is mocked.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));

const db = require("../config/db");
const {
    getMyNotifications,
    getNotifications,
    createNotification,
    markAsRead,
    deleteNotification,
} = require("../controllers/notificationController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
});

describe("getMyNotifications", () => {
    it("scopes to the logged-in user's id", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 1 }]));

        const req = { user: { id: 5 } };
        const res = mockRes();

        getMyNotifications(req, res);

        expect(db.query.mock.calls[0][1]).toEqual([5]);
    });
});

describe("getNotifications (admin)", () => {
    it("looks up a specific user's notifications when userId param is present", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 1 }]));

        const req = { params: { userId: "9" } };
        const res = mockRes();

        getNotifications(req, res);

        const [sql, params] = db.query.mock.calls[0];
        expect(sql).toMatch(/WHERE user_id = \?/);
        expect(params).toEqual(["9"]);
    });

    it("returns every notification when no userId param is given", () => {
        db.query.mockImplementation((sql, cb) => cb(null, [{ id: 1 }, { id: 2 }]));

        const req = { params: {} };
        const res = mockRes();

        getNotifications(req, res);

        const [sql] = db.query.mock.calls[0];
        expect(sql).not.toMatch(/WHERE/);
        expect(res.json).toHaveBeenCalledWith([{ id: 1 }, { id: 2 }]);
    });
});

describe("createNotification", () => {
    it("requires user_id and title", () => {
        const req = { body: { title: "Missing user id" } };
        const res = mockRes();

        createNotification(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    it("defaults message to null when not provided", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 3 }));

        const req = { body: { user_id: 5, title: "Heads up" } };
        const res = mockRes();

        createNotification(req, res);

        expect(db.query.mock.calls[0][1]).toEqual([5, "Heads up", null]);
    });
});

describe("markAsRead — ownership", () => {
    // Regression test for a real bug: any authenticated user could
    // mark ANY notification as read by guessing sequential ids — the
    // route only required verifyToken, with no ownership check at all.
    it("rejects marking another user's notification as read", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ user_id: 999 }]));

        const req = { params: { id: "7" }, user: { id: 5, role: "client" } };
        const res = mockRes();

        markAsRead(req, res);

        expect(res.status).toHaveBeenCalledWith(403);
    });

    it("allows marking your own notification as read", () => {
        db.query.mockImplementation((sql, params, cb) => {
            if (sql.includes("SELECT user_id")) return cb(null, [{ user_id: 5 }]);
            return cb(null);
        });

        const req = { params: { id: "7" }, user: { id: 5, role: "client" } };
        const res = mockRes();

        markAsRead(req, res);

        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });

    it("allows an admin to mark any notification as read", () => {
        db.query.mockImplementation((sql, params, cb) => {
            if (sql.includes("SELECT user_id")) return cb(null, [{ user_id: 999 }]);
            return cb(null);
        });

        const req = { params: { id: "7" }, user: { id: 1, role: "admin" } };
        const res = mockRes();

        markAsRead(req, res);

        expect(res.status).not.toHaveBeenCalledWith(403);
    });

    it("returns 404 for a notification that doesn't exist", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, []));

        const req = { params: { id: "999" }, user: { id: 5, role: "client" } };
        const res = mockRes();

        markAsRead(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });
});

describe("deleteNotification — ownership", () => {
    it("rejects deleting another user's notification", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ user_id: 999 }]));

        const req = { params: { id: "7" }, user: { id: 5, role: "client" } };
        const res = mockRes();

        deleteNotification(req, res);

        expect(res.status).toHaveBeenCalledWith(403);
    });

    it("allows deleting your own notification", () => {
        db.query.mockImplementation((sql, params, cb) => {
            if (sql.includes("SELECT user_id")) return cb(null, [{ user_id: 5 }]);
            return cb(null);
        });

        const req = { params: { id: "7" }, user: { id: 5, role: "client" } };
        const res = mockRes();

        deleteNotification(req, res);

        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });
});
