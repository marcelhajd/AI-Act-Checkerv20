import { useState } from "react";
import type { AssessmentResults, GapItem } from "../types";
import { getScoreBand } from "../lib/scoring";
import { generatePDFReport } from "../lib/pdfExport";
import { Logo } from "./Logo";
import { Footer } from "./Footer";
import { MODULES } from "../data/modules";

const CONSULTATION_URL = "https://lexratio.eu";

interface ResultsScreenProps {
  results: AssessmentResults;
  onRestart: () => void;
  onBackToWizard: () => void;
}

function ScoreCircle({ score }: { score: number }) {
  const band = getScoreBand(score);
  const radius = 58;
  const stroke = 8;
  const normalizedRadius = radius - stroke / 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center">
      <svg
        height={radius * 2}
        width={radius * 2}
        className="-rotate-90"
      >
        <circle
          stroke="rgba(255,255,255,0.1)"
          fill="transparent"
          strokeWidth={stroke}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        <circle
          stroke={band.color}
          fill="transparent"
          strokeWidth={stroke}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          r={normalizedRadius}
          cx={radius}
          cy={radius}
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <div className="absolute text-center">
        <div
          className="text-3xl font-bold font-sans"
          style={{ color: band.color }}
        >
          {score}%
        </div>
      </div>
    </div>
  );
}

function ModuleBar({ score, name, id }: { score: number; name: string; id: number }) {
  const band = getScoreBand(score);
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span
          className="text-sm font-sans"
          style={{ color: "rgba(255,255,255,0.75)" }}
        >
          <span style={{ color: "rgba(255,255,255,0.4)", marginRight: "6px" }}>
            {id}.
          </span>
          {name}
        </span>
        <span
          className="text-sm font-semibold font-sans"
          style={{ color: band.color }}
        >
          {band.emoji} {score}%
        </span>
      </div>
      <div
        className="h-2 rounded-full overflow-hidden"
        style={{ background: "rgba(255,255,255,0.08)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-1000"
          style={{ width: `${score}%`, background: band.color }}
        />
      </div>
    </div>
  );
}

function GapGroup({
  moduleId,
  gaps,
}: {
  moduleId: number;
  gaps: GapItem[];
}) {
  const mod = MODULES.find((m) => m.id === moduleId);
  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ border: "1px solid rgba(255,255,255,0.08)" }}
    >
      <div
        className="px-5 py-3"
        style={{ background: "rgba(255,255,255,0.05)" }}
      >
        <h3
          className="font-semibold font-sans text-sm"
          style={{ color: "#E8A838" }}
        >
          Module {moduleId}: {mod?.name}
        </h3>
      </div>
      <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        {gaps.map((gap) => (
          <div key={gap.itemId} className="px-5 py-3 flex items-start gap-3">
            <span
              className="flex-shrink-0 text-xs font-bold px-2 py-0.5 rounded font-sans mt-0.5"
              style={
                gap.answer === "no"
                  ? {
                      background: "rgba(220,38,38,0.15)",
                      color: "#FCA5A5",
                      border: "1px solid rgba(220,38,38,0.3)",
                    }
                  : {
                      background: "rgba(217,119,6,0.15)",
                      color: "#FCD34D",
                      border: "1px solid rgba(217,119,6,0.3)",
                    }
              }
            >
              {gap.answer === "no" ? "No" : "Partial"}
            </span>
            <div className="flex-1 min-w-0">
              <p
                className="text-sm font-sans leading-snug"
                style={{ color: "rgba(255,255,255,0.8)" }}
              >
                {gap.itemText}
              </p>
              <p
                className="text-xs font-sans mt-1"
                style={{ color: "#E8A838", opacity: 0.8 }}
              >
                {gap.articleRef}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ResultsScreen({
  results,
  onRestart,
  onBackToWizard,
}: ResultsScreenProps) {
  const [generating, setGenerating] = useState(false);
  const band = getScoreBand(results.overallScore);

  const gapsByModule = results.gaps.reduce(
    (acc, gap) => {
      if (!acc[gap.moduleId]) acc[gap.moduleId] = [];
      acc[gap.moduleId].push(gap);
      return acc;
    },
    {} as Record<number, GapItem[]>
  );

  const handleDownloadPDF = async () => {
    setGenerating(true);
    try {
      await generatePDFReport(results);
    } catch (e) {
      console.error(e);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "#0D1B2A" }}
    >
      <header
        className="flex items-center justify-between px-6 py-4"
        style={{
          background: "#0D1B2A",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <Logo size="sm" />
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToWizard}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium transition-all"
            style={{
              background: "rgba(255,255,255,0.07)",
              color: "rgba(255,255,255,0.65)",
              border: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path
                d="M11 7H3M3 7L6 4M3 7L6 10"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Edit Answers
          </button>
          <button
            onClick={onRestart}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium transition-all"
            style={{
              background: "rgba(255,255,255,0.07)",
              color: "rgba(255,255,255,0.65)",
              border: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            Restart
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-8 max-w-4xl mx-auto w-full space-y-8">
        <div>
          <h1
            className="font-serif text-3xl sm:text-4xl font-bold mb-2"
            style={{ color: "#FFFFFF" }}
          >
            Compliance Assessment Results
          </h1>
          <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.45)" }}>
            EU Regulation 2024/1689 (EU AI Act) · Assessment date:{" "}
            {new Date().toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>

        <div
          className="rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6"
          style={{
            background: `linear-gradient(135deg, rgba(13,27,42,0.95), rgba(13,27,42,0.98))`,
            border: `2px solid ${band.color}33`,
            boxShadow: `0 0 40px ${band.color}15`,
          }}
        >
          <ScoreCircle score={results.overallScore} />
          <div className="text-center sm:text-left">
            <div
              className="text-2xl font-bold font-sans mb-1"
              style={{ color: band.color }}
            >
              {band.emoji} {band.label}
            </div>
            <p
              className="text-sm font-sans max-w-sm leading-relaxed"
              style={{ color: "rgba(255,255,255,0.6)" }}
            >
              {results.overallScore <= 39
                ? "Significant compliance work is required before market placement. Immediate action is advised."
                : results.overallScore <= 69
                ? "Your compliance posture is developing but material gaps remain. Prioritise the items flagged below."
                : "You have a strong compliance foundation. Continue monitoring and address any remaining gaps."}
            </p>
            <div className="flex flex-wrap gap-4 mt-4">
              <div className="text-center">
                <div
                  className="text-xl font-bold font-sans"
                  style={{ color: "#059669" }}
                >
                  {results.moduleScores.reduce((a, m) => a + m.yesCount, 0)}
                </div>
                <div className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Yes
                </div>
              </div>
              <div className="text-center">
                <div
                  className="text-xl font-bold font-sans"
                  style={{ color: "#D97706" }}
                >
                  {results.moduleScores.reduce((a, m) => a + m.partialCount, 0)}
                </div>
                <div className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Partial
                </div>
              </div>
              <div className="text-center">
                <div
                  className="text-xl font-bold font-sans"
                  style={{ color: "#DC2626" }}
                >
                  {results.moduleScores.reduce((a, m) => a + m.noCount, 0)}
                </div>
                <div className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
                  No
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          className="rounded-2xl p-6"
          style={{
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <h2
            className="font-serif text-xl font-bold mb-5"
            style={{ color: "#FFFFFF" }}
          >
            Module Breakdown
          </h2>
          <div className="space-y-4">
            {results.moduleScores.map((ms) => (
              <ModuleBar
                key={ms.moduleId}
                id={ms.moduleId}
                name={ms.moduleName}
                score={ms.score}
              />
            ))}
          </div>
        </div>

        {Object.keys(gapsByModule).length > 0 && (
          <div>
            <h2
              className="font-serif text-xl font-bold mb-4"
              style={{ color: "#FFFFFF" }}
            >
              Gap Summary{" "}
              <span
                className="text-sm font-sans font-normal"
                style={{ color: "rgba(255,255,255,0.4)" }}
              >
                ({results.gaps.length} items)
              </span>
            </h2>
            <div className="space-y-4">
              {Object.entries(gapsByModule).map(([moduleId, gaps]) => (
                <GapGroup
                  key={moduleId}
                  moduleId={Number(moduleId)}
                  gaps={gaps}
                />
              ))}
            </div>
          </div>
        )}

        {results.gaps.length === 0 && (
          <div
            className="rounded-2xl p-6 text-center"
            style={{
              background: "rgba(5,150,105,0.08)",
              border: "1px solid rgba(5,150,105,0.25)",
            }}
          >
            <p className="text-2xl mb-2">🎉</p>
            <p
              className="font-semibold font-sans"
              style={{ color: "#6EE7B7" }}
            >
              No gaps identified
            </p>
            <p
              className="text-sm font-sans mt-1"
              style={{ color: "rgba(255,255,255,0.5)" }}
            >
              You answered Yes to all items. Ensure your documentation is
              maintained and reviewed regularly.
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-4">
          <button
            onClick={handleDownloadPDF}
            disabled={generating}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-sans font-semibold text-sm transition-all duration-200 hover:opacity-90 disabled:opacity-60"
            style={{
              background: "rgba(255,255,255,0.08)",
              color: "#FFFFFF",
              border: "1px solid rgba(255,255,255,0.15)",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M8 2v9M8 11l-3-3M8 11l3-3M3 13h10"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {generating ? "Generating PDF..." : "Download PDF Report"}
          </button>

          <a
            href={CONSULTATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-sans font-semibold text-sm transition-all duration-200 hover:scale-105"
            style={{
              background: "#E8A838",
              color: "#0D1B2A",
              boxShadow: "0 4px 20px rgba(232,168,56,0.3)",
              textDecoration: "none",
            }}
          >
            Book a Compliance Consultation
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M3 8H13M13 8L9 4M13 8L9 12"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <a
            href="mailto:info@lexratio.eu"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-sans font-medium text-sm transition-all duration-200 hover:opacity-80"
            style={{
              background: "rgba(255,255,255,0.06)",
              color: "rgba(255,255,255,0.7)",
              border: "1px solid rgba(255,255,255,0.12)",
              textDecoration: "none",
            }}
          >
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <path
                d="M1.5 3.5h12a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 1 11V4a.5.5 0 0 1 .5-.5Z"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M1 4l6.5 4.5L14 4"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            info@lexratio.eu
          </a>
          <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.25)" }}>
            or visit{" "}
            <a
              href={CONSULTATION_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#E8A838" }}
            >
              lexratio.eu
            </a>
          </span>
        </div>
      </main>

      <Footer />
    </div>
  );
}
