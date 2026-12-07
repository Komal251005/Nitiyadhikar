const BASE_URL = import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000/api";
const QUERY_API_URL = `${BASE_URL}/query`;

/**
 * Sends a legal question or situation to the Gemini-powered backend for Indian legal guidance
 * @param {string} query - The citizen's description of their situation
 * @param {Object} options - { category, language, jurisdiction }
 * @returns {Promise<Object>} Structured guidance response adhering to Nitiyadhikar schema
 */
export const askLegalQuery = async (query, options = {}) => {
    const token = localStorage.getItem("token");

    if (!token) {
        const error = new Error("Please sign in or create an account to get legal guidance.");
        error.code = "AUTH_REQUIRED";
        error.status = 401;
        throw error;
    }

    const response = await fetch(`${QUERY_API_URL}/ask`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
            query,
            category: options.category || "other",
            language: options.language || "en",
            jurisdiction: options.jurisdiction || "India"
        })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const errorMessage = data.message || `Request failed with status ${response.status}`;
        const error = new Error(errorMessage);
        error.status = response.status;
        error.code = data.code || "QUERY_ERROR";
        throw error;
    }

    return data;
};
