// Unit tests for controllers/paymentController.js — db is fully mocked.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));

const db = require("../config/db");
const { createPayment, getPayments } = require("../controllers/paymentController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
});

describe("createPayment", () => {
    it("rejects when booking_id, amount, or reference_number is missing", () => {
        const req = { user: { id: 5 }, body: { amount: "100" }, file: undefined };
        const res = mockRes();

        createPayment(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    it("attributes the payment to the authenticated user and stores the uploaded proof path", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 77 }));

        const req = {
            user: { id: 5 },
            body: { booking_id: 3, amount: "1500.00", reference_number: "REF123" },
            file: { filename: "1699999999-123456789.jpg" },
        };
        const res = mockRes();

        createPayment(req, res);

        const [, params] = db.query.mock.calls[0];
        expect(params).toEqual([3, 5, "1500.00", "REF123", "/uploads/payments/1699999999-123456789.jpg"]);
        expect(res.status).toHaveBeenCalledWith(201);
    });

    it("stores a null proof path when no file was uploaded", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 78 }));

        const req = {
            user: { id: 5 },
            body: { booking_id: 3, amount: "500", reference_number: "REF456" },
            file: undefined,
        };
        const res = mockRes();

        createPayment(req, res);

        const [, params] = db.query.mock.calls[0];
        expect(params[4]).toBeNull();
    });
});

describe("getPayments", () => {
    it("scopes the /mine route to the logged-in user's id", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 1 }]));

        const req = { user: { id: 5 }, path: "/mine", params: {} };
        const res = mockRes();

        getPayments(req, res);

        const [sql, params] = db.query.mock.calls[0];
        expect(sql).toMatch(/WHERE user_id = \?/);
        expect(params).toEqual([5]);
    });

    it("returns all payments joined with client name for the admin (no path/id params)", () => {
        db.query.mockImplementation((sql, cb) => cb(null, [{ id: 1, client_name: "Jane" }]));

        const req = { user: { id: 1, role: "admin" }, path: "/", params: {} };
        const res = mockRes();

        getPayments(req, res);

        const [sql] = db.query.mock.calls[0];
        expect(sql).toMatch(/LEFT JOIN users/);
        expect(res.json).toHaveBeenCalledWith([{ id: 1, client_name: "Jane" }]);
    });
});
