const fs = require("fs");
const { validatePdfSignature, extractTextFromPdf } = require("../services/pdfService");
const { analyzeLegalDocument } = require("../services/aiProviderService");

/**
 * Handles document simplification requests
 * POST /api/documents/simplify
 */
const simplifyDocument = async (req, res) => {
    const uploadedFile = req.file;

    try {
        // 1. Check file presence
        if (!uploadedFile) {
            return res.status(400).json({
                success: false,
                message: "No document uploaded. Please upload a PDF file."
            });
        }

        // 2. Validate requested language
        const targetLanguage = (req.body.language || "en").toLowerCase().trim();
        const supportedLanguages = ["en", "hi", "mr"];
        const selectedLanguage = supportedLanguages.includes(targetLanguage)
            ? targetLanguage
            : "en";

        // 3. Validate PDF magic bytes signature
        const signatureCheck = await validatePdfSignature(uploadedFile.path);
        if (!signatureCheck.valid) {
            return res.status(400).json({
                success: false,
                message: signatureCheck.error || "The uploaded file does not have a valid PDF signature."
            });
        }

        // 4. Extract text from digital PDF
        const extraction = await extractTextFromPdf(uploadedFile.path);

        // 5. Send to AI Provider service
        const analysis = await analyzeLegalDocument(extraction.text, {
            language: selectedLanguage,
            filename: uploadedFile.originalname
        });

        // 6. Return structured response
        return res.status(200).json({
            success: true,
            filename: uploadedFile.originalname,
            fileSize: uploadedFile.size,
            pageCount: extraction.numPages,
            language: selectedLanguage,
            analysis
        });

    } catch (error) {
        // Determine appropriate HTTP status code
        const statusCode = error.statusCode || 500;
        const safeMessage = error.message || "An unexpected error occurred while analyzing the document.";

        // Avoid logging document text or confidential information
        console.error(
            `[DocumentSimplifier Error] Status: ${statusCode}, Code: ${error.code || "N/A"}, Message: ${safeMessage}`
        );

        return res.status(statusCode).json({
            success: false,
            message: safeMessage,
            code: error.code || "SIMPLIFICATION_FAILED"
        });

    } finally {
        // Cleanup temporary uploaded file on both success and failure
        if (uploadedFile && uploadedFile.path) {
            try {
                await fs.promises.unlink(uploadedFile.path);
            } catch (unlinkErr) {
                // Ignore if file was already removed
            }
        }
    }
};

module.exports = {
    simplifyDocument
};
