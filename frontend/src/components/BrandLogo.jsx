import smallLogo from "../assets/small-logo-new.png";

const VALID_VARIANTS = new Set(["navbar", "footer", "auth"]);

/**
 * Reusable Nitiyadhikar brand mark and two-tone wordmark component.
 * Displays "Niti" in orange (#EA580C) and "yadhikar" in black (#171717) with no space.
 */
function BrandLogo({
  variant = "navbar",
  showIcon = true,
  iconSrc = smallLogo,
  iconAlt = "Nitiyadhikar Logo",
  className = ""
}) {
  const safeVariant = VALID_VARIANTS.has(variant) ? variant : "navbar";
  const classes = ["brand-logo", `brand-logo--${safeVariant}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes}>
      {showIcon && (
        <img
          src={iconSrc}
          alt={iconAlt}
          className="brand-logo-icon-img"
        />
      )}
      <span className="brand-logo-wordmark" aria-label="Nitiyadhikar">
        <span className="brand-logo-prefix" aria-hidden="true">Niti</span><span className="brand-logo-suffix" aria-hidden="true">yadhikar</span>
      </span>
    </span>
  );
}

export default BrandLogo;
