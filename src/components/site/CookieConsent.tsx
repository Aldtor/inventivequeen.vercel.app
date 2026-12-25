import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Cookie, X } from "lucide-react";

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Check if consent has already been given
    try {
      const consent = localStorage.getItem("iq_cookie_consent");
      if (!consent) {
        // Small delay for smooth entry
        const timer = setTimeout(() => setVisible(true), 1500);
        return () => clearTimeout(timer);
      }
    } catch {
      // In case localStorage is blocked
    }
    return undefined;
  }, []);

  const handleAcceptAll = () => {
    try {
      localStorage.setItem(
        "iq_cookie_consent",
        JSON.stringify({
          essential: true,
          functional: true,
          analytics: true,
          timestamp: new Date().toISOString(),
        }),
      );
    } catch (e) {
      console.warn("Could not save cookie preference:", e);
    }
    setVisible(false);
  };

  const handleEssentialOnly = () => {
    try {
      localStorage.setItem(
        "iq_cookie_consent",
        JSON.stringify({
          essential: true,
          functional: false,
          analytics: false,
          timestamp: new Date().toISOString(),
        }),
      );
    } catch (e) {
      console.warn("Could not save cookie preference:", e);
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside aria-label="Cookie consent" className="cookie-banner frost">
      <Cookie size={20} aria-hidden />
      <p>
        We use cookies for your basket and preferences.{" "}
        <Link to="/cookies" onClick={() => setVisible(false)}>
          Cookie settings
        </Link>
      </p>
      <button onClick={handleEssentialOnly}>Essential only</button>
      <button className="violet" onClick={handleAcceptAll}>
        Accept all
      </button>
      <button aria-label="Dismiss cookie notice" onClick={handleEssentialOnly}>
        <X size={16} />
      </button>
    </aside>
  );
}
