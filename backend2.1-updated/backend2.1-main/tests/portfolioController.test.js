// Unit tests for controllers/portfolioController.js — db is fully mocked.
// Run with: npm test

jest.mock("../config/db", () => ({
    query: jest.fn(),
}));

const db = require("../config/db");
const { addPortfolio, updatePortfolio, deletePortfolio } = require("../controllers/portfolioController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    db.query.mockReset();
});

describe("addPortfolio", () => {
    it("uses the uploaded file path when a file is present, ignoring any body.image", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 1 }));

        const req = {
            body: { title: "Kitchen", description: "Modern kitchen", image: "http://someone-elses-url.com/x.jpg" },
            file: { filename: "1699999999-abc.jpg" },
        };
        const res = mockRes();

        addPortfolio(req, res);

        const [, params] = db.query.mock.calls[0];
        expect(params).toEqual(["Kitchen", "Modern kitchen", "/uploads/portfolio/1699999999-abc.jpg"]);
    });

    it("falls back to body.image when no file was uploaded", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 2 }));

        const req = {
            body: { title: "Kitchen", description: "Modern kitchen", image: "https://example.com/x.jpg" },
            file: undefined,
        };
        const res = mockRes();

        addPortfolio(req, res);

        const [, params] = db.query.mock.calls[0];
        expect(params[2]).toBe("https://example.com/x.jpg");
    });

    it("returns the new portfolioId on success", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null, { insertId: 55 }));

        const req = { body: { title: "x", description: "y" }, file: undefined };
        const res = mockRes();

        addPortfolio(req, res);

        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: true, portfolioId: 55 })
        );
    });
});

describe("updatePortfolio", () => {
    it("uses the uploaded file path when replacing the image", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = {
            params: { id: "7" },
            body: { title: "Living Room", description: "Cozy" },
            file: { filename: "new-image.jpg" },
        };
        const res = mockRes();

        updatePortfolio(req, res);

        const [, params] = db.query.mock.calls[0];
        expect(params).toEqual(["Living Room", "Cozy", "/uploads/portfolio/new-image.jpg", "7"]);
    });

    // Regression test for a real bug: the admin edit form doesn't send
    // an image field at all unless a new file is picked. Without
    // COALESCE in the query, editing just the title/description used
    // to silently NULL out the existing image every time.
    it("preserves the existing image when editing title/description without a new file", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = {
            params: { id: "7" },
            body: { title: "Updated Title" }, // no description, no image, no file
            file: undefined,
        };
        const res = mockRes();

        updatePortfolio(req, res);

        const [sql, params] = db.query.mock.calls[0];
        expect(sql).toMatch(/image=COALESCE\(\?,image\)/);
        expect(params).toEqual(["Updated Title", null, null, "7"]);
    });
});

describe("deletePortfolio", () => {
    it("deletes by the route id param", () => {
        db.query.mockImplementation((sql, params, cb) => cb(null));

        const req = { params: { id: "3" } };
        const res = mockRes();

        deletePortfolio(req, res);

        expect(db.query.mock.calls[0][1]).toEqual(["3"]);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });
});
