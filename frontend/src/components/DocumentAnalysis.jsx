import { useState } from "react";
import { Link } from "react-router-dom";
import { simplifyPdf } from "../services/documentApi";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

function DocumentAnalysis() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [analysisStatus, setAnalysisStatus] = useState("idle"); // idle | loading | success | error
  const [analysisResult, setAnalysisResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  const token = localStorage.getItem("token");

  const formatFileSize = (bytes) => {
    if (!bytes) return "0 KB";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const handleFileChange = (e) => {
    setErrorMessage("");
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];

      // Validate file extension
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        setErrorMessage("Unsupported file type. Please select a valid PDF (.pdf) document.");
        return;
      }

      // Validate file size limit
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setErrorMessage(`File is too large (${formatFileSize(file.size)}). The maximum allowed size is 10 MB.`);
        return;
      }

      setSelectedFile(file);
      setAnalysisStatus("file_selected");
      setAnalysisResult(null);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setAnalysisStatus("idle");
    setAnalysisResult(null);
    setErrorMessage("");
  };

  const handleAnalyzeClick = async () => {
    if (!selectedFile) return;

    if (!token) {
      setErrorMessage("Please sign in or create an account to analyze legal documents.");
      return;
    }

    setAnalysisStatus("loading");
    setErrorMessage("");

    try {
      const response = await simplifyPdf(selectedFile, selectedLanguage);
      if (response && response.success && response.analysis) {
        setAnalysisResult(response.analysis);
        setAnalysisStatus("success");
      } else {
        throw new Error(response.message || "Failed to analyze document.");
      }
    } catch (err) {
      setAnalysisStatus("error");
      if (
        err.status === 401 ||
        err.message?.toLowerCase().includes("token") ||
        err.message?.toLowerCase().includes("access denied")
      ) {
        localStorage.removeItem("token");
        setErrorMessage("Your session has expired. Please sign in again to analyze documents.");
      } else {
        setErrorMessage(
          err.message || "An error occurred while simplifying the document. Please try again."
        );
      }
    }
  };

  const getLanguageLabel = (code) => {
    switch (code) {
      case "hi":
        return "हिंदी (Hindi)";
      case "mr":
        return "मराठी (Marathi)";
      default:
        return "English";
    }
  };

  return (
    <section id="document-analysis" className="section">
      <div className="container">
        <div className="section-header">
          <span className="section-tag">Document Simplifier</span>
          <h2 className="section-title">Understand Your Legal Documents</h2>
          <p className="section-description">
            Upload text-based legal notices, agreements, court summons, or orders to extract critical deadlines, obligations, and plain-language explanations.
          </p>
        </div>

        <div className="doc-analysis-box">
          {/* Authentication Prompt if not logged in */}
          {!token && (
            <div className="auth-alert auth-alert-error" style={{ marginBottom: "1.5rem", textAlign: "center" }}>
              🔒 <strong>Sign in required:</strong> You must be signed in to analyze documents.{" "}
              <Link to="/login" style={{ textDecoration: "underline", fontWeight: 700 }}>
                Sign In
              </Link>{" "}
              or{" "}
              <Link to="/signup" style={{ textDecoration: "underline", fontWeight: 700 }}>
                Create an Account
              </Link>.
            </div>
          )}

          {/* Validation / API Error Banner */}
          {errorMessage && (
            <div
              className="auth-alert auth-alert-error"
              style={{
                marginBottom: "1.5rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "0.75rem"
              }}
            >
              <span>⚠️ {errorMessage}</span>
              {errorMessage.toLowerCase().includes("sign in") && (
                <Link
                  to="/login"
                  className="btn btn-primary btn-sm"
                  style={{ padding: "0.35rem 0.85rem", fontSize: "0.85rem", textDecoration: "none" }}
                >
                  Sign In
                </Link>
              )}
            </div>
          )}

          {/* 1. IDLE STATE: Upload Box */}
          {!selectedFile && (
            <label className="upload-area">
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                style={{ display: "none" }}
              />
              <div className="upload-icon">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
              </div>
              <h3 className="upload-title">Choose or Drag & Drop your PDF</h3>
              <p className="upload-subtitle">
                Select a text-based legal notice, contract, or petition (Max 10 MB)
              </p>
              <span className="tag-item">Supports Digital PDF Documents</span>
            </label>
          )}

          {/* 2. FILE SELECTED OR PROCESSING STATE */}
          {selectedFile && analysisStatus !== "success" && (
            <div>
              <div className="file-selected-box">
                <div className="file-info">
                  <div className="file-icon">PDF</div>
                  <div>
                    <div className="file-name">{selectedFile.name}</div>
                    <div className="file-size">{formatFileSize(selectedFile.size)}</div>
                  </div>
                </div>
                {analysisStatus !== "loading" && (
                  <button
                    className="btn-remove"
                    onClick={handleRemoveFile}
                    type="button"
                  >
                    Remove File
                  </button>
                )}
              </div>

              {/* Language Selector */}
              {analysisStatus !== "loading" && (
                <div className="doc-lang-selector">
                  <span className="doc-lang-label">Explanation Language:</span>
                  <button
                    type="button"
                    className={`doc-lang-btn ${selectedLanguage === "en" ? "active" : ""}`}
                    onClick={() => setSelectedLanguage("en")}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    className={`doc-lang-btn ${selectedLanguage === "hi" ? "active" : ""}`}
                    onClick={() => setSelectedLanguage("hi")}
                  >
                    हिंदी (Hindi)
                  </button>
                  <button
                    type="button"
                    className={`doc-lang-btn ${selectedLanguage === "mr" ? "active" : ""}`}
                    onClick={() => setSelectedLanguage("mr")}
                  >
                    मराठी (Marathi)
                  </button>
                </div>
              )}

              {/* Action Button */}
              {analysisStatus !== "loading" && (
                <div style={{ textAlign: "center", marginTop: "1.25rem" }}>
                  <button
                    className="btn btn-primary"
                    onClick={handleAnalyzeClick}
                    disabled={!token}
                    style={{ minWidth: "220px" }}
                  >
                    Simplify Document
                  </button>
                  {!token && (
                    <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>
                      Please log in to submit this document.
                    </p>
                  )}
                </div>
              )}

              {/* Loading State */}
              {analysisStatus === "loading" && (
                <div className="doc-loading-box">
                  <div className="doc-spinner" />
                  <h4 className="doc-loading-title">Analyzing Legal Document...</h4>
                  <p className="doc-loading-subtitle">
                    Extracting text, verifying clauses, identifying deadlines, and preparing explanation in {getLanguageLabel(selectedLanguage)}.
                  </p>
                  <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.75rem" }}>
                    Please wait, this typically takes 5–15 seconds.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 3. SUCCESS / STRUCTURED RESULT VIEW */}
          {analysisStatus === "success" && analysisResult && (
            <div className="doc-result-container">
              {/* Result Header Bar */}
              <div className="doc-result-header">
                <div>
                  <h3 style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--black)", marginBottom: "0.35rem" }}>
                    Document Simplification Summary
                  </h3>
                  <div className="doc-meta-badges">
                    <span className="doc-meta-badge">
                      📄 {analysisResult.documentType || "Legal Document"}
                    </span>
                    <span className="doc-meta-badge">
                      🌐 Detected: {analysisResult.languageDetected || "English"}
                    </span>
                    <span className="doc-meta-badge">
                      💬 Output: {getLanguageLabel(selectedLanguage)}
                    </span>
                  </div>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={handleRemoveFile}
                  type="button"
                >
                  Analyze Another Document
                </button>
              </div>

              {/* Plain Language Summary */}
              <div className="doc-card">
                <h4 className="doc-card-title">
                  <span>💡</span> Plain-Language Explanation
                </h4>
                <div className="doc-card-content" style={{ whiteSpace: "pre-wrap" }}>
                  {analysisResult.plainLanguageSummary}
                </div>
              </div>

              {/* Critical Deadlines (High Priority) */}
              {analysisResult.deadlines && analysisResult.deadlines.length > 0 && (
                <div className="doc-card" style={{ borderColor: "#FDBA74" }}>
                  <h4 className="doc-card-title" style={{ color: "#C2410C" }}>
                    <span>⏰</span> Critical Deadlines & Time Limits
                  </h4>
                  {analysisResult.deadlines.map((dl, idx) => (
                    <div key={idx} className="doc-deadline-card">
                      <div className="doc-deadline-header">
                        <span className="doc-deadline-title">{dl.deadline}</span>
                        <span className="doc-deadline-pill">Action Required</span>
                      </div>
                      <div className="doc-deadline-context">{dl.context}</div>
                      {dl.excerpt && (
                        <div className="doc-deadline-excerpt">
                          Supporting text: "{dl.excerpt}"
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Two Column Grid: Parties & Financials */}
              <div className="doc-grid-two">
                {/* Parties */}
                <div className="doc-card">
                  <h4 className="doc-card-title">
                    <span>👥</span> Parties & Entities
                  </h4>
                  {analysisResult.parties && analysisResult.parties.length > 0 ? (
                    <ul className="doc-list">
                      {analysisResult.parties.map((party, idx) => (
                        <li key={idx} className="doc-list-item">
                          <span className="doc-bullet">•</span>
                          <span>{party}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={{ fontSize: "0.9rem", color: "var(--text-muted)" }}>
                      No explicit parties identified in the text.
                    </p>
                  )}
                </div>

                {/* Financial Amounts */}
                <div className="doc-card">
                  <h4 className="doc-card-title">
                    <span>💰</span> Financial Amounts & Claims
                  </h4>
                  {analysisResult.financialAmounts && analysisResult.financialAmounts.length > 0 ? (
                    <ul className="doc-list">
                      {analysisResult.financialAmounts.map((fin, idx) => (
                        <li key={idx} className="doc-list-item">
                          <span className="doc-bullet">₹</span>
                          <span>
                            <strong>{fin.amount}</strong> — {fin.context}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={{ fontSize: "0.9rem", color: "var(--text-muted)" }}>
                      No monetary claims or figures specified in the document.
                    </p>
                  )}
                </div>
              </div>

              {/* Important Dates */}
              {analysisResult.importantDates && analysisResult.importantDates.length > 0 && (
                <div className="doc-card">
                  <h4 className="doc-card-title">
                    <span>📅</span> Other Important Dates Mentioned
                  </h4>
                  <ul className="doc-list">
                    {analysisResult.importantDates.map((dt, idx) => (
                      <li key={idx} className="doc-list-item">
                        <span className="doc-bullet">•</span>
                        <span>
                          <strong>{dt.date}</strong>: {dt.context}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Obligations and Demands */}
              {analysisResult.obligationsAndDemands && analysisResult.obligationsAndDemands.length > 0 && (
                <div className="doc-card">
                  <h4 className="doc-card-title">
                    <span>📋</span> Stated Obligations & Demands
                  </h4>
                  <ul className="doc-list">
                    {analysisResult.obligationsAndDemands.map((ob, idx) => (
                      <li key={idx} className="doc-list-item">
                        <span className="doc-bullet">✓</span>
                        <span>{ob}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Uncertainties & Ambiguities */}
              {analysisResult.uncertainties && analysisResult.uncertainties.length > 0 && (
                <div className="doc-card">
                  <h4 className="doc-card-title" style={{ color: "#854D0E" }}>
                    <span>⚠️</span> Missing or Ambiguous Information
                  </h4>
                  <div className="doc-uncertainty-box">
                    <ul className="doc-list">
                      {analysisResult.uncertainties.map((unc, idx) => (
                        <li key={idx} className="doc-list-item">
                          <span style={{ color: "#B45309" }}>•</span>
                          <span>{unc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Suggested Practical Next Steps */}
              {analysisResult.suggestedNextSteps && analysisResult.suggestedNextSteps.length > 0 && (
                <div className="doc-card">
                  <h4 className="doc-card-title">
                    <span>🧭</span> Suggested Next Steps to Consider
                  </h4>
                  <ul className="doc-list">
                    {analysisResult.suggestedNextSteps.map((step, idx) => (
                      <li key={idx} className="doc-list-item">
                        <span className="doc-bullet">→</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Mandatory Legal Disclaimer */}
              <div className="doc-disclaimer-card">
                <strong>Legal Notice:</strong>{" "}
                {analysisResult.disclaimer ||
                  "This explanation is generated by AI for informational purposes only. It is not formal legal advice. Please consult an advocate before making legal decisions."}
              </div>

              {/* Reset Action */}
              <div style={{ textAlign: "center", marginTop: "1rem" }}>
                <button
                  className="btn btn-secondary"
                  onClick={handleRemoveFile}
                  type="button"
                >
                  Clear & Analyze Another Document
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default DocumentAnalysis;
