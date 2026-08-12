// Unit tests for controllers/scheduleController.js — db is fully mocked.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));

const db = require("../config/db");
const { scheduleVisit, getSchedules, deleteSchedule } = require("../controllers/scheduleController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
});

describe("scheduleVisit", () => {
    it("rejects when booking_id or visit_date is missing", () => {
        const req = { user: { id: 5, role: "client" }, body: { booking_id: 3 } }; // no visit_date
        const res = mockRes();

        scheduleVisit(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    // Regression test for the same class of bug fixed in
    // bookingController.createBooking: this used to insert straight
    // away, trusting booking_id — a client could schedule a visit
    // against someone else's booking.
    it("rejects scheduling a visit against a booking that belongs to someone else", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ user_id: 999 }]));

        const req = { user: { id: 5, role: "client" }, body: { booking_id: 3, visit_date: "2026-08-01" } };
        const res = mockRes();

        scheduleVisit(req, res);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(db.query).toHaveBeenCalledTimes(1); // never reached the INSERT
    });

    it("inserts the schedule when the booking belongs to the requester", () => {
        db.query.mockImplementation((sql, params, cb) => {
            if (sql.includes("SELECT user_id FROM bookings")) return cb(null, [{ user_id: 5 }]);
            return cb(null, { insertId: 8 });
        });

        const req = { user: { id: 5, role: "client" }, body: { booking_id: 3, visit_date: "2026-08-01" } };
        const res = mockRes();

        scheduleVisit(req, res);

        expect(db.query.mock.calls[1][1]).toEqual([3, "2026-08-01"]);
        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: true, scheduleId: 8 })
        );
    });

    it("allows an admin to schedule against any booking", () => {
        db.query.mockImplementation((sql, params, cb) => {
            if (sql.includes("SELECT user_id FROM bookings")) return cb(null, [{ user_id: 999 }]);
            return cb(null, { insertId: 9 });
        });

        const req = { user: { id: 1, role: "admin" }, body: { booking_id: 3, visit_date: "2026-08-01" } };
        const res = mockRes();

        scheduleVisit(req, res);

        expect(res.status).toHaveBeenCalledWith(201);
    });
});

describe("getSchedules — three-way dispatch by route params", () => {
    // Regression test: this branch used to return schedules for any
    // booking id with no ownership check at all.
    it("rejects viewing another client's booking schedule", () => {
        db.query.mockImplementation((sql, cb) => cb(null, [{ user_id: 999 }]));

        const req = { user: { id: 5, role: "client" }, params: { bookingId: "3" } };
        const res = mockRes();

        getSchedules(req, res);

        expect(res.status).toHaveBeenCalledWith(403);
    });

    it("dispatches to the booking-scoped query once ownership is confirmed", () => {
        db.query.mockImplementation((sql, params, cb) => {
            if (sql.includes("SELECT user_id FROM bookings")) return cb(null, [{ user_id: 5 }]);
            return cb(null, [{ id: 1 }]);
        });

        const req = { user: { id: 5, role: "client" }, params: { bookingId: "3" } };
        const res = mockRes();

        getSchedules(req, res);

        const [sql, params] = db.query.mock.calls[1];
        expect(sql).toMatch(/WHERE booking_id = \?/);
        expect(params).toEqual(["3"]);
    });

    it("dispatches to the single-schedule query when id is present, with no bookingId", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 5 }]));

        const req = { user: { id: 1, role: "admin" }, params: { id: "5" } };
        const res = mockRes();

        getSchedules(req, res);

        const [sql, params] = db.query.mock.calls[0];
        expect(sql).toMatch(/WHERE id = \?/);
        expect(sql).not.toMatch(/booking_id/);
        expect(params).toEqual(["5"]);
        // Single-row branch unwraps the array — regression-worthy since
        // it's easy to accidentally return the raw array instead.
        expect(res.json).toHaveBeenCalledWith({ id: 5 });
    });

    it("falls back to the admin all-schedules join when neither param is present", () => {
        db.query.mockImplementation((sql, cb) => cb(null, [{ id: 1 }]));

        const req = { user: { id: 1, role: "admin" }, params: {} };
        const res = mockRes();

        getSchedules(req, res);

        const [sql] = db.query.mock.calls[0];
        expect(sql).toMatch(/LEFT JOIN bookings/);
        expect(sql).toMatch(/LEFT JOIN users/);
    });
});

describe("deleteSchedule", () => {
    it("deletes by the route id param", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = { params: { id: "9" } };
        const res = mockRes();

        deleteSchedule(req, res);

        expect(db.query.mock.calls[0][1]).toEqual(["9"]);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });
});
