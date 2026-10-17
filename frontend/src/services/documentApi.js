const BASE_URL = import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000/api";
const DOCUMENTS_API_URL = `${BASE_URL}/documents`;

/**
 * Uploads a text-based PDF to the backend for AI simplification and structured analysis
 * @param {File} file - PDF file object
 * @param {string} language - Target language code ('en', 'hi', 'mr')
 * @returns {Promise<Object>} Structured document analysis result
 */
export const simplifyPdf = async (file, language = "en") => {
    const token = localStorage.getItem("token");

    if (!token) {
        const error = new Error("You must be logged in to analyze documents.");
        error.code = "AUTH_REQUIRED";
        throw error;
    }

    const formData = new FormData();
    formData.append("document", file);
    formData.append("language", language);

    const response = await fetch(`${DOCUMENTS_API_URL}/simplify`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`
        },
        body: formData
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const errorMessage = data.message || `Request failed with status ${response.status}`;
        const error = new Error(errorMessage);
        error.status = response.status;
        error.code = data.code || "SIMPLIFY_ERROR";
        throw error;
    }

    return data;
};
