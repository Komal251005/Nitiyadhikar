import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import BrandLogo from "./BrandLogo";

const SECTION_LINKS = [
  { id: "how-it-works", label: "How It Works" },
  { id: "legal-guidance", label: "Legal Guidance" },
  { id: "document-analysis", label: "Document Analysis" },
  { id: "about-nitiyadhikar", label: "About" }
];

function Navbar() {
  const [openRouteKey, setOpenRouteKey] = useState(null);
  const [, setStorageTick] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const navRef = useRef(null);
  const toggleBtnRef = useRef(null);

  const routeKey = `${location.pathname}${location.hash}`;
  const mobileOpen = openRouteKey === routeKey;

  const isAuthenticated = Boolean(localStorage.getItem("token"));

  const isHomeActive = location.pathname === "/" && !location.hash;
  const isDashboardActive =
    location.pathname === "/dashboard" || location.pathname.startsWith("/dashboard/");

  const isSectionActive = (sectionId) =>
    location.pathname === "/" && location.hash === `#${sectionId}`;

  // Sync auth state across browser tabs
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === "token" || e.key === null) {
        setStorageTick((prev) => prev + 1);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Close mobile menu on Escape key or outside click
  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpenRouteKey(null);
        toggleBtnRef.current?.focus();
      }
    };

    const handlePointerDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenRouteKey(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [mobileOpen]);

  const closeMobileMenu = () => setOpenRouteKey(null);

  const handleLogout = () => {
    localStorage.removeItem("token");
    closeMobileMenu();
    navigate("/login");
  };

  const handleHomeClick = () => {
    closeMobileMenu();
    if (location.pathname === "/" && !location.hash) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSectionClick = (sectionId) => {
    closeMobileMenu();
    if (location.pathname === "/" && location.hash === `#${sectionId}`) {
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  return (
    <header className="navbar" ref={navRef}>
      <nav className="container navbar-container" aria-label="Primary navigation">
        {/* Brand Logo & Name */}
        <Link
          to="/"
          className="navbar-brand"
          onClick={handleHomeClick}
          aria-label="Nitiyadhikar Home"
        >
          <BrandLogo variant="navbar" showIcon />
        </Link>

        {/* Hamburger button for mobile screens */}
        <button
          ref={toggleBtnRef}
          type="button"
          className="mobile-toggle"
          onClick={() =>
            setOpenRouteKey((prev) => (prev === routeKey ? null : routeKey))
          }
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          aria-controls="primary-navigation"
        >
          <span aria-hidden="true">{mobileOpen ? "✕" : "☰"}</span>
        </button>

        {/* Navigation Links */}
        <ul
          id="primary-navigation"
          className={`nav-menu ${mobileOpen ? "mobile-open" : ""}`}
        >
          <li>
            <Link
              to="/"
              className={`nav-link ${isHomeActive ? "active" : ""}`}
              aria-current={isHomeActive ? "page" : undefined}
              onClick={handleHomeClick}
            >
              Home
            </Link>
          </li>

          {SECTION_LINKS.map((item) => {
            const active = isSectionActive(item.id);
            return (
              <li key={item.id}>
                <Link
                  to={`/#${item.id}`}
                  className={`nav-link ${active ? "active" : ""}`}
                  aria-current={active ? "location" : undefined}
                  onClick={() => handleSectionClick(item.id)}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}

          {isAuthenticated ? (
            <>
              <li>
                <NavLink
                  to="/dashboard"
                  className={`nav-link ${isDashboardActive ? "active" : ""}`}
                  aria-current={isDashboardActive ? "page" : undefined}
                  onClick={closeMobileMenu}
                >
                  Dashboard
                </NavLink>
              </li>
              <li>
                <button
                  type="button"
                  className="btn btn-outline btn-sm nav-auth-btn"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </li>
            </>
          ) : (
            <>
              <li>
                <NavLink
                  to="/login"
                  end
                  className={({ isActive }) =>
                    `btn btn-outline btn-sm nav-auth-btn ${isActive ? "active" : ""}`
                  }
                  onClick={closeMobileMenu}
                >
                  Login
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/signup"
                  end
                  className={({ isActive }) =>
                    `btn btn-primary btn-sm nav-auth-btn ${isActive ? "active" : ""}`
                  }
                  onClick={closeMobileMenu}
                >
                  Sign Up
                </NavLink>
              </li>
            </>
          )}
        </ul>
      </nav>
    </header>
  );
}

export default Navbar;
