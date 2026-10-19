const { askLegalQuery } = require("../services/aiProviderService");

/**
 * Handles legal query questions from users
 * POST /api/query/ask
 */
const handleLegalQuery = async (req, res) => {
    try {
        const { query, category, language, jurisdiction } = req.body;

        // 1. Validate query existence and type
        if (!query || typeof query !== "string") {
            return res.status(400).json({
                success: false,
                message: "Please describe your situation or ask a legal question.",
                code: "QUERY_REQUIRED"
            });
        }

        const trimmedQuery = query.trim();

        // 2. Length limits: min 5 chars, max 2500 chars
        if (trimmedQuery.length < 5) {
            return res.status(400).json({
                success: false,
                message: "Your query is too brief. Please describe what happened in at least 5 characters.",
                code: "QUERY_TOO_SHORT"
            });
        }

        if (trimmedQuery.length > 2500) {
            return res.status(400).json({
                success: false,
                message: "Query exceeds the maximum allowed limit of 2,500 characters. Please summarize your situation.",
                code: "QUERY_TOO_LONG"
            });
        }

        // 3. Validate requested language
        const targetLanguage = (language || "en").toLowerCase().trim();
        const supportedLanguages = ["en", "hi", "mr"];
        const selectedLanguage = supportedLanguages.includes(targetLanguage)
            ? targetLanguage
            : "en";

        // 4. Sanitize category and jurisdiction
        const safeCategory = typeof category === "string" ? category.trim().slice(0, 50) : "other";
        const safeJurisdiction = typeof jurisdiction === "string" ? jurisdiction.trim().slice(0, 100) : "India";

        // 5. Request AI legal guidance via AI provider service
        const guidance = await askLegalQuery(trimmedQuery, {
            category: safeCategory,
            language: selectedLanguage,
            jurisdiction: safeJurisdiction,
            userId: req.user?.userId || null
        });

        // 6. Return structured response
        return res.status(200).json({
            success: true,
            query: trimmedQuery,
            category: safeCategory,
            language: selectedLanguage,
            jurisdiction: safeJurisdiction,
            guidance
        });

    } catch (error) {
        const statusCode = error.statusCode || 500;
        const safeMessage = error.message || "An unexpected error occurred while processing your legal query.";

        // Avoid logging personal legal situation details
        console.error(
            `[LegalQuery Error] Status: ${statusCode}, Code: ${error.code || "N/A"}, Message: ${safeMessage}`
        );

        return res.status(statusCode).json({
            success: false,
            message: safeMessage,
            code: error.code || "QUERY_PROCESSING_FAILED"
        });
    }
};

module.exports = {
    handleLegalQuery
};
