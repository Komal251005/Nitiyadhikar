const fs = require("fs");
const pdf = require("pdf-parse");

// Document text ceiling to prevent unbounded model token usage (~35-40 pages)
const MAX_CHARACTER_LIMIT = 60000;

/**
 * Validates the binary header of a file to confirm valid PDF magic bytes.
 * Valid PDF files start with %PDF- (0x25 0x50 0x44 0x46 0x2D).
 */
const validatePdfSignature = async (filePath) => {
    let fileHandle = null;
    try {
        fileHandle = await fs.promises.open(filePath, "r");
        const headerBuffer = Buffer.alloc(5);
        await fileHandle.read(headerBuffer, 0, 5, 0);
        const header = headerBuffer.toString("utf-8");

        if (!header.startsWith("%PDF-")) {
            return {
                valid: false,
                error: "Invalid file signature. The uploaded file is not a valid PDF document."
            };
        }

        return { valid: true };
    } catch (error) {
        return {
            valid: false,
            error: "Unable to inspect file signature: " + error.message
        };
    } finally {
        if (fileHandle) {
            await fileHandle.close().catch(() => {});
        }
    }
};

/**
 * Extracts raw text from a text-based/digital PDF file using pdf-parse.
 * Handles encrypted, corrupt, and text-empty PDFs gracefully.
 */
const extractTextFromPdf = async (filePath) => {
    try {
        const fileBuffer = await fs.promises.readFile(filePath);

        if (fileBuffer.length === 0) {
            const err = new Error("The uploaded PDF file is empty (0 bytes).");
            err.statusCode = 400;
            throw err;
        }

        const pdfData = await pdf(fileBuffer);

        const extractedText = (pdfData.text || "").trim();
        const numPages = pdfData.numpages || 1;

        // Check if digital text was found
        if (!extractedText || extractedText.length < 20) {
            const err = new Error(
                "No readable text found in this PDF. The document may be a scanned image or photographic copy. In this phase, Nitiyadhikar supports digital/text-based PDFs."
            );
            err.statusCode = 422;
            err.code = "EMPTY_DIGITAL_TEXT";
            throw err;
        }

        // Enforce maximum safe character boundary without silent truncation
        if (extractedText.length > MAX_CHARACTER_LIMIT) {
            const err = new Error(
                `Document text length (${extractedText.length.toLocaleString()} characters) exceeds the maximum processing limit of ${MAX_CHARACTER_LIMIT.toLocaleString()} characters (approx. 35 pages). Please upload a specific section or notice excerpt.`
            );
            err.statusCode = 413;
            err.code = "TEXT_LIMIT_EXCEEDED";
            throw err;
        }

        return {
            text: extractedText,
            numPages,
            info: pdfData.info || {}
        };
    } catch (error) {
        // Distinguish password/encryption errors
        if (
            error.message &&
            (error.message.includes("password") ||
                error.message.includes("PasswordException") ||
                error.name === "PasswordException")
        ) {
            const err = new Error(
                "The uploaded PDF is password-protected or encrypted. Please remove password protection before uploading."
            );
            err.statusCode = 422;
            err.code = "PDF_ENCRYPTED";
            throw err;
        }

        // Rethrow if already formatted with status code
        if (error.statusCode) {
            throw error;
        }

        // Generic parse failure
        const parseErr = new Error(
            `Could not parse the PDF file: ${error.message || "Corrupted or unsupported format"}`
        );
        parseErr.statusCode = 400;
        parseErr.code = "PDF_PARSE_FAILED";
        throw parseErr;
    }
};

module.exports = {
    validatePdfSignature,
    extractTextFromPdf,
    MAX_CHARACTER_LIMIT
};
