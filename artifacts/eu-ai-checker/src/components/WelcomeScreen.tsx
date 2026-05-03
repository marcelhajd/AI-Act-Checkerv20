import { Logo } from "./Logo";
import { Footer } from "./Footer";

interface PreviousSave {
  companyName: string;
  updatedAt: string;
}

interface WelcomeScreenProps {
  onStart: () => void;
  previousSave?: PreviousSave | null;
  onResume?: () => void;
  onAdmin?: () => void;
}

function relativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function WelcomeScreen({ onStart, previousSave, onResume, onAdmin }: WelcomeScreenProps) {
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "#0D1B2A" }}
    >
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-16">
        <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-10">
          <Logo size="lg" />

          <div className="text-center space-y-4">
            <h1
              className="font-serif text-4xl sm:text-5xl font-bold leading-tight"
              style={{ color: "#FFFFFF" }}
            >
              EU AI Act Compliance Checker
            </h1>
            <p
              className="text-lg sm:text-xl font-sans leading-relaxed max-w-xl mx-auto"
              style={{ color: "rgba(255,255,255,0.7)" }}
            >
              Assess your AI system's compliance with EU Regulation 2024/1689
              in under 10 minutes.
            </p>
          </div>

          <div
            className="w-full rounded-2xl p-8 space-y-6 text-center"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <p
              className="text-base font-sans leading-relaxed"
              style={{ color: "rgba(255,255,255,0.75)" }}
            >
              Designed for{" "}
              <strong style={{ color: "#E8A838" }}>AI providers</strong>,{" "}
              <strong style={{ color: "#E8A838" }}>deployers</strong>, and{" "}
              <strong style={{ color: "#E8A838" }}>compliance officers</strong>{" "}
              navigating the obligations of the EU AI Act — the world's first
              comprehensive legal framework for artificial intelligence.
            </p>

            <div
              className="rounded-xl p-4 text-sm font-sans"
              style={{
                background: "rgba(232,168,56,0.1)",
                border: "1px solid rgba(232,168,56,0.3)",
                color: "rgba(255,255,255,0.8)",
              }}
            >
              <span style={{ color: "#E8A838" }}>⚠</span>{" "}
              <strong style={{ color: "#E8A838" }}>Important:</strong> High-risk AI
              obligations under EU Regulation 2024/1689 apply from{" "}
              <strong style={{ color: "#E8A838" }}>August 2026</strong>. Now is
              the time to begin your compliance journey.
            </div>

            <button
              onClick={onStart}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-10 py-4 rounded-xl font-sans font-semibold text-lg transition-all duration-200 hover:scale-105 active:scale-100"
              style={{
                background: "#E8A838",
                color: "#0D1B2A",
                boxShadow: "0 4px 24px rgba(232,168,56,0.35)",
                letterSpacing: "0.01em",
              }}
            >
              Start Assessment
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M4 10H16M16 10L11 5M16 10L11 15"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>

          {previousSave && onResume && (
            <div
              className="w-full rounded-2xl px-6 py-5 flex items-center justify-between gap-4"
              style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center"
                  style={{ background: "rgba(232,168,56,0.15)" }}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M2 4h12M2 8h8M2 12h5"
                      stroke="#E8A838"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p
                    className="text-sm font-sans font-medium truncate"
                    style={{ color: "rgba(255,255,255,0.9)" }}
                  >
                    {previousSave.companyName || "Previous assessment"}
                  </p>
                  <p
                    className="text-xs font-sans"
                    style={{ color: "rgba(255,255,255,0.4)" }}
                  >
                    Saved {relativeTime(previousSave.updatedAt)}
                  </p>
                </div>
              </div>
              <button
                onClick={onResume}
                className="flex-shrink-0 px-4 py-2 rounded-lg text-sm font-sans font-semibold transition-all duration-150 hover:scale-105 active:scale-100"
                style={{
                  background: "rgba(232,168,56,0.15)",
                  color: "#E8A838",
                  border: "1px solid rgba(232,168,56,0.3)",
                }}
              >
                Resume
              </button>
            </div>
          )}

          <p
            className="text-xs font-sans text-center max-w-lg"
            style={{ color: "rgba(255,255,255,0.4)" }}
          >
            This tool provides a preliminary compliance overview and does not
            constitute legal advice. For a comprehensive legal assessment,
            consult a qualified legal professional.
          </p>

          {onAdmin && (
            <button
              onClick={onAdmin}
              className="text-xs font-sans"
              style={{ color: "rgba(255,255,255,0.18)", background: "none", border: "none", cursor: "pointer" }}
            >
              Admin Dashboard
            </button>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
