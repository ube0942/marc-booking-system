// Unit tests for controllers/conceptController.js — db is fully mocked.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));

const db = require("../config/db");
const { createConcept, getConceptsForBooking, deleteConcept } = require("../controllers/conceptController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
});

describe("createConcept", () => {
    it("requires booking_id and title", () => {
        const req = { body: { title: "Missing booking id" } };
        const res = mockRes();

        createConcept(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    it("defaults image_url and description to null when omitted", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 4 }));

        const req = { body: { booking_id: 3, title: "Kitchen concept" } };
        const res = mockRes();

        createConcept(req, res);

        expect(db.query.mock.calls[0][1]).toEqual([3, "Kitchen concept", null, null]);
        expect(res.status).toHaveBeenCalledWith(201);
    });
});

describe("getConceptsForBooking", () => {
    it("scopes to the booking id in the route", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 1 }]));

        const req = { params: { bookingId: "3" } };
        const res = mockRes();

        getConceptsForBooking(req, res);

        expect(db.query.mock.calls[0][1]).toEqual(["3"]);
    });
});

describe("deleteConcept", () => {
    it("deletes by the route id param", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = { params: { id: "6" } };
        const res = mockRes();

        deleteConcept(req, res);

        expect(db.query.mock.calls[0][1]).toEqual(["6"]);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });
});
