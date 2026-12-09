import { Link, useLocation } from "react-router-dom";
import BrandLogo from "./BrandLogo";

function Footer() {
  const { pathname } = useLocation();

  const handleSectionClick = (sectionId) => {
    if (pathname === "/") {
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  const handleHomeClick = () => {
    if (pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          {/* Brand Info */}
          <div>
            <div style={{ marginBottom: "0.75rem" }}>
              <BrandLogo variant="footer" showIcon iconAlt="Nitiyadhikar Official Logo" />
            </div>
            <p className="footer-brand-text">
              Legal Help, Made Easier. An AI-based legal guidance platform designed to make legal rights, procedures, and documents simple and accessible for everyone.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="footer-column-title">Quick Links</h4>
            <ul className="footer-links">
              <li>
                <Link to="/" className="footer-link" onClick={handleHomeClick}>Home</Link>
              </li>
              <li>
                <Link
                  to="/#how-it-works"
                  className="footer-link"
                  onClick={() => handleSectionClick("how-it-works")}
                >
                  How It Works
                </Link>
              </li>
              <li>
                <Link
                  to="/#legal-guidance"
                  className="footer-link"
                  onClick={() => handleSectionClick("legal-guidance")}
                >
                  Legal Guidance
                </Link>
              </li>
              <li>
                <Link
                  to="/#document-analysis"
                  className="footer-link"
                  onClick={() => handleSectionClick("document-analysis")}
                >
                  Document Analysis
                </Link>
              </li>
              <li>
                <Link
                  to="/#about-nitiyadhikar"
                  className="footer-link"
                  onClick={() => handleSectionClick("about-nitiyadhikar")}
                >
                  About Nitiyadhikar
                </Link>
              </li>
            </ul>
          </div>

          {/* Important Disclaimer */}
          <div>
            <h4 className="footer-column-title">Legal Disclaimer</h4>
            <div className="footer-disclaimer-box">
              <p>
                <strong>Important Notice:</strong> Nitiyadhikar provides general legal information and guidance for educational purposes. It does not replace professional legal advice.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Bottom */}
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} Nitiyadhikar — College Innovation Project for SPPU Avishkar.</p>
          <p>Designed for Accessibility & Simplicity</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
