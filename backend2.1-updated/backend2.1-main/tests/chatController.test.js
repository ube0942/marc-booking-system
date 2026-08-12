// Unit tests for controllers/chatController.js — db is fully mocked.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));

const db = require("../config/db");
const { sendMessage, sendMessageAsAdmin, getMyMessages } = require("../controllers/chatController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
});

describe("sendMessage (client)", () => {
    it("rejects an empty message", () => {
        const req = { user: { id: 5 }, body: {} };
        const res = mockRes();

        sendMessage(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.query).not.toHaveBeenCalled();
    });

    it("saves the message under the authenticated user's id, not any id in the body", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 1 }));

        const req = { user: { id: 5 }, body: { message: "hello", user_id: 999 } };
        const res = mockRes();

        sendMessage(req, res);

        const [, firstInsertParams] = db.query.mock.calls[0];
        expect(firstInsertParams[0]).toBe(5); // req.user.id, not 999
    });

    it("returns the booking FAQ reply for a booking-related question", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 2 }));

        const req = { user: { id: 5 }, body: { message: "how do I make a booking?" } };
        const res = mockRes();

        sendMessage(req, res);

        const jsonArg = res.json.mock.calls[0][0];
        expect(jsonArg.reply.message).toMatch(/Book tab/);
        expect(jsonArg.reply.sender).toBe("assistant");
    });

    it("falls back to the generic reply for an unmatched question", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 3 }));

        const req = { user: { id: 5 }, body: { message: "what is the meaning of life" } };
        const res = mockRes();

        sendMessage(req, res);

        const jsonArg = res.json.mock.calls[0][0];
        expect(jsonArg.reply.message).toMatch(/rephrase that/);
    });
});

describe("sendMessageAsAdmin", () => {
    it("rejects an empty message", () => {
        const req = { params: { userId: "5" }, body: {} };
        const res = mockRes();

        sendMessageAsAdmin(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });

    it("stores the message with sender='admin' and also creates a notification for the client", () => {
        db.query.mockImplementation((sql, params, cb) => {
            if (cb) cb(null, { insertId: 42 });
        });

        const req = { params: { userId: "5" }, body: { message: "We'll be there Friday." } };
        const res = mockRes();

        sendMessageAsAdmin(req, res);

        expect(db.query).toHaveBeenCalledTimes(2);

        const [firstSql, firstParams] = db.query.mock.calls[0];
        expect(firstSql).toMatch(/'admin'/);
        expect(firstParams).toEqual(["5", "We'll be there Friday."]);

        const [secondSql, secondParams] = db.query.mock.calls[1];
        expect(secondSql).toMatch(/INSERT INTO notifications/);
        expect(secondParams[0]).toBe("5");
    });
});

describe("getMyMessages", () => {
    it("scopes the query to the logged-in user's id", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, [{ id: 1 }]));

        const req = { user: { id: 5 } };
        const res = mockRes();

        getMyMessages(req, res);

        const [sql, params] = db.query.mock.calls[0];
        expect(sql).toMatch(/WHERE user_id = \?/);
        expect(params).toEqual([5]);
    });
});
