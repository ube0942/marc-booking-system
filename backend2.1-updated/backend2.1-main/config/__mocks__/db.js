// Manual mock for config/db.js, auto-used whenever a test calls
// jest.mock("../../config/db") (or the right relative path) with no
// factory. Used by the integration tests, which require the real
// server.js — every controller server.js transitively pulls in needs
// SOMETHING here, whether it calls db.query (callback style) or
// db.promise().query (promise style).
const query = jest.fn((sql, paramsOrCb, maybeCb) => {
    const cb = typeof paramsOrCb === "function" ? paramsOrCb : maybeCb;
    if (cb) cb(null, []);
});

const promiseQuery = jest.fn(async () => [[]]);

module.exports = {
    query,
    promise: () => ({ query: promiseQuery }),
    getConnection: jest.fn((cb) => cb && cb(null, { release: () => {} })),
    __promiseQuery: promiseQuery,
};
