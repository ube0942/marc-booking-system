// Unit tests for controllers/reportController.js — db.promise() is
// mocked, dispatched by matching on distinctive SQL text rather than
// call order, since Promise.all doesn't guarantee the 6 parallel
// queries resolve in array-literal order. Run with: npm test

jest.mock("../config/db", () => {
    const poolQuery = jest.fn();
    return {
        query: jest.fn(),
        promise: () => ({ query: poolQuery }),
        __poolQuery: poolQuery,
    };
});

const db = require("../config/db");
const { getSummary } = require("../controllers/reportController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

function setupHappyPathMock() {
    db.__poolQuery.mockImplementation((sql) => {
        if (sql.includes("COUNT(*) AS totalClients")) {
            return Promise.resolve([[{ totalClients: 4 }]]);
        }
        if (sql.includes("GROUP BY status")) {
            return Promise.resolve([[
                { status: "Pending", count: 1 },
                { status: "Approved", count: 2 },
            ]]);
        }
        if (sql.includes("verifiedRevenue")) {
            return Promise.resolve([[{ verifiedRevenue: "1500.00" }]]);
        }
        if (sql.includes("pendingRevenue")) {
            return Promise.resolve([[{ pendingRevenue: "500.00" }]]);
        }
        if (sql.includes("FROM bookings b LEFT JOIN users")) {
            return Promise.resolve([[{ id: 1, service_type: "Kitchen", status: "Approved", client_name: "Jane" }]]);
        }
        if (sql.includes("FROM payments p LEFT JOIN users")) {
            return Promise.resolve([[{ id: 1, amount: "1500.00", status: "Verified", client_name: "Jane" }]]);
        }
        return Promise.resolve([[]]);
    });
}

describe("getSummary", () => {
    it("assembles all 6 parallel queries into one summary object", async () => {
        setupHappyPathMock();

        const req = {};
        const res = mockRes();

        await getSummary(req, res);

        expect(res.json).toHaveBeenCalledWith({
            totalClients: 4,
            bookingsByStatus: [
                { status: "Pending", count: 1 },
                { status: "Approved", count: 2 },
            ],
            verifiedRevenue: "1500.00",
            pendingRevenue: "500.00",
            recentBookings: [{ id: 1, service_type: "Kitchen", status: "Approved", client_name: "Jane" }],
            recentPayments: [{ id: 1, amount: "1500.00", status: "Verified", client_name: "Jane" }],
        });
        expect(res.status).not.toHaveBeenCalled();
    });

    it("returns a clean 500 if any of the parallel queries fails", async () => {
        db.__poolQuery.mockImplementation((sql) => {
            if (sql.includes("COUNT(*) AS totalClients")) {
                return Promise.reject(new Error("connection lost"));
            }
            return Promise.resolve([[{}]]);
        });

        const req = {};
        const res = mockRes();

        await getSummary(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: false, message: "connection lost" })
        );
    });
});
