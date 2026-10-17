/**
 * Nitiyadhikar AI Provider Service Layer
 * Pluggable adapter supporting Google Gemini (recommended) and OpenAI.
 * Enforces strict JSON schema validation, timeout limits, and Indian legal guardrails.
 */

const DEFAULT_DISCLAIMER =
    "Nitiyadhikar provides AI-generated document explanations for educational and informational guidance only. This analysis is unverified, may contain errors or omissions, and does not constitute formal legal counsel or replace a qualified advocate.";

// JSON Schema definition for Gemini Structured Outputs
const GEMINI_RESPONSE_SCHEMA = {
    type: "OBJECT",
    properties: {
        documentType: {
            type: "STRING",
            description: "Likely document type (e.g., Legal Notice under Section 138 NI Act, Rent Agreement, Court Summons, Employment NDA), or 'Unknown' if uncertain"
        },
        languageDetected: {
            type: "STRING",
            description: "Original language(s) detected in the source text (e.g., English, Hindi, Marathi, Bilingual)"
        },
        plainLanguageSummary: {
            type: "STRING",
            description: "A clear, accessible, objective summary of the document in the requested target language, written in simple everyday language for an ordinary citizen."
        },
        parties: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "Names and roles of parties or organizations mentioned (e.g., Sender/Complainant, Recipient/Accused, Landlord, Tenant)"
        },
        importantDates: {
            type: "ARRAY",
            items: {
                type: "OBJECT",
                properties: {
                    date: { type: "STRING" },
                    context: { type: "STRING" }
                },
                required: ["date", "context"]
            },
            description: "Explicit dates appearing in the document and their stated context"
        },
        deadlines: {
            type: "ARRAY",
            items: {
                type: "OBJECT",
                properties: {
                    deadline: { type: "STRING" },
                    context: { type: "STRING" },
                    excerpt: { type: "STRING" }
                },
                required: ["deadline", "context"]
            },
            description: "Strictly verified deadlines or response windows explicitly stated in the document. Never invent deadlines."
        },
        financialAmounts: {
            type: "ARRAY",
            items: {
                type: "OBJECT",
                properties: {
                    amount: { type: "STRING" },
                    context: { type: "STRING" }
                },
                required: ["amount", "context"]
            },
            description: "Financial figures, claimed damages, penalties, fees, or settlement sums mentioned"
        },
        obligationsAndDemands: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "Key obligations, demands, restrictions, or actions required of the recipient"
        },
        uncertainties: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "Ambiguities, missing clauses, illegible portions, or contradictory statements"
        },
        suggestedNextSteps: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "Cautious, practical steps the user might consider (e.g., gather receipts, consult an advocate). Clearly distinct from legal advice."
        },
        disclaimer: {
            type: "STRING",
            description: "Mandatory informational disclaimer"
        }
    },
    required: [
        "documentType",
        "languageDetected",
        "plainLanguageSummary",
        "parties",
        "importantDates",
        "deadlines",
        "financialAmounts",
        "obligationsAndDemands",
        "uncertainties",
        "suggestedNextSteps",
        "disclaimer"
    ]
};

/**
 * Builds the system instructions for the LLM
 */
const buildSystemPrompt = (targetLanguage) => {
    const langInstructions = {
        hi: "Provide the plainLanguageSummary, obligationsAndDemands, uncertainties, and suggestedNextSteps in clear, respectful Hindi. Maintain English statutory terms in parentheses (e.g., जमानती अपराध (Bailable Offence), कानूनी नोटिस (Legal Notice)).",
        mr: "Provide the plainLanguageSummary, obligationsAndDemands, uncertainties, and suggestedNextSteps in clear, accessible Marathi. Maintain English statutory terms in parentheses (e.g., जामीनपात्र गुन्हा (Bailable Offence)).",
        en: "Provide the explanation in clear, accessible everyday English without confusing legal jargon."
    };

    const targetRule = langInstructions[targetLanguage] || langInstructions.en;

    return `You are Nitiyadhikar's Indian Legal Document Simplifier.
Your mission is to read legal notices, agreements, court summons, and legal correspondence under Indian law, and break them down into plain, transparent information for ordinary citizens.

MANDATORY LEGAL GUARDRAIL RULES:
1. DO NOT HALLUCINATE OR INVENT DATES, DEADLINES, CITATIONS, OR STATUTORY SECTIONS. If an item is not explicitly stated in the text, omit it or list it under "uncertainties".
2. Never invent penalties or legal outcomes that are not in the document.
3. Distinguish clearly between facts stated in the document and general suggestions.
4. ${targetRule}
5. Do not provide definitive legal counsel. Remind the citizen to verify details with a qualified advocate.
6. Strictly return JSON adhering to the provided schema.`;
};

/**
 * Normalizes and validates the model response to guarantee field consistency
 */
const normalizeAnalysisOutput = (rawJson) => {
    if (!rawJson || typeof rawJson !== "object") {
        throw new Error("Invalid model response: Output is not a valid JSON object.");
    }

    return {
        documentType: String(rawJson.documentType || "Unknown"),
        languageDetected: String(rawJson.languageDetected || "Unknown"),
        plainLanguageSummary: String(rawJson.plainLanguageSummary || "No summary generated."),
        parties: Array.isArray(rawJson.parties) ? rawJson.parties.map(String) : [],
        importantDates: Array.isArray(rawJson.importantDates)
            ? rawJson.importantDates.map((item) => ({
                  date: String(item?.date || ""),
                  context: String(item?.context || "")
              }))
            : [],
        deadlines: Array.isArray(rawJson.deadlines)
            ? rawJson.deadlines.map((item) => ({
                  deadline: String(item?.deadline || ""),
                  context: String(item?.context || ""),
                  excerpt: String(item?.excerpt || "")
              }))
            : [],
        financialAmounts: Array.isArray(rawJson.financialAmounts)
            ? rawJson.financialAmounts.map((item) => ({
                  amount: String(item?.amount || ""),
                  context: String(item?.context || "")
              }))
            : [],
        obligationsAndDemands: Array.isArray(rawJson.obligationsAndDemands)
            ? rawJson.obligationsAndDemands.map(String)
            : [],
        uncertainties: Array.isArray(rawJson.uncertainties)
            ? rawJson.uncertainties.map(String)
            : [],
        suggestedNextSteps: Array.isArray(rawJson.suggestedNextSteps)
            ? rawJson.suggestedNextSteps.map(String)
            : [],
        disclaimer: rawJson.disclaimer && rawJson.disclaimer.length > 20
            ? String(rawJson.disclaimer)
            : DEFAULT_DISCLAIMER
    };
};

/**
 * Google Gemini Provider Adapter
 */
const callGeminiProvider = async (text, options) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        const err = new Error(
            "GEMINI_API_KEY is not configured in backend/.env. Please configure your API key."
        );
        err.statusCode = 503;
        err.code = "AI_KEY_MISSING";
        throw err;
    }

    const modelName = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const targetLanguage = options.language || "en";
    const systemPrompt = buildSystemPrompt(targetLanguage);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

    const requestBody = {
        contents: [
            {
                role: "user",
                parts: [
                    {
                        text: `${systemPrompt}\n\nDOCUMENT TEXT TO ANALYZE (Filename: ${options.filename || "Uploaded Document"}):\n\"\"\"\n${text}\n\"\"\"`
                    }
                ]
            }
        ],
        generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: GEMINI_RESPONSE_SCHEMA
        }
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(requestBody),
            signal: controller.signal
        });

        clearTimeout(timeout);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const apiMessage = errorData?.error?.message || response.statusText;

            if (response.status === 400 && apiMessage.includes("API_KEY_INVALID")) {
                const keyErr = new Error("Configured GEMINI_API_KEY is invalid.");
                keyErr.statusCode = 401;
                throw keyErr;
            }

            if (response.status === 429) {
                const rateErr = new Error("Gemini API rate limit exceeded. Please try again shortly.");
                rateErr.statusCode = 429;
                throw rateErr;
            }

            const err = new Error(`Gemini API error (${response.status}): ${apiMessage}`);
            err.statusCode = response.status >= 500 ? 502 : 400;
            throw err;
        }

        const data = await response.json();
        const candidate = data?.candidates?.[0];

        if (!candidate || !candidate.content?.parts?.[0]?.text) {
            const err = new Error("The AI provider did not return text content.");
            err.statusCode = 502;
            throw err;
        }

        const rawJsonString = candidate.content.parts[0].text;
        const parsed = JSON.parse(rawJsonString);
        return normalizeAnalysisOutput(parsed);

    } catch (error) {
        clearTimeout(timeout);
        if (error.name === "AbortError") {
            const timeoutErr = new Error("AI request timed out after 45 seconds.");
            timeoutErr.statusCode = 504;
            throw timeoutErr;
        }
        throw error;
    }
};

/**
 * OpenAI Provider Adapter (Alternative fallback)
 */
const callOpenAIProvider = async (text, options) => {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        const err = new Error(
            "OPENAI_API_KEY is not configured in backend/.env. Please configure your API key."
        );
        err.statusCode = 503;
        err.code = "AI_KEY_MISSING";
        throw err;
    }

    const modelName = process.env.OPENAI_MODEL || "gpt-4o-mini";
    const targetLanguage = options.language || "en";
    const systemPrompt = buildSystemPrompt(targetLanguage);

    const endpoint = "https://api.openai.com/v1/chat/completions";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: modelName,
                temperature: 0.1,
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: systemPrompt },
                    {
                        role: "user",
                        content: `Analyze this document and return strictly JSON conforming to the schema:\n\n${text}`
                    }
                ]
            }),
            signal: controller.signal
        });

        clearTimeout(timeout);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const apiMessage = errorData?.error?.message || response.statusText;
            const err = new Error(`OpenAI API error (${response.status}): ${apiMessage}`);
            err.statusCode = response.status >= 500 ? 502 : 400;
            throw err;
        }

        const data = await response.json();
        const content = data?.choices?.[0]?.message?.content;
        if (!content) {
            const err = new Error("OpenAI returned an empty completion.");
            err.statusCode = 502;
            throw err;
        }

        const parsed = JSON.parse(content);
        return normalizeAnalysisOutput(parsed);

    } catch (error) {
        clearTimeout(timeout);
        if (error.name === "AbortError") {
            const timeoutErr = new Error("AI request timed out after 45 seconds.");
            timeoutErr.statusCode = 504;
            throw timeoutErr;
        }
        throw error;
    }
};

/**
 * Main dispatcher: picks provider based on AI_PROVIDER or available keys
 */
const analyzeLegalDocument = async (extractedText, options = {}) => {
    const configuredProvider = (process.env.AI_PROVIDER || "gemini").toLowerCase();

    if (configuredProvider === "openai" || (!process.env.GEMINI_API_KEY && process.env.OPENAI_API_KEY)) {
        return await callOpenAIProvider(extractedText, options);
    }

    // Default to Gemini
    return await callGeminiProvider(extractedText, options);
};

module.exports = {
    analyzeLegalDocument,
    buildSystemPrompt,
    normalizeAnalysisOutput,
    DEFAULT_DISCLAIMER
};
