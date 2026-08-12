// Unit test for controllers/homeController.js — purely static data,
// no db involved. Run with: npm test

const { getHome } = require("../controllers/homeController");

function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

describe("getHome", () => {
    it("returns the expected static shape", () => {
        const res = mockRes();

        getHome({}, res);

        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                company: "MARC Interior Design",
                services: expect.any(Array),
            })
        );
    });
});
