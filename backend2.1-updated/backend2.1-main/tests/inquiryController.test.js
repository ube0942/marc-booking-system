// Unit tests for controllers/inquiryController.js — db is fully mocked.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));

const db = require("../config/db");
const { createInquiry, deleteInquiry } = require("../controllers/inquiryController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
});

describe("createInquiry", () => {
    it("is a public endpoint — works with no req.user at all", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 1 }));

        const req = {
            body: { fullname: "Visitor", email: "visitor@x.com", subject: "Question", message: "Hi there" },
        };
        const res = mockRes();

        expect(() => createInquiry(req, res)).not.toThrow();
        expect(db.query.mock.calls[0][1]).toEqual(["Visitor", "visitor@x.com", "Question", "Hi there"]);
    });
});

describe("deleteInquiry", () => {
    it("deletes by the route id param", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = { params: { id: "2" } };
        const res = mockRes();

        deleteInquiry(req, res);

        expect(db.query.mock.calls[0][1]).toEqual(["2"]);
    });
});
