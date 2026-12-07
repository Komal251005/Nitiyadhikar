const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { handleLegalQuery } = require("../controllers/queryController");

const router = express.Router();

/**
 * Route: POST /api/query/ask
 * Authenticated endpoint for Gemini-powered legal situation analysis & guidance
 */
router.post("/ask", authMiddleware, handleLegalQuery);

module.exports = router;
