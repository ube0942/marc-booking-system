const express = require("express");
const router = express.Router();

const { getHome } = require("../controllers/homeController");

// Previously this route ignored homeController.js entirely and inlined
// a placeholder response — wired it up for real.
router.get("/", getHome);

module.exports = router;
