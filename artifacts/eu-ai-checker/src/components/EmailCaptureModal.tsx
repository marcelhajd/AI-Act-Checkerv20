import { useState } from "react";

interface Props {
  onConfirm: (email: string) => void;
  onClose: () => void;
}

export function EmailCaptureModal({ onConfirm, onClose }: Props) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isValidEmail = (val: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);

  const handleConfirm = () => {
    if (!email.trim() || !isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!consent) {
      setError("Please confirm your consent to continue.");
      return;
    }
    setError("");
    setLoading(true);
    onConfirm(email.trim());
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: "1rem",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          background: "#112236",
          border: "1px solid rgba(232,168,56,0.3)",
          borderRadius: "16px",
          padding: "2rem",
          maxWidth: "460px",
          width: "100%",
        }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.5rem" }}>
          <h2 style={{ color: "#FFFFFF", fontFamily: "Inter, sans-serif", fontSize: "1.2rem", fontWeight: 700, marginBottom: "0.5rem" }}>
            Get Your Compliance Report
          </h2>
          <p style={{ color: "rgba(255,255,255,0.55)", fontFamily: "Inter, sans-serif", fontSize: "0.875rem", lineHeight: 1.5 }}>
            Enter your email below. Your PDF report will download immediately — no email will be sent.
          </p>
        </div>

        {/* Email input */}
        <div style={{ marginBottom: "1rem" }}>
          <label style={{ display: "block", color: "rgba(255,255,255,0.8)", fontFamily: "Inter, sans-serif", fontSize: "0.8rem", fontWeight: 600, marginBottom: "0.5rem" }}>
            Work Email Address
          </label>
          <input
            type="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") handleConfirm(); }}
            style={{
              width: "100%",
              padding: "0.75rem 1rem",
              borderRadius: "10px",
              background: "rgba(255,255,255,0.06)",
              border: error && !isValidEmail(email) ? "1px solid #DC2626" : "1px solid rgba(255,255,255,0.12)",
              color: "#FFFFFF",
              fontFamily: "Inter, sans-serif",
              fontSize: "0.875rem",
              outline: "none",
              boxSizing: "border-box",
            }}
          />
        </div>

        {/* GDPR consent checkbox */}
        <div
          style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", marginBottom: "1.25rem", cursor: "pointer" }}
          onClick={() => { setConsent(!consent); setError(""); }}
        >
          <div
            style={{
              width: "18px",
              height: "18px",
              minWidth: "18px",
              borderRadius: "4px",
              border: consent ? "2px solid #E8A838" : "2px solid rgba(255,255,255,0.25)",
              background: consent ? "#E8A838" : "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginTop: "2px",
            }}
          >
            {consent && (
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M2 5L4 7L8 3" stroke="#0D1B2A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
          <p style={{ color: "rgba(255,255,255,0.6)", fontFamily: "Inter, sans-serif", fontSize: "0.78rem", lineHeight: 1.5, margin: 0 }}>
            I agree that LexRatio may contact me with relevant EU AI Act compliance updates and information. I can withdraw consent at any time. See{" "}
            <a href="https://lexratio.eu/privacy" target="_blank" rel="noopener noreferrer" style={{ color: "#E8A838" }}>
              Privacy Policy
            </a>.
          </p>
        </div>

        {/* Error message */}
        {error && (
          <p style={{ color: "#FCA5A5", fontFamily: "Inter, sans-serif", fontSize: "0.8rem", marginBottom: "1rem" }}>
            {error}
          </p>
        )}

        {/* Buttons */}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: "0.75rem",
              borderRadius: "10px",
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "rgba(255,255,255,0.6)",
              fontFamily: "Inter, sans-serif",
              fontSize: "0.875rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            style={{
              flex: 2,
              padding: "0.75rem",
              borderRadius: "10px",
              background: loading ? "rgba(232,168,56,0.6)" : "#E8A838",
              border: "none",
              color: "#0D1B2A",
              fontFamily: "Inter, sans-serif",
              fontSize: "0.875rem",
              fontWeight: 700,
              cursor: loading ? "not-allowed" : "pointer",
              boxShadow: loading ? "none" : "0 4px 16px rgba(232,168,56,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
            }}
          >
            {loading ? (
              <>
                <svg
                  width="14" height="14" viewBox="0 0 14 14" fill="none"
                  style={{ animation: "spin 0.8s linear infinite" }}
                >
                  <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="26" strokeDashoffset="9" />
                </svg>
                Preparing PDF…
              </>
            ) : (
              "Download PDF Report →"
            )}
          </button>
        </div>

        {/* GDPR note */}
        <p style={{ color: "rgba(255,255,255,0.3)", fontFamily: "Inter, sans-serif", fontSize: "0.72rem", textAlign: "center", marginTop: "1rem", lineHeight: 1.4 }}>
          Your data is processed in accordance with GDPR (EU) 2016/679. LexRatio d.o.o., Maribor, Slovenia.
        </p>
      </div>
    </div>
  );
}
