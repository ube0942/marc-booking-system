// Unit tests for controllers/trackingController.js. The db module is
// fully mocked (query dispatch based on the SQL text) so these run
// without a real MySQL connection.
// Run with: npm test

jest.mock("../config/db", () => {
    const poolQuery = jest.fn();
    return {
        query: jest.fn(),
        promise: () => ({ query: poolQuery }),
        __poolQuery: poolQuery,
    };
});

const db = require("../config/db");
const { STAGES, updateMilestones, getTracking } = require("../controllers/trackingController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

describe("STAGES", () => {
    it("is the fixed 5-stage roadmap in order", () => {
        expect(STAGES).toEqual([
            "Initial Consultation",
            "Design Proposal",
            "Material Selection",
            "Execution",
            "Final Handover",
        ]);
    });
});

describe("updateMilestones", () => {
    it("computes progress as a percentage of completed milestones and sets current_stage to the last completed one", async () => {
        // Route every query by matching on the SQL text — this test
        // cares about the progress-% math, not the exact query order.
        db.__poolQuery.mockImplementation((sql) => {
            if (sql.includes("SELECT id FROM tracking_milestones")) {
                return Promise.resolve([[{ id: 1 }]]); // already seeded, skip seedMilestones
            }
            if (sql.includes("UPDATE tracking_milestones")) {
                return Promise.resolve([{}]);
            }
            if (sql.includes("SELECT label, completed FROM tracking_milestones")) {
                // 3 of 5 completed, in STAGES order — expect 60% and
                // current_stage = "Material Selection" (the last completed).
                return Promise.resolve([[
                    { label: "Initial Consultation", completed: 1 },
                    { label: "Design Proposal", completed: 1 },
                    { label: "Material Selection", completed: 1 },
                    { label: "Execution", completed: 0 },
                    { label: "Final Handover", completed: 0 },
                ]]);
            }
            if (sql.includes("SELECT id FROM tracking WHERE booking_id")) {
                return Promise.resolve([[{ id: 9 }]]); // tracking row already exists
            }
            if (sql.includes("UPDATE tracking SET progress")) {
                return Promise.resolve([{}]);
            }
            return Promise.resolve([[]]);
        });

        const req = {
            params: { id: "3" },
            body: {
                milestones: [
                    { label: "Initial Consultation", completed: true },
                    { label: "Design Proposal", completed: true },
                    { label: "Material Selection", completed: true },
                    { label: "Execution", completed: false },
                    { label: "Final Handover", completed: false },
                ],
            },
        };
        const res = mockRes();

        await updateMilestones(req, res);

        expect(res.json).toHaveBeenCalledWith({
            success: true,
            progress: 60,
            current_stage: "Material Selection",
        });
    });

    it("sets current_stage to Final Handover once progress reaches 100%", async () => {
        db.__poolQuery.mockImplementation((sql) => {
            if (sql.includes("SELECT id FROM tracking_milestones")) return Promise.resolve([[{ id: 1 }]]);
            if (sql.includes("UPDATE tracking_milestones")) return Promise.resolve([{}]);
            if (sql.includes("SELECT label, completed FROM tracking_milestones")) {
                return Promise.resolve([STAGES.map((label) => ({ label, completed: 1 }))]);
            }
            if (sql.includes("SELECT id FROM tracking WHERE booking_id")) return Promise.resolve([[{ id: 9 }]]);
            if (sql.includes("UPDATE tracking SET progress")) return Promise.resolve([{}]);
            return Promise.resolve([[]]);
        });

        const req = {
            params: { id: "3" },
            body: { milestones: STAGES.map((label) => ({ label, completed: true })) },
        };
        const res = mockRes();

        await updateMilestones(req, res);

        expect(res.json).toHaveBeenCalledWith({
            success: true,
            progress: 100,
            current_stage: "Final Handover",
        });
    });

    it("rejects an empty milestones array with a 400", async () => {
        const req = { params: { id: "3" }, body: { milestones: [] } };
        const res = mockRes();

        await updateMilestones(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });
});

describe("getTracking — ownership", () => {
    // Regression test for a real bug: this endpoint only required
    // verifyToken, with no check on whether the booking was actually
    // the requester's — any authenticated client could view any other
    // client's project progress by guessing sequential booking ids.
    it("rejects a client viewing another client's booking", async () => {
        db.__poolQuery.mockImplementation((sql) => {
            if (sql.includes("SELECT user_id FROM bookings")) {
                return Promise.resolve([[{ user_id: 999 }]]);
            }
            return Promise.resolve([[]]);
        });

        const req = { params: { id: "3" }, user: { id: 5, role: "client" } };
        const res = mockRes();

        await getTracking(req, res);

        expect(res.status).toHaveBeenCalledWith(403);
    });

    it("returns tracking data for the client's own booking", async () => {
        db.__poolQuery.mockImplementation((sql) => {
            if (sql.includes("SELECT user_id FROM bookings")) {
                return Promise.resolve([[{ user_id: 5 }]]);
            }
            if (sql.includes("SELECT * FROM tracking")) {
                return Promise.resolve([[]]); // no tracking row yet -> synthetic response
            }
            return Promise.resolve([[]]);
        });

        const req = { params: { id: "3" }, user: { id: 5, role: "client" } };
        const res = mockRes();

        await getTracking(req, res);

        expect(res.status).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ booking_id: 3, progress: 0 })
        );
    });

    it("lets an admin view any booking's tracking without an ownership check", async () => {
        db.__poolQuery.mockImplementation((sql) => {
            if (sql.includes("SELECT * FROM tracking")) return Promise.resolve([[]]);
            return Promise.resolve([[]]);
        });

        const req = { params: { id: "3" }, user: { id: 1, role: "admin" } };
        const res = mockRes();

        await getTracking(req, res);

        // Admin path never queries bookings at all — it skips the check.
        const calledBookingsQuery = db.__poolQuery.mock.calls.some(([sql]) => sql.includes("SELECT user_id FROM bookings"));
        expect(calledBookingsQuery).toBe(false);
        expect(res.status).not.toHaveBeenCalled();
    });
});
