import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { askLegalQuery } from "../services/queryApi";

const CATEGORIES = [
  {
    id: "consumer",
    name: "Consumer Rights",
    desc: "Defective goods, refund issues, unfair trade practices",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </svg>
    )
  },
  {
    id: "women-family",
    name: "Women & Family",
    desc: "Domestic matters, harassment, maintenance, custody rights",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    )
  },
  {
    id: "employment",
    name: "Employment",
    desc: "Salary disputes, wrongful termination, workplace safety",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </svg>
    )
  },
  {
    id: "property",
    name: "Property",
    desc: "Land disputes, tenancy agreements, inheritance matters",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    )
  },
  {
    id: "cybercrime",
    name: "Cybercrime",
    desc: "Online fraud, identity theft, financial scam guidance",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    )
  },
  {
    id: "education",
    name: "Education",
    desc: "Student rights, fee transparency, admission policies",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    )
  },
  {
    id: "other",
    name: "Other",
    desc: "General legal queries and procedural assistance",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </svg>
    )
  }
];

const LOADING_STEPS = [
  "Analyzing your situation under Indian statutory law...",
  "Identifying applicable Acts, rules, and procedures...",
  "Formulating practical options, risks, and next steps..."
];

function LegalGuidance() {
  const [selectedCategory, setSelectedCategory] = useState("consumer");
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [userQuery, setUserQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStepIndex, setLoadingStepIndex] = useState(0);
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: "system",
      text: "Welcome to Nitiyadhikar Legal Guidance. Select a category above, choose your preferred language, and describe what happened below. Our AI-powered legal assistant will explain your rights under Indian law in simple terms."
    }
  ]);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const token = localStorage.getItem("token");

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Loading step cycling animation
  useEffect(() => {
    let interval;
    if (isLoading) {
      interval = setInterval(() => {
        setLoadingStepIndex((prev) => (prev + 1) % LOADING_STEPS.length);
      }, 2200);
    } else {
      setLoadingStepIndex(0);
    }
    return () => clearInterval(interval);
  }, [isLoading]);

  const handleCategorySelect = (categoryId) => {
    setSelectedCategory(categoryId);
    const categoryObj = CATEGORIES.find((c) => c.id === categoryId);
    if (categoryObj) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          sender: "system",
          text: `You selected "${categoryObj.name}". Please describe your situation below in plain language, and we will analyze your legal options.`
        }
      ]);
    }
  };

  const handleLanguageChange = (lang) => {
    setSelectedLanguage(lang);
    const langNames = { en: "English", hi: "हिंदी (Hindi)", mr: "मराठी (Marathi)" };
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        sender: "system",
        text: `Language set to ${langNames[lang] || lang}. Your next responses will be presented in this language.`
      }
    ]);
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: Date.now(),
        sender: "system",
        text: "Chat cleared. Select a category above or describe what happened below to get legal guidance."
      }
    ]);
    setUserQuery("");
  };

  const handleChipClick = (questionText) => {
    setUserQuery(questionText);
    textareaRef.current?.focus();
  };

  const submitQuery = async (queryToSubmit) => {
    const trimmed = queryToSubmit.trim();
    if (!trimmed) return;

    // Check authentication
    if (!token) {
      setMessages((prev) => [
        ...prev,
        { id: Date.now(), sender: "user", text: trimmed },
        {
          id: Date.now() + 1,
          sender: "system",
          isAuthRequired: true
        }
      ]);
      setUserQuery("");
      return;
    }

    // Add user query message
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), sender: "user", text: trimmed }
    ]);

    setUserQuery("");
    setIsLoading(true);

    try {
      const data = await askLegalQuery(trimmed, {
        category: selectedCategory,
        language: selectedLanguage,
        jurisdiction: "India"
      });

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "system",
          isGuidance: true,
          guidance: data.guidance
        }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "system",
          isError: true,
          errorText: err.message || "Failed to process legal query.",
          retryText: trimmed
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGetGuidance = (e) => {
    e.preventDefault();
    submitQuery(userQuery);
  };

  return (
    <section id="legal-guidance" className="section section-warm">
      <div className="container">
        <div className="section-header">
          <span className="section-tag">Legal Guidance</span>
          <h2 className="section-title">What do you need help with?</h2>
          <p className="section-description">
            Choose a legal category below or describe your situation directly in our AI-powered legal guidance assistant.
          </p>
        </div>

        {/* Category Cards */}
        <div className="categories-grid">
          {CATEGORIES.map((cat) => (
            <div
              key={cat.id}
              className={`category-card ${selectedCategory === cat.id ? "selected" : ""}`}
              onClick={() => handleCategorySelect(cat.id)}
              role="button"
              tabIndex={0}
            >
              <div className="category-icon">{cat.icon}</div>
              <h3 className="category-name">{cat.name}</h3>
              <p className="category-desc">{cat.desc}</p>
            </div>
          ))}
        </div>

        {/* Chat Guidance Interface ("Tell us what happened") */}
        <div className="chat-container">
          <div className="chat-header">
            <div className="chat-header-left">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span style={{ fontWeight: 700, fontSize: "1.05rem", color: "var(--black)" }}>
                Tell us what happened
              </span>
            </div>

            <div className="chat-header-actions">
              {/* Multilingual Selector */}
              <div className="lang-toggle-group" title="Select Output Language">
                <button
                  type="button"
                  className={`lang-btn ${selectedLanguage === "en" ? "active" : ""}`}
                  onClick={() => handleLanguageChange("en")}
                >
                  English
                </button>
                <button
                  type="button"
                  className={`lang-btn ${selectedLanguage === "hi" ? "active" : ""}`}
                  onClick={() => handleLanguageChange("hi")}
                >
                  हिंदी
                </button>
                <button
                  type="button"
                  className={`lang-btn ${selectedLanguage === "mr" ? "active" : ""}`}
                  onClick={() => handleLanguageChange("mr")}
                >
                  मराठी
                </button>
              </div>

              <button
                type="button"
                onClick={handleClearChat}
                className="btn btn-secondary btn-sm"
                style={{ padding: "0.25rem 0.65rem", fontSize: "0.78rem" }}
                title="Reset conversation"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="chat-messages">
            {messages.map((msg) => {
              if (msg.sender === "user") {
                return (
                  <div key={msg.id} className="message-bubble message-user">
                    <div style={{ whiteSpace: "pre-wrap" }}>{msg.text}</div>
                  </div>
                );
              }

              // Auth Required Notification
              if (msg.isAuthRequired) {
                return (
                  <div key={msg.id} className="message-bubble message-system">
                    <div className="auth-callout-card">
                      <div className="auth-callout-title">
                        🔒 Sign in required for personalized legal guidance
                      </div>
                      <p style={{ fontSize: "0.88rem", color: "var(--text-dark)", margin: 0 }}>
                        To evaluate applicable statutes, rights, and remedies under Indian law, please log in with your Nitiyadhikar account.
                      </p>
                      <div className="auth-callout-actions">
                        <Link to="/login" className="btn btn-primary btn-sm">
                          Sign In
                        </Link>
                        <Link to="/signup" className="btn btn-secondary btn-sm">
                          Create Account
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              }

              // Error Callout
              if (msg.isError) {
                return (
                  <div key={msg.id} className="message-bubble message-system">
                    <div style={{ color: "#991B1B", marginBottom: "0.5rem", fontWeight: 600 }}>
                      ⚠️ Unable to retrieve guidance: {msg.errorText}
                    </div>
                    {msg.retryText && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => submitQuery(msg.retryText)}
                      >
                        🔄 Try Again
                      </button>
                    )}
                  </div>
                );
              }

              // Structured AI Guidance Card
              if (msg.isGuidance && msg.guidance) {
                const g = msg.guidance;
                return (
                  <div key={msg.id} className="message-bubble message-system">
                    <div className="guidance-card">
                      {/* Top Badges */}
                      <div className="guidance-top-bar">
                        <div className="guidance-badges-group">
                          <span className="guidance-category-badge">
                            ⚖️ {g.legalCategory || "Legal Guidance"}
                          </span>
                          <span className="guidance-jurisdiction-badge">
                            📍 {g.jurisdiction || "India"}
                          </span>
                        </div>
                        <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                          Verified
                        </span>
                      </div>

                      {/* Plain Language Explanation */}
                      <div className="guidance-answer-main">
                        {g.answer}
                      </div>

                      {/* Applicable Legal Position */}
                      {g.legalPosition && (
                        <div className="guidance-block">
                          <div className="guidance-block-title">
                            <span>📜</span> Applicable Indian Laws & Sections
                          </div>
                          <div className="guidance-legal-position-text">
                            {g.legalPosition}
                          </div>
                        </div>
                      )}

                      {/* Authoritative Sources & Portals */}
                      {g.sources && g.sources.length > 0 && (
                        <div className="guidance-block">
                          <div className="guidance-block-title">
                            <span>🏛️</span> Authoritative Statutory Sources & Official Portals
                          </div>
                          <div className="guidance-sources-list">
                            {g.sources.map((s, idx) => (
                              <div key={idx} className="guidance-source-item">
                                <div>
                                  <strong style={{ color: "var(--black)" }}>{s.title}</strong>
                                  {s.provision && (
                                    <span style={{ color: "#4B5563", marginLeft: "0.4rem" }}>
                                      ({s.provision})
                                    </span>
                                  )}
                                  {s.issuingAuthority && (
                                    <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                                      Issued by: {s.issuingAuthority}
                                    </div>
                                  )}
                                </div>
                                {s.url && (
                                  <a
                                    href={s.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="guidance-source-link"
                                  >
                                    Official Portal ↗
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Practical Courses of Action */}
                      {g.options && g.options.length > 0 && (
                        <div className="guidance-block">
                          <div className="guidance-block-title">
                            <span>🧭</span> Practical Courses of Action (Balanced Comparison)
                          </div>
                          <div className="guidance-options-list">
                            {g.options.map((opt, idx) => (
                              <div key={idx} className="guidance-option-card">
                                <div className="guidance-option-header">
                                  {idx + 1}. {opt.title}
                                </div>
                                <div className="guidance-option-desc">
                                  {opt.description}
                                </div>
                                <div className="guidance-option-meta">
                                  {opt.potentialBenefits && (
                                    <div className="guidance-tag-pill guidance-tag-benefit">
                                      <strong>✓ Benefits:</strong> {opt.potentialBenefits}
                                    </div>
                                  )}
                                  {opt.risksAndLimitations && (
                                    <div className="guidance-tag-pill guidance-tag-risk">
                                      <strong>⚠️ Risks & Limits:</strong> {opt.risksAndLimitations}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Immediate Next Steps */}
                      {g.nextSteps && g.nextSteps.length > 0 && (
                        <div className="guidance-block">
                          <div className="guidance-block-title">
                            <span>✅</span> Recommended Practical Steps
                          </div>
                          <ul className="guidance-steps-checklist">
                            {g.nextSteps.map((step, idx) => (
                              <li key={idx} className="guidance-step-item">
                                <span style={{ color: "var(--primary-mustard-dark)", fontWeight: 700 }}>•</span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Missing Information Alert */}
                      {g.missingInformation && g.missingInformation.length > 0 && (
                        <div className="guidance-missing-box">
                          <strong>ℹ️ Factors that could alter this assessment:</strong>
                          <ul style={{ margin: "0.35rem 0 0 1.25rem", padding: 0 }}>
                            {g.missingInformation.map((info, idx) => (
                              <li key={idx} style={{ marginBottom: "0.2rem" }}>{info}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Suggested Follow-up Questions (Interactive Chips) */}
                      {g.clarifyingQuestions && g.clarifyingQuestions.length > 0 && (
                        <div>
                          <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--text-medium)" }}>
                            💬 Tap to explore or clarify further:
                          </div>
                          <div className="guidance-questions-chips">
                            {g.clarifyingQuestions.map((q, idx) => (
                              <button
                                key={idx}
                                type="button"
                                className="guidance-question-chip"
                                onClick={() => handleChipClick(q)}
                              >
                                {q} ↵
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Legal Disclaimer */}
                      <div className="guidance-disclaimer-notice">
                        <strong>Disclaimer:</strong> {g.disclaimer}
                      </div>
                    </div>
                  </div>
                );
              }

              // Standard Text Message
              return (
                <div key={msg.id} className="message-bubble message-system">
                  <div style={{ whiteSpace: "pre-wrap" }}>{msg.text}</div>
                </div>
              );
            })}

            {/* Active Loading Animation */}
            {isLoading && (
              <div className="chat-loading-bubble">
                <div className="chat-spinner" />
                <span>{LOADING_STEPS[loadingStepIndex]}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="chat-input-area">
            <form onSubmit={handleGetGuidance} className="chat-form">
              <textarea
                ref={textareaRef}
                className="chat-textarea"
                placeholder={
                  selectedLanguage === "hi"
                    ? "अपनी कानूनी समस्या या घटना का सरल शब्दों में वर्णन करें..."
                    : selectedLanguage === "mr"
                      ? "आपली कायदेशीर समस्या किंवा काय घडले ते सोप्या भाषेत सांगा..."
                      : "Describe your situation in simple words (e.g., defective product refund refused, tenant deposit dispute)..."
                }
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submitQuery(userQuery);
                  }
                }}
                rows={3}
                disabled={isLoading}
              />
              <div className="chat-input-footer">
                <span className="chat-helper-text">
                  Press Enter to send.
                </span>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={isLoading || !userQuery.trim()}
                  style={{ opacity: isLoading || !userQuery.trim() ? 0.6 : 1 }}
                >
                  {isLoading ? "Analyzing..." : "Get Guidance"}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: "1.5rem" }}>
          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
            * Nitiyadhikar guidance is for informational and educational purposes only and does not substitute for a qualified advocate.
          </p>
        </div>
      </div>
    </section>
  );
}

export default LegalGuidance;

