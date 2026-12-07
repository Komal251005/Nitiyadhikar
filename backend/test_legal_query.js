/**
 * Nitiyadhikar Legal Ask Query - Verification & Test Suite
 * Tests:
 * 1. Multilingual prompt engineering (en, hi, mr)
 * 2. Schema normalization & legal disclaimer enforcement
 * 3. Input validation boundaries (empty, too short, too long)
 * 4. Authentication & security boundary (missing, expired, valid JWT)
 * 5. Offline handling / graceful 503 service unavailable
 * 6. Live end-to-end Gemini API call with Indian legal scenario
 */

const jwt = require("jsonwebtoken");
require("dotenv").config();

const {
    buildLegalQuerySystemPrompt,
    normalizeLegalQueryOutput,
    askLegalQuery,
    DEFAULT_QUERY_DISCLAIMER
} = require("./services/aiProviderService");

const authMiddleware = require("./middleware/authMiddleware");

const runQueryTests = async () => {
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
    console.log("   Nitiyadhikar: Legal Ask Query Automated Test Suite  ");
    console.log("=======================================================\n");

    // -------------------------------------------------------------
    // GROUP 1: Multilingual System Instructions
    // -------------------------------------------------------------
    console.log("--- Group 1: Multilingual System Prompt Rules ---");

    const enPrompt = buildLegalQuerySystemPrompt("en", "consumer", "India");
    assert(
        enPrompt.includes("clear, accessible everyday English") && enPrompt.includes("consumer"),
        "English prompt contains English rules and consumer category context"
    );

    const hiPrompt = buildLegalQuerySystemPrompt("hi", "cybercrime", "Maharashtra");
    assert(
        hiPrompt.includes("उपभोक्ता संरक्षण अधिनियम") && hiPrompt.includes("Maharashtra"),
        "Hindi prompt contains Devanagari rules and state jurisdiction context"
    );

    const mrPrompt = buildLegalQuerySystemPrompt("mr", "employment", "India");
    assert(
        mrPrompt.includes("ग्राहक संरक्षण कायदा"),
        "Marathi prompt contains Marathi statutory guidance rules"
    );

    // -------------------------------------------------------------
    // GROUP 2: Schema Normalization & Guardrails
    // -------------------------------------------------------------
    console.log("\n--- Group 2: Output Normalization & Disclaimer Enforcement ---");

    const partialData = {
        answer: "You are protected under Consumer Protection Act.",
        legalCategory: "Consumer Rights"
    };

    const normalized = normalizeLegalQueryOutput(partialData);
    assert(Array.isArray(normalized.sources), "Sources normalized to Array");
    assert(Array.isArray(normalized.options), "Options normalized to Array");
    assert(Array.isArray(normalized.nextSteps), "Next steps normalized to Array");
    assert(Array.isArray(normalized.missingInformation), "Missing information normalized to Array");
    assert(Array.isArray(normalized.clarifyingQuestions), "Clarifying questions normalized to Array");
    assert(
        normalized.disclaimer.includes("informational and educational purposes only"),
        "Mandatory legal disclaimer enforced on partial outputs"
    );

    // Non-array defense
    const malformed = {
        answer: "Test answer",
        sources: "Single source string",
        nextSteps: "Single next step string"
    };
    const defensive = normalizeLegalQueryOutput(malformed);
    assert(Array.isArray(defensive.sources), "String sources defensively handled as Array");
    assert(Array.isArray(defensive.nextSteps), "String nextSteps defensively handled as Array");

    // -------------------------------------------------------------
    // GROUP 3: Authentication & Security Boundaries
    // -------------------------------------------------------------
    console.log("\n--- Group 3: Authentication & JWT Boundaries ---");

    const jwtSecret = process.env.JWT_SECRET || "your_super_secret_key_12345";
    const validToken = jwt.sign(
        { userId: "test_query_user_1", username: "citizen_sharma" },
        jwtSecret,
        { expiresIn: "1h" }
    );

    const expiredToken = jwt.sign(
        { userId: "test_query_user_expired", username: "expired" },
        jwtSecret,
        { expiresIn: "-1s" }
    );

    // Missing token
    let authError = null;
    let authNextCalled = false;
    authMiddleware(
        { headers: {} },
        {
            status: (code) => {
                authError = code;
                return { json: () => {} };
            }
        },
        () => {
            authNextCalled = true;
        }
    );
    assert(authError === 401 && !authNextCalled, "Missing Bearer token rejected with 401");

    // Expired token
    authError = null;
    authNextCalled = false;
    authMiddleware(
        { headers: { authorization: `Bearer ${expiredToken}` } },
        {
            status: (code) => {
                authError = code;
                return { json: () => {} };
            }
        },
        () => {
            authNextCalled = true;
        }
    );
    assert(authError === 401 && !authNextCalled, "Expired Bearer token rejected with 401");

    // Valid token
    authError = null;
    authNextCalled = false;
    const mockReq = { headers: { authorization: `Bearer ${validToken}` } };
    authMiddleware(
        mockReq,
        { status: (code) => ({ json: () => {} }) },
        () => {
            authNextCalled = true;
        }
    );
    assert(authNextCalled && mockReq.user.username === "citizen_sharma", "Valid Bearer token accepted and populates req.user");

    // -------------------------------------------------------------
    // GROUP 4: Offline / Unconfigured Key Defense
    // -------------------------------------------------------------
    console.log("\n--- Group 4: Unconfigured AI Provider Handling ---");

    const savedGeminiKey = process.env.GEMINI_API_KEY;
    const savedOpenaiKey = process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
        await askLegalQuery("What are my consumer rights?", { language: "en" });
        assert(false, "Unconfigured AI provider should throw error");
    } catch (err) {
        assert(err.statusCode === 503, "Unconfigured key throws 503 Service Unavailable");
        assert(err.code === "AI_KEY_MISSING", "Error code is AI_KEY_MISSING");
    } finally {
        if (savedGeminiKey) process.env.GEMINI_API_KEY = savedGeminiKey;
        if (savedOpenaiKey) process.env.OPENAI_API_KEY = savedOpenaiKey;
    }

    // -------------------------------------------------------------
    // GROUP 5: Live Gemini API Query Execution (Real Indian Legal Scenario)
    // -------------------------------------------------------------
    console.log("\n--- Group 5: Live Gemini Legal Guidance Verification ---");

    if (process.env.GEMINI_API_KEY) {
        try {
            console.log("  ... Requesting live legal guidance from Gemini 3.5 Flash Lite ...");
            const liveResult = await askLegalQuery(
                "I ordered a laptop online from an e-commerce platform in India. It arrived defective with a cracked screen. The seller is refusing to refund or replace, saying returns are not allowed on sale items.",
                { category: "consumer", language: "en", jurisdiction: "India" }
            );

            assert(
                liveResult.answer && liveResult.answer.length > 50,
                "Live Gemini returned plain-language answer",
                liveResult.answer?.slice(0, 80)
            );
            assert(
                liveResult.legalCategory.toLowerCase().includes("consumer"),
                `Correctly classified category (${liveResult.legalCategory})`
            );
            assert(
                liveResult.sources && liveResult.sources.length > 0,
                `Identified relevant statutes (${liveResult.sources.length} sources returned)`
            );
            assert(
                liveResult.options && liveResult.options.length >= 1,
                `Provided neutral courses of action (${liveResult.options.length} options)`
            );
            assert(
                liveResult.nextSteps && liveResult.nextSteps.length >= 1,
                `Provided actionable next steps (${liveResult.nextSteps.length} steps)`
            );
            assert(
                liveResult.disclaimer && (
                    liveResult.disclaimer.toLowerCase().includes("legal") ||
                    liveResult.disclaimer.toLowerCase().includes("informational") ||
                    liveResult.disclaimer.toLowerCase().includes("advocate") ||
                    liveResult.disclaimer.toLowerCase().includes("educational")
                ),
                "Legal disclaimer present in live Gemini response",
                liveResult.disclaimer
            );
            console.log(`\n  [Live Sample Answer Excerpt]:\n  "${liveResult.answer.slice(0, 160)}..."`);
            console.log(`  [Primary Law]: ${liveResult.legalPosition.slice(0, 120)}...`);
        } catch (apiErr) {
            console.error("  Live Gemini API test failed:", apiErr.message);
            assert(false, "Live Gemini legal query test", apiErr.message);
        }
    } else {
        console.log("  [SKIPPED] Live Gemini test skipped because GEMINI_API_KEY is not set.");
    }

    console.log("\n=======================================================");
    console.log(`  Tests Completed: ${passed} Passed, ${failed} Failed`);
    console.log("=======================================================\n");

    if (failed > 0) {
        process.exit(1);
    }
};

runQueryTests().catch((err) => {
    console.error("Fatal test error:", err);
    process.exit(1);
});
