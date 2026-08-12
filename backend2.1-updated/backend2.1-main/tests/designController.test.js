// Unit tests for controllers/designController.js — db is fully mocked.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));

const db = require("../config/db");
const { createDesign, updateDesign, deleteDesign } = require("../controllers/designController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
});

describe("createDesign", () => {
    // Regression test for the same class of bug fixed in bookingController:
    // this used to trust req.body.user_id.
    it("uses the authenticated user's id, not any user_id in the request body", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 1 }));

        const req = {
            user: { id: 5 },
            body: { user_id: 999, title: "Custom shelving", description: "Floating shelves" },
        };
        const res = mockRes();

        createDesign(req, res);

        expect(db.query.mock.calls[0][1][0]).toBe(5);
    });
});

describe("updateDesign", () => {
    // Same class of bug fixed in bookingController.updateBooking: a
    // partial update used to overwrite the other field with undefined
    // (-> NULL) instead of preserving it.
    it("preserves description when only title is provided", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = { params: { id: "3" }, body: { title: "New title" } };
        const res = mockRes();

        updateDesign(req, res);

        const [sql, params] = db.query.mock.calls[0];
        expect(sql).toMatch(/description=COALESCE\(\?,description\)/);
        expect(params).toEqual(["New title", null, "3"]);
    });
});

describe("deleteDesign", () => {
    it("deletes by the route id param", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = { params: { id: "4" } };
        const res = mockRes();

        deleteDesign(req, res);

        expect(db.query.mock.calls[0][1]).toEqual(["4"]);
    });
});
