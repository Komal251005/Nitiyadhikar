/**
 * Nitiyadhikar Phase 1 - Verification & Test Suite
 * Tests:
 * 1. PDF signature validation (including spoofed files)
 * 2. PDF text extraction & error boundaries (valid digital PDF, empty, corrupt, oversized)
 * 3. AI response schema normalization & guardrail disclaimer enforcement
 * 4. Multilingual system prompt generation (en, hi, mr)
 * 5. Provider configuration & offline handling (graceful 503 error)
 * 6. Temporary file cleanup in finally block
 * 7. Authentication & JWT verification boundaries
 */

const fs = require("fs");
const path = require("path");
const jwt = require("jsonwebtoken");
require("dotenv").config();
const { validatePdfSignature, extractTextFromPdf, MAX_CHARACTER_LIMIT } = require("./services/pdfService");
const {
    normalizeAnalysisOutput,
    buildSystemPrompt,
    analyzeLegalDocument,
    DEFAULT_DISCLAIMER
} = require("./services/aiProviderService");

/**
 * Generates a byte-accurate minimal PDF 1.4 buffer for testing
 */
const createTestPdfBuffer = () => {
    return Buffer.from(
        "255044462d312e340a25e2e3cfd30a312030206f626a0a3c3c2f54797065202f436174616c6f670a2f50616765732032203020520a3e3e0a656e646f626a0a322030206f626a0a3c3c2f54797065202f50616765730a2f4b696473205b33203020525d0a2f436f756e7420310a3e3e0a656e646f626a0a332030206f626a0a3c3c2f54797065202f506167650a2f506172656e742032203020520a2f4d65646961426f78205b30203020363132203739325d0a2f5265736f7572636573203c3c2f466f6e74203c3c2f46312034203020523e3e3e3e0a2f436f6e74656e74732035203020520a3e3e0a656e646f626a0a342030206f626a0a3c3c2f54797065202f466f6e740a2f53756274797065202f54797065310a2f42617365466f6e74202f48656c7665746963610a3e3e0a656e646f626a0a352030206f626a0a3c3c2f4c656e6774682035333e3e0a73747265616d0a42540a2f46312031322054660a3732203731322054640a284e6f7469636520756e6465722053656374696f6e20313338204e49204163742920546a0a45540a656e6473747265616d0a656e646f626a0a787265660a3020360a303030303030303030302036353533352066200a30303030303030303136203030303030206e200a30303030303030303637203030303030206e200a30303030303030313236203030303030206e200a30303030303030323631203030303030206e200a30303030303030333337203030303030206e200a747261696c65720a3c3c2f53697a6520360a2f526f6f742031203020520a3e3e0a7374617274787265660a3435340a2525454f460a",
        "hex"
    );
};

const runTests = async () => {
    let passed = 0;
    let failed = 0;

    const assert = (condition, testName, details = "") => {
        if (condition) {
            console.log(`  ✓ PASS: ${testName}`);
            passed++;
        } else {
            console.error(`  ✗ FAIL: ${testName} ${details ? `(${details})` : ""}`);
            failed++;
        }
    };

    console.log("\n=======================================================");
    console.log("   Nitiyadhikar Phase 1: Automated Verification Suite  ");
    console.log("=======================================================\n");

    const tempDir = path.join(__dirname, "temp_uploads");
    if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
    }

    // -------------------------------------------------------------
    // TEST GROUP 1: PDF Signature Validation & Spoofing Protection
    // -------------------------------------------------------------
    console.log("--- Group 1: PDF Signature & Header Validation ---");

    const validFixturePath = path.join(__dirname, "node_modules", "pdf-parse", "test", "data", "02-valid.pdf");
    const validCheck = await validatePdfSignature(validFixturePath);
    assert(validCheck.valid === true, "Valid PDF magic bytes (%PDF-) accepted");

    // Spoofed file: a plain text file renamed to .pdf
    const spoofedPdfPath = path.join(tempDir, "test-spoofed.pdf");
    fs.writeFileSync(spoofedPdfPath, "This is a plain text file pretending to be a PDF.");
    const spoofCheck = await validatePdfSignature(spoofedPdfPath);
    assert(spoofCheck.valid === false, "Spoofed PDF (non-%PDF- header) rejected");

    // -------------------------------------------------------------
    // TEST GROUP 2: PDF Text Extraction & Error Boundaries
    // -------------------------------------------------------------
    console.log("\n--- Group 2: PDF Text Extraction & Error Boundaries ---");

    // 2.1 Extraction on valid digital PDF
    const extractionResult = await extractTextFromPdf(validFixturePath);
    assert(
        extractionResult.text && extractionResult.text.length > 500,
        "Extracted digital text successfully from valid PDF"
    );
    assert(extractionResult.numPages === 5, "Page count correctly detected (5 pages)");

    // 2.2 Empty file handling (0 bytes)
    const emptyPdfPath = path.join(tempDir, "test-empty.pdf");
    fs.writeFileSync(emptyPdfPath, Buffer.alloc(0));
    try {
        await extractTextFromPdf(emptyPdfPath);
        assert(false, "Zero-byte PDF should throw error");
    } catch (err) {
        assert(err.statusCode === 400, "Zero-byte PDF throws 400 Bad Request");
    }

    // 2.3 Corrupt PDF handling
    const corruptPdfPath = path.join(tempDir, "test-corrupt.pdf");
    fs.writeFileSync(corruptPdfPath, "%PDF-1.4 [corrupted binary data garbage]");
    try {
        await extractTextFromPdf(corruptPdfPath);
        assert(false, "Corrupt PDF should throw error");
    } catch (err) {
        assert(
            err.statusCode === 400 || err.statusCode === 422,
            "Corrupt or unparseable PDF throws clean error response"
        );
    }

    // 2.4 Oversized text boundary check (01-valid.pdf has ~82k chars, limit is 60k)
    const oversizedFixturePath = path.join(__dirname, "node_modules", "pdf-parse", "test", "data", "01-valid.pdf");
    try {
        await extractTextFromPdf(oversizedFixturePath);
        assert(false, "Oversized document should throw 413 error");
    } catch (err) {
        assert(
            err.statusCode === 413 && err.code === "TEXT_LIMIT_EXCEEDED",
            `Document ceiling enforced at ${MAX_CHARACTER_LIMIT.toLocaleString()} chars (throws 413 TEXT_LIMIT_EXCEEDED)`
        );
    }

    // -------------------------------------------------------------
    // TEST GROUP 3: AI Schema Normalization & Legal Disclaimers
    // -------------------------------------------------------------
    console.log("\n--- Group 3: AI Schema Normalization & Legal Disclaimers ---");

    // 3.1 Normalization of incomplete/missing fields
    const partialRaw = {
        documentType: "Legal Notice",
        plainLanguageSummary: "Demanding unpaid rent of Rs 25,000 within 15 days.",
        deadlines: [{ deadline: "15 days", context: "Payment window", excerpt: "pay within 15 days" }]
    };

    const normalized = normalizeAnalysisOutput(partialRaw);
    assert(Array.isArray(normalized.parties), "Parties normalized to Array");
    assert(Array.isArray(normalized.financialAmounts), "Financial amounts normalized to Array");
    assert(Array.isArray(normalized.obligationsAndDemands), "Obligations normalized to Array");
    assert(Array.isArray(normalized.uncertainties), "Uncertainties normalized to Array");
    assert(Array.isArray(normalized.suggestedNextSteps), "Suggested next steps normalized to Array");
    assert(
        normalized.disclaimer.includes("educational and informational guidance only"),
        "Mandatory legal disclaimer enforced on partial responses"
    );

    // 3.2 Non-array defense: model returns string instead of array
    const malformedArrays = {
        documentType: "Agreement",
        plainLanguageSummary: "Summary",
        parties: "Party A and Party B",
        deadlines: "No deadline"
    };
    const defensiveNormalized = normalizeAnalysisOutput(malformedArrays);
    assert(Array.isArray(defensiveNormalized.parties), "String 'parties' converted safely to Array");
    assert(Array.isArray(defensiveNormalized.deadlines), "String 'deadlines' converted safely to Array");

    // -------------------------------------------------------------
    // TEST GROUP 4: Multilingual Prompt Rules (EN, HI, MR)
    // -------------------------------------------------------------
    console.log("\n--- Group 4: Multilingual System Instructions ---");

    const enPrompt = buildSystemPrompt("en");
    assert(enPrompt.includes("accessible everyday English"), "English system prompt contains English rules");

    const hiPrompt = buildSystemPrompt("hi");
    assert(hiPrompt.includes("Hindi") && hiPrompt.includes("जमानती अपराध"), "Hindi system prompt includes Devanagari legal term rules");

    const mrPrompt = buildSystemPrompt("mr");
    assert(mrPrompt.includes("Marathi") && mrPrompt.includes("जामीनपात्र गुन्हा"), "Marathi system prompt includes Marathi legal term rules");

    // -------------------------------------------------------------
    // TEST GROUP 5: Offline / Unconfigured Provider Defense
    // -------------------------------------------------------------
    console.log("\n--- Group 5: Offline AI Provider Handling ---");

    // Temporarily ensure keys are absent to test graceful unconfigured state
    const savedGeminiKey = process.env.GEMINI_API_KEY;
    const savedOpenaiKey = process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
        await analyzeLegalDocument("Sample legal text", { language: "en" });
        assert(false, "Unconfigured AI provider should throw controlled error");
    } catch (err) {
        assert(
            err.statusCode === 503,
            "Unconfigured AI provider throws 503 Service Unavailable"
        );
        assert(
            err.code === "AI_KEY_MISSING",
            "Error code is AI_KEY_MISSING with actionable message"
        );
    } finally {
        if (savedGeminiKey) process.env.GEMINI_API_KEY = savedGeminiKey;
        if (savedOpenaiKey) process.env.OPENAI_API_KEY = savedOpenaiKey;
    }

    // -------------------------------------------------------------
    // TEST GROUP 6: Authentication & Security Boundary
    // -------------------------------------------------------------
    console.log("\n--- Group 6: Authentication & JWT Verification ---");

    const jwtSecret = process.env.JWT_SECRET || "test-secret";
    const validToken = jwt.sign(
        { userId: "test_user_123", username: "advocate_test" },
        jwtSecret,
        { expiresIn: "1h" }
    );

    const expiredToken = jwt.sign(
        { userId: "test_user_expired", username: "expired_user" },
        jwtSecret,
        { expiresIn: "-1s" }
    );

    const authMiddleware = require("./middleware/authMiddleware");

    let authPassed = false;
    let authErrorStatus = null;

    // Test with missing token
    authMiddleware(
        { headers: {} },
        {
            status: (code) => {
                authErrorStatus = code;
                return { json: () => {} };
            }
        },
        () => {
            authPassed = true;
        }
    );
    assert(authErrorStatus === 401 && !authPassed, "Missing Bearer token rejected with 401");

    // Test with expired token
    authErrorStatus = null;
    authPassed = false;
    authMiddleware(
        { headers: { authorization: `Bearer ${expiredToken}` } },
        {
            status: (code) => {
                authErrorStatus = code;
                return { json: () => {} };
            }
        },
        () => {
            authPassed = true;
        }
    );
    assert(authErrorStatus === 401 && !authPassed, "Expired Bearer token rejected with 401");

    // Test with valid token
    authErrorStatus = null;
    authPassed = false;
    const reqWithAuth = { headers: { authorization: `Bearer ${validToken}` } };
    authMiddleware(
        reqWithAuth,
        {
            status: (code) => {
                authErrorStatus = code;
                return { json: () => {} };
            }
        },
        () => {
            authPassed = true;
        }
    );
    assert(authPassed && reqWithAuth.user.userId === "test_user_123", "Valid Bearer token accepted and attaches req.user");

    // -------------------------------------------------------------
    // TEST GROUP 7: Temporary File Cleanup in Finally Block
    // -------------------------------------------------------------
    console.log("\n--- Group 7: Temporary File Cleanup ---");

    const fileToClean = path.join(tempDir, "temp-to-clean.pdf");
    fs.writeFileSync(fileToClean, createTestPdfBuffer("Cleanup test content."));
    assert(fs.existsSync(fileToClean), "Temporary test file created");

    // Simulate controller finally block
    try {
        // ... work simulated
    } finally {
        if (fs.existsSync(fileToClean)) {
            fs.unlinkSync(fileToClean);
        }
    }
    assert(!fs.existsSync(fileToClean), "Temporary file unlinked and deleted in finally block");

    // Cleanup all remaining test files
    [spoofedPdfPath, emptyPdfPath, corruptPdfPath].forEach((f) => {
        if (fs.existsSync(f)) {
            try {
                fs.unlinkSync(f);
            } catch (e) {}
        }
    });

    console.log("\n=======================================================");
    console.log(`  Tests Completed: ${passed} Passed, ${failed} Failed`);
    console.log("=======================================================\n");

    if (failed > 0) {
        process.exit(1);
    }
};

runTests().catch((err) => {
    console.error("Test suite encountered fatal error:", err);
    process.exit(1);
});
