// Unit test for controllers/landingController.js — purely static
// data, no db involved. Run with: npm test

const { getLanding } = require("../controllers/landingController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

describe("getLanding", () => {
    it("returns the expected static shape", () => {
        const res = mockRes();

        getLanding({}, res);

        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                company: "MARC Interior Design",
                featuredWorks: expect.any(Array),
                services: expect.any(Array),
            })
        );
    });
});
