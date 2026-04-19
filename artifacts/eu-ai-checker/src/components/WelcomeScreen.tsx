import { Logo } from "./Logo";
import { Footer } from "./Footer";

interface WelcomeScreenProps {
  onStart: () => void;
}

export function WelcomeScreen({ onStart }: WelcomeScreenProps) {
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

          <p
            className="text-xs font-sans text-center max-w-lg"
            style={{ color: "rgba(255,255,255,0.4)" }}
          >
            This tool provides a preliminary compliance overview and does not
            constitute legal advice. For a comprehensive legal assessment,
            consult a qualified legal professional.
          </p>
        </div>
      </div>

      <Footer />
    </div>
  );
}
