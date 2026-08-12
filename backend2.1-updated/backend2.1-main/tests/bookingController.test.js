// Unit tests for controllers/bookingController.js — the db module is
// fully mocked, so these run without a real MySQL connection.
// Run with: npm test

jest.mock("../config/db", () => {
    const poolQuery = jest.fn().mockResolvedValue([[]]);
    return {
        query: jest.fn(),
        promise: () => ({ query: poolQuery }),
        __poolQuery: poolQuery,
    };
});

const db = require("../config/db");
const { createBooking, getMyBookings, updateBooking } = require("../controllers/bookingController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
    db.__poolQuery.mockReset().mockResolvedValue([[]]);
});

describe("createBooking", () => {
    // Regression test: this had zero field validation — an empty POST
    // body silently created a booking with NULL service_type/
    // description, which showed up as blank/garbled cards throughout
    // the admin UI.
    it("rejects when service_type or project_description is missing", () => {
        const req = { user: { id: 5 }, body: { service_type: "Kitchen" } }; // no project_description

        const res = mockRes();

        createBooking(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    // Regression test for a real bug found while wiring the frontend:
    // this used to trust req.body.user_id, so a client could create a
    // booking under someone else's account (or a booking with no
    // owner at all, since the frontend never sent that field).
    it("uses the authenticated user's id, not any user_id in the request body", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 42 }));

        const req = {
            user: { id: 5, role: "client" },
            body: {
                user_id: 999, // an attacker (or just a stale client) trying to book as user 999
                service_type: "Kitchen Remodel",
                project_description: "Modern kitchen",
            },
        };
        const res = mockRes();

        createBooking(req, res);

        expect(db.query).toHaveBeenCalledTimes(1);
        const [, params] = db.query.mock.calls[0];
        expect(params[0]).toBe(5); // req.user.id — not 999
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: true, bookingId: 42 })
        );
    });

    it("returns a 500 if the insert fails", () => {
        db.query.mockImplementation((sql, params, cb) => cb(new Error("db down")));

        const req = {
            user: { id: 5, role: "client" },
            body: { service_type: "x", project_description: "y" },
        };
        const res = mockRes();

        createBooking(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
    });
});

describe("getMyBookings", () => {
    it("scopes the query to the logged-in user's id", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 1 }]));

        const req = { user: { id: 5, role: "client" } };
        const res = mockRes();

        getMyBookings(req, res);

        const [sql, params] = db.query.mock.calls[0];
        expect(sql).toMatch(/WHERE user_id = \?/);
        expect(params).toEqual([5]);
        expect(res.json).toHaveBeenCalledWith([{ id: 1 }]);
    });
});

describe("updateBooking", () => {
    // Regression test for a real bug: this used to always overwrite
    // service_type/project_description/status with whatever was in
    // the request body, even undefined. A partial update like
    // { status: "Approved" } would silently NULL out the other two
    // columns. Nothing currently calls this endpoint from the
    // frontend, but it's live and callable, so the fix applies
    // regardless of current usage.
    it("preserves fields not included in a partial update", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = {
            params: { id: "9" },
            body: { status: "Approved" }, // no service_type, no project_description
        };
        const res = mockRes();

        updateBooking(req, res);

        const [sql, params] = db.query.mock.calls[0];
        expect(sql).toMatch(/service_type=COALESCE\(\?,service_type\)/);
        expect(params).toEqual([null, null, "Approved", "9"]);
    });
});
