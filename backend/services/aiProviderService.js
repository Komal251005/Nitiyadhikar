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

// ============================================================================
// LEGAL QUERY & GUIDANCE ENGINE (Ask Query / Tell us what happened)
// ============================================================================

const DEFAULT_QUERY_DISCLAIMER =
    "Nitiyadhikar provides AI-powered legal guidance for informational and educational purposes only under Indian law. It does not constitute formal legal counsel, establish an attorney-client privilege, or replace personalized advice from a qualified advocate.";

// JSON Schema definition for Legal Query Structured Outputs
const LEGAL_QUERY_SCHEMA = {
    type: "OBJECT",
    properties: {
        answer: {
            type: "STRING",
            description: "A clear, empathetic, and objective explanation of the situation and applicable legal rights in simple everyday language."
        },
        jurisdiction: {
            type: "STRING",
            description: "Applicable jurisdiction in India (e.g., 'India (Central/Union Laws)', or specific state like 'Maharashtra' or 'Delhi' if local state rules apply)."
        },
        legalCategory: {
            type: "STRING",
            description: "Identified legal domain (e.g., 'Consumer Rights', 'Cybercrime & Digital Fraud', 'Employment & Workplace', 'Property & Tenancy', 'Women & Family Rights', 'Education', 'Constitutional Law')."
        },
        legalPosition: {
            type: "STRING",
            description: "Summary of relevant Indian statutes, codes, rules, and statutory sections governing this scenario."
        },
        sources: {
            type: "ARRAY",
            items: {
                type: "OBJECT",
                properties: {
                    title: { type: "STRING", description: "Name of the Act, Code, or Regulation (e.g., 'Consumer Protection Act, 2019')" },
                    issuingAuthority: { type: "STRING", description: "Enacting body or authority (e.g., 'Parliament of India', 'Ministry of Consumer Affairs', 'Supreme Court of India')" },
                    provision: { type: "STRING", description: "Relevant section, article, or rule (e.g., 'Section 2(7), Section 35')" },
                    url: { type: "STRING", description: "Authentic official portal URL or India Code link (e.g., 'https://www.indiacode.nic.in/')" },
                    verificationStatus: { type: "STRING", description: "'verified_statutory_reference' or 'general_reference'" }
                },
                required: ["title", "issuingAuthority", "provision", "verificationStatus"]
            },
            description: "Authoritative Indian legal provisions and official portals. Never fabricate URLs or nonexistent court citations."
        },
        options: {
            type: "ARRAY",
            items: {
                type: "OBJECT",
                properties: {
                    title: { type: "STRING", description: "Short title of the course of action (e.g., 'Lodge Grievance on National Consumer Helpline')" },
                    description: { type: "STRING", description: "What this course of action entails in practice" },
                    potentialBenefits: { type: "STRING", description: "Anticipated benefits or positive outcomes" },
                    risksAndLimitations: { type: "STRING", description: "Risks, timelines, prerequisite fees, or procedural limitations" }
                },
                required: ["title", "description", "potentialBenefits", "risksAndLimitations"]
            },
            description: "Neutral, practical courses of action the user could consider."
        },
        nextSteps: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "Practical immediate steps the citizen should take (e.g., 'Preserve email correspondence and payment receipts', 'Call National Consumer Helpline 1915', 'Send formal legal notice through an advocate')."
        },
        missingInformation: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "Critical facts not provided that could alter the legal assessment."
        },
        clarifyingQuestions: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "1 to 3 targeted follow-up questions the user can answer for more tailored assistance."
        },
        disclaimer: {
            type: "STRING",
            description: "Mandatory legal disclaimer"
        }
    },
    required: [
        "answer",
        "jurisdiction",
        "legalCategory",
        "legalPosition",
        "sources",
        "options",
        "nextSteps",
        "missingInformation",
        "clarifyingQuestions",
        "disclaimer"
    ]
};

/**
 * Builds system prompt for Legal Query Guidance
 */
const buildLegalQuerySystemPrompt = (targetLanguage, category, jurisdiction) => {
    const langInstructions = {
        hi: "Provide the answer, legalPosition, options, nextSteps, missingInformation, and clarifyingQuestions in clear, respectful, natural Hindi. Maintain English statutory terms in parentheses (e.g., उपभोक्ता संरक्षण अधिनियम (Consumer Protection Act), कानूनी नोटिस (Legal Notice)).",
        mr: "Provide the answer, legalPosition, options, nextSteps, missingInformation, and clarifyingQuestions in clear, accessible, natural Marathi. Maintain English statutory terms in parentheses (e.g., ग्राहक संरक्षण कायदा (Consumer Protection Act)).",
        en: "Provide the explanation in clear, accessible everyday English without confusing legal jargon."
    };

    const targetRule = langInstructions[targetLanguage] || langInstructions.en;
    const categoryRule = category ? `The user has categorized this query under: "${category}".` : "";
    const jurisdictionRule = jurisdiction ? `User specified jurisdiction: "${jurisdiction}".` : "Default jurisdiction: Republic of India.";

    return `You are Nitiyadhikar's Indian Legal Guidance & Rights Assistant.
Your mission is to help Indian citizens understand their legal rights, applicable laws, procedures, and practical options when facing legal situations or questions.

${categoryRule}
${jurisdictionRule}

MANDATORY LEGAL & ETHICAL GUARDRAIL RULES:
1. INFORMATIONAL GUIDANCE ONLY: You are an informational legal assistant, not a personal attorney. Do not say "I advise you to sue" or make definitive legal promises. Emphasize that final steps should be taken in consultation with a qualified advocate or relevant legal authority.
2. NO HALLUCINATION OF STATUTES OR CASE PRECEDENTS: Strictly reference genuine Indian laws (e.g., Consumer Protection Act 2019, Information Technology Act 2000, Bharatiya Nyaya Sanhita 2023 / IPC, Protection of Women from Domestic Violence Act 2005, Industrial Disputes Act, Transfer of Property Act, etc.). NEVER invent nonexistent case citations, high court benches, or fake section numbers.
3. SOURCES & CITATIONS: Cite authentic government portals and repositories where appropriate (e.g., India Code https://www.indiacode.nic.in/, Supreme Court of India https://www.sci.gov.in/, National Consumer Helpline https://consumerhelpline.gov.in/, National Cyber Crime Reporting Portal https://cybercrime.gov.in/). Mark them as verified or general reference.
4. JURISDICTION: Primary jurisdiction is India. If state-specific regulations or local tenancy/police procedures apply (e.g., Maharashtra Rent Control Act, Delhi Rent Control Act), note the state distinction.
5. BALANCED OPTIONS: Present practical courses of action neutrally. Detail potential benefits alongside risks, deadlines, fees, and limitations.
6. URGENT MATTERS: For emergencies involving imminent arrest, physical violence, domestic abuse, or strict statutory limitation deadlines, highlight immediate emergency actions first (e.g., National Women Helpline 1091/181, Cybercrime 1930, Police 112).
7. ${targetRule}
8. Return output strictly conforming to the provided JSON schema.`;
};

/**
 * Normalizes legal query model response
 */
const normalizeLegalQueryOutput = (rawJson) => {
    if (!rawJson || typeof rawJson !== "object") {
        throw new Error("Invalid model response: Output is not a valid JSON object.");
    }

    return {
        answer: String(rawJson.answer || "No response generated."),
        jurisdiction: String(rawJson.jurisdiction || "India (Central Laws)"),
        legalCategory: String(rawJson.legalCategory || "General Legal Guidance"),
        legalPosition: String(rawJson.legalPosition || "Statutory position subject to factual verification."),
        sources: Array.isArray(rawJson.sources)
            ? rawJson.sources.map((s) => ({
                  title: String(s?.title || ""),
                  issuingAuthority: String(s?.issuingAuthority || ""),
                  provision: String(s?.provision || ""),
                  url: String(s?.url || ""),
                  verificationStatus: String(s?.verificationStatus || "general_reference")
              }))
            : [],
        options: Array.isArray(rawJson.options)
            ? rawJson.options.map((o) => ({
                  title: String(o?.title || "Option"),
                  description: String(o?.description || ""),
                  potentialBenefits: String(o?.potentialBenefits || ""),
                  risksAndLimitations: String(o?.risksAndLimitations || "")
              }))
            : [],
        nextSteps: Array.isArray(rawJson.nextSteps)
            ? rawJson.nextSteps.map(String)
            : [],
        missingInformation: Array.isArray(rawJson.missingInformation)
            ? rawJson.missingInformation.map(String)
            : [],
        clarifyingQuestions: Array.isArray(rawJson.clarifyingQuestions)
            ? rawJson.clarifyingQuestions.map(String)
            : [],
        disclaimer: rawJson.disclaimer && rawJson.disclaimer.length > 20
            ? String(rawJson.disclaimer)
            : DEFAULT_QUERY_DISCLAIMER
    };
};

/**
 * Google Gemini Provider for Legal Query
 */
const callGeminiLegalQuery = async (queryText, options = {}) => {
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
    const systemPrompt = buildLegalQuerySystemPrompt(targetLanguage, options.category, options.jurisdiction);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

    const requestBody = {
        contents: [
            {
                role: "user",
                parts: [
                    {
                        text: `${systemPrompt}\n\nUSER LEGAL SITUATION / QUESTION:\n\"\"\"\n${queryText}\n\"\"\"`
                    }
                ]
            }
        ],
        generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: LEGAL_QUERY_SCHEMA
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
            const err = new Error("The AI provider did not return guidance content.");
            err.statusCode = 502;
            throw err;
        }

        const rawJsonString = candidate.content.parts[0].text;
        const parsed = JSON.parse(rawJsonString);
        return normalizeLegalQueryOutput(parsed);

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
 * OpenAI Provider for Legal Query (Fallback)
 */
const callOpenAILegalQuery = async (queryText, options = {}) => {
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
    const systemPrompt = buildLegalQuerySystemPrompt(targetLanguage, options.category, options.jurisdiction);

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
                temperature: 0.2,
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: systemPrompt },
                    {
                        role: "user",
                        content: `Analyze this legal situation under Indian law and return strictly JSON conforming to the schema:\n\n${queryText}`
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
        return normalizeLegalQueryOutput(parsed);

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
 * Main Legal Query Dispatcher: routes to Gemini or OpenAI
 */
const askLegalQuery = async (queryText, options = {}) => {
    const configuredProvider = (process.env.AI_PROVIDER || "gemini").toLowerCase();

    if (configuredProvider === "openai" || (!process.env.GEMINI_API_KEY && process.env.OPENAI_API_KEY)) {
        return await callOpenAILegalQuery(queryText, options);
    }

    // Default to Gemini
    return await callGeminiLegalQuery(queryText, options);
};

module.exports = {
    // Document Analysis exports
    analyzeLegalDocument,
    buildSystemPrompt,
    normalizeAnalysisOutput,
    DEFAULT_DISCLAIMER,
    // Legal Query & Guidance exports
    askLegalQuery,
    buildLegalQuerySystemPrompt,
    normalizeLegalQueryOutput,
    DEFAULT_QUERY_DISCLAIMER
};
