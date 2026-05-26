import { useState } from "react";
import { toast } from "sonner";
import type { EvaluationResult, AIRole, RiskCategory, GapControl } from "../types";
import { generatePDFReport } from "../lib/pdfExport";
import { saveEmail, createAISystem } from "../lib/api";
import type { CreateAISystemInput } from "../lib/api";
import { EmailCaptureModal } from "./EmailCaptureModal";
import { SaveSystemModal } from "./SaveSystemModal";
import { Logo } from "./Logo";
import { Footer } from "./Footer";

const ROLE_META: Record<AIRole, { label: string; color: string; description: string }> = {
  provider: { label: "Provider", color: "#3B82F6", description: "You develop and/or place AI systems on the market. Full Annex III obligations apply." },
  deployer: { label: "Deployer", color: "#8B5CF6", description: "You use AI systems provided by third parties. Deployer obligations under Article 26 apply." },
  importer: { label: "Importer", color: "#06B6D4", description: "You bring third-country AI systems into the EU market. Importer obligations under Article 23 apply." },
  distributor: { label: "Distributor", color: "#10B981", description: "You make AI systems available on the market without modification. Distributor obligations under Article 24 apply." },
  unknown: { label: "Undetermined", color: "#6B7280", description: "Role could not be determined from available information." },
};

const RISK_META: Record<RiskCategory, { label: string; color: string; bg: string; border: string; description: string }> = {
  prohibited: { label: "Prohibited Use Candidate", color: "#DC2626", bg: "rgba(220,38,38,0.08)", border: "rgba(220,38,38,0.3)", description: "This use case may be prohibited under Article 5 of the EU AI Act. Immediate legal review is required before any deployment." },
  high: { label: "High Risk", color: "#F59E0B", bg: "rgba(245,158,11,0.08)", border: "rgba(245,158,11,0.3)", description: "Full Annex III compliance obligations apply, including technical documentation, risk management, human oversight, conformity assessment, and post-market monitoring." },
  limited: { label: "Limited Risk", color: "#3B82F6", bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.3)", description: "Transparency obligations under Article 50 apply. Users must be informed they are interacting with AI. GPAI Title V obligations may also apply." },
  minimal: { label: "Minimal Risk", color: "#10B981", bg: "rgba(16,185,129,0.08)", border: "rgba(16,185,129,0.3)", description: "No mandatory AI Act obligations apply. A voluntary code of conduct is advisable. Basic AI governance policy is recommended." },
  unknown: { label: "Undetermined", color: "#6B7280", bg: "rgba(107,114,128,0.08)", border: "rgba(107,114,128,0.3)", description: "Risk level could not be determined from the information provided." },
};

const PRIORITY_COLORS = { P1: "#DC2626", P2: "#F59E0B", P3: "#3B82F6" };

function ReadinessBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.7)" }}>{label}</span>
        <span className="text-sm font-semibold font-sans" style={{ color }}>{value}%</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
        <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}

function ConfidenceMeter({ value }: { value: number }) {
  const color = value >= 70 ? "#10B981" : value >= 40 ? "#F59E0B" : "#DC2626";
  return (
    <div className="flex items-center gap-3">
      <div className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.5)" }}>Classification Confidence</div>
      <div className="flex items-center gap-1.5 flex-1">
        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
          <div className="h-full rounded-full" style={{ width: `${value}%`, background: color }} />
        </div>
        <span className="text-sm font-semibold font-sans" style={{ color }}>{value}%</span>
      </div>
    </div>
  );
}

export function ResultsScreen({
  result,
  assessmentId,
  onRestart,
  onBackToQuestionnaire,
  onGoToInventory,
}: {
  result: EvaluationResult;
  assessmentId?: string | null;
  onRestart: () => void;
  onBackToQuestionnaire: () => void;
  onGoToInventory?: () => void;
}) {
  const [generating, setGenerating] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [savedSystemId, setSavedSystemId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "checklist" | "gaps" | "rules">("overview");

  const roleMeta = ROLE_META[result.role];
  const riskMeta = RISK_META[result.risk_category];

  const p1Controls = result.applicable_controls.filter((c) => c.priority === "P1");
  const p2Controls = result.applicable_controls.filter((c) => c.priority === "P2");
  const p3Controls = result.applicable_controls.filter((c) => c.priority === "P3");

  const gapItems = result.gaps.filter((g) => g.status !== "implemented");
  const topGaps = gapItems;

  const triggerPDFDownload = () => {
    setGenerating(true);
    try {
      generatePDFReport(result);
      toast.success("PDF downloaded", { duration: 3000 });
    } catch (e) {
      console.error("PDF generation failed:", e);
      toast.error("PDF download failed", {
        description: e instanceof Error ? e.message : "An unexpected error occurred.",
        duration: 6000,
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPDF = () => {
    setShowEmailModal(true);
  };

  const handleEmailConfirm = async (email: string) => {
    setShowEmailModal(false);
    if (assessmentId) {
      try {
        await saveEmail(assessmentId, email);
      } catch {
        // Email save failure is non-blocking — PDF still downloads
      }
    }
    triggerPDFDownload();
  };

  const handleSaveSystemConfirm = async (input: CreateAISystemInput) => {
    const system = await createAISystem(input);
    setSavedSystemId(system.id);
    setShowSaveModal(false);
    toast.success(`"${system.name}" saved to inventory`, {
      description: "View it in your AI System Inventory",
      duration: 5000,
    });
  };

  const dateStr = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#0D1B2A" }}>
      {showEmailModal && (
        <EmailCaptureModal
          onConfirm={handleEmailConfirm}
          onClose={() => setShowEmailModal(false)}
        />
      )}
      {showSaveModal && (
        <SaveSystemModal
          result={result}
          assessmentId={assessmentId ?? null}
          onConfirm={handleSaveSystemConfirm}
          onClose={() => setShowSaveModal(false)}
        />
      )}
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 py-4"
        style={{
          background: "#0D1B2A",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <Logo size="sm" />
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToQuestionnaire}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium transition-all"
            style={{
              background: "rgba(255,255,255,0.07)",
              color: "rgba(255,255,255,0.65)",
              border: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M11 7H3M3 7L6 4M3 7L6 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Edit Answers
          </button>
          {onGoToInventory && (
            <button
              onClick={onGoToInventory}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium transition-all"
              style={{
                background: "rgba(255,255,255,0.07)",
                color: "rgba(255,255,255,0.65)",
                border: "1px solid rgba(255,255,255,0.12)",
              }}
            >
              Inventory
            </button>
          )}
          <button
            onClick={onRestart}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium transition-all"
            style={{
              background: "rgba(255,255,255,0.07)",
              color: "rgba(255,255,255,0.65)",
              border: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            New Assessment
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-8 max-w-4xl mx-auto w-full space-y-6">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-semibold font-sans px-2 py-1 rounded-md" style={{ background: "rgba(232,168,56,0.15)", color: "#E8A838" }}>
              Step 3 of 3 — Results
            </span>
          </div>
          <h1 className="font-sans text-2xl sm:text-3xl font-bold mb-1" style={{ color: "#FFFFFF" }}>
            Compliance Assessment Results
          </h1>
          <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
            {result.intake.company_name && `${result.intake.company_name} · `}EU Regulation 2024/1689 · {dateStr}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            className="rounded-2xl p-5"
            style={{
              background: "rgba(59,130,246,0.06)",
              border: `1px solid rgba(59,130,246,0.25)`,
            }}
          >
            <div className="text-xs font-semibold font-sans uppercase tracking-wider mb-2" style={{ color: "rgba(255,255,255,0.4)" }}>
              Likely Role
            </div>
            <div className="text-2xl font-bold font-sans mb-1" style={{ color: roleMeta.color }}>
              {roleMeta.label}
            </div>
            <p className="text-xs font-sans leading-relaxed" style={{ color: "rgba(255,255,255,0.5)" }}>
              {roleMeta.description}
            </p>
          </div>

          <div
            className="rounded-2xl p-5"
            style={{
              background: riskMeta.bg,
              border: `1px solid ${riskMeta.border}`,
            }}
          >
            <div className="text-xs font-semibold font-sans uppercase tracking-wider mb-2" style={{ color: "rgba(255,255,255,0.4)" }}>
              Risk Category
            </div>
            <div className="text-2xl font-bold font-sans mb-1" style={{ color: riskMeta.color }}>
              {riskMeta.label}
            </div>
            <p className="text-xs font-sans leading-relaxed" style={{ color: "rgba(255,255,255,0.5)" }}>
              {riskMeta.description}
            </p>
          </div>
        </div>

        <div
          className="rounded-2xl p-5"
          style={{
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <ConfidenceMeter value={result.confidence} />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {(["overview", "checklist", "gaps", "rules"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="px-4 py-2 rounded-lg text-sm font-sans font-medium transition-all whitespace-nowrap flex-shrink-0"
              style={{
                background: activeTab === tab ? "rgba(232,168,56,0.15)" : "rgba(255,255,255,0.04)",
                border: activeTab === tab ? "1px solid rgba(232,168,56,0.4)" : "1px solid rgba(255,255,255,0.08)",
                color: activeTab === tab ? "#E8A838" : "rgba(255,255,255,0.55)",
              }}
            >
              {tab === "overview" && "Readiness Overview"}
              {tab === "checklist" && `Checklist (${result.applicable_controls.length})`}
              {tab === "gaps" && `Gaps (${topGaps.length})`}
              {tab === "rules" && `Rules Fired (${result.triggered_rules.length})`}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <div className="space-y-4">
            <div
              className="rounded-2xl p-6"
              style={{
                background: "rgba(255,255,255,0.02)",
                border: "1px solid rgba(255,255,255,0.07)",
              }}
            >
              <h2 className="text-base font-bold font-sans mb-5" style={{ color: "#FFFFFF" }}>
                Readiness Scores
              </h2>
              <div className="space-y-4">
                <ReadinessBar
                  label="Implementation Readiness"
                  value={result.readiness_scores.implementation_readiness_pct}
                  color={result.readiness_scores.implementation_readiness_pct >= 70 ? "#10B981" : result.readiness_scores.implementation_readiness_pct >= 40 ? "#F59E0B" : "#DC2626"}
                />
                <ReadinessBar
                  label="Evidence Completeness"
                  value={result.readiness_scores.evidence_completeness_pct}
                  color={result.readiness_scores.evidence_completeness_pct >= 70 ? "#10B981" : result.readiness_scores.evidence_completeness_pct >= 40 ? "#F59E0B" : "#DC2626"}
                />
                <ReadinessBar
                  label="Ownership Coverage"
                  value={result.readiness_scores.ownership_coverage_pct}
                  color={result.readiness_scores.ownership_coverage_pct >= 70 ? "#10B981" : result.readiness_scores.ownership_coverage_pct >= 40 ? "#F59E0B" : "#DC2626"}
                />
              </div>
            </div>

            <div
              className="rounded-2xl p-6"
              style={{
                background: "rgba(255,255,255,0.02)",
                border: "1px solid rgba(255,255,255,0.07)",
              }}
            >
              <h2 className="text-base font-bold font-sans mb-3" style={{ color: "#FFFFFF" }}>
                Assessment Summary
              </h2>
              <p className="text-sm font-sans leading-relaxed" style={{ color: "rgba(255,255,255,0.65)" }}>
                {result.explanation_summary}
              </p>
            </div>

            <div
              className="rounded-2xl p-4 text-sm font-sans"
              style={{
                background: "rgba(232,168,56,0.06)",
                border: "1px solid rgba(232,168,56,0.2)",
                color: "rgba(255,255,255,0.55)",
              }}
            >
              <span style={{ color: "#E8A838" }}>⚠ Disclaimer: </span>
              This tool provides informational compliance support and does not constitute legal advice. For a comprehensive legal assessment, consult a qualified EU AI Act practitioner.
            </div>
          </div>
        )}

        {activeTab === "checklist" && (
          <div className="space-y-5">
            {p1Controls.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: PRIORITY_COLORS.P1 }} />
                  <h3 className="text-sm font-bold font-sans" style={{ color: "rgba(255,255,255,0.7)" }}>
                    Priority 1 — Mandatory ({p1Controls.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {p1Controls.map((c) => (
                    <ControlCard key={c.control_id} control={c} gap={result.gaps.find((g) => g.control.control_id === c.control_id)} />
                  ))}
                </div>
              </div>
            )}
            {p2Controls.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: PRIORITY_COLORS.P2 }} />
                  <h3 className="text-sm font-bold font-sans" style={{ color: "rgba(255,255,255,0.7)" }}>
                    Priority 2 — Important ({p2Controls.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {p2Controls.map((c) => (
                    <ControlCard key={c.control_id} control={c} gap={result.gaps.find((g) => g.control.control_id === c.control_id)} />
                  ))}
                </div>
              </div>
            )}
            {p3Controls.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: PRIORITY_COLORS.P3 }} />
                  <h3 className="text-sm font-bold font-sans" style={{ color: "rgba(255,255,255,0.7)" }}>
                    Priority 3 — Recommended ({p3Controls.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {p3Controls.map((c) => (
                    <ControlCard key={c.control_id} control={c} gap={result.gaps.find((g) => g.control.control_id === c.control_id)} />
                  ))}
                </div>
              </div>
            )}
            {result.applicable_controls.length === 0 && (
              <div className="text-center py-8" style={{ color: "rgba(255,255,255,0.4)" }}>
                <p>No applicable controls found for this role and risk category.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === "gaps" && (
          <div className="space-y-3">
            <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.45)" }}>
              All compliance gaps based on your responses. Prioritise P1 items first.
            </p>
            {topGaps.length === 0 && (
              <div
                className="rounded-2xl p-6 text-center"
                style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)" }}
              >
                <div className="text-2xl mb-2">✅</div>
                <p className="font-semibold font-sans" style={{ color: "#6EE7B7" }}>No major gaps detected</p>
                <p className="text-sm font-sans mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Your responses indicate most controls are in place.
                </p>
              </div>
            )}
            {topGaps.map((g) => (
              <GapCard key={g.control.control_id} gap={g} />
            ))}
          </div>
        )}

        {activeTab === "rules" && (
          <div className="space-y-3">
            <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.45)" }}>
              The following rules were triggered during the evaluation of your AI system.
            </p>
            {result.triggered_rules.map((rule) => (
              <div
                key={rule.rule_id}
                className="rounded-xl p-4"
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <div className="flex items-start gap-3">
                  <span
                    className="flex-shrink-0 text-xs font-bold font-sans px-2 py-0.5 rounded mt-0.5"
                    style={{
                      background: rule.rule_id.includes("P0") ? "rgba(220,38,38,0.15)" :
                        rule.rule_id.includes("H") ? "rgba(245,158,11,0.15)" :
                          rule.rule_id.includes("L") ? "rgba(59,130,246,0.15)" :
                            "rgba(16,185,129,0.15)",
                      color: rule.rule_id.includes("P0") ? "#FCA5A5" :
                        rule.rule_id.includes("H") ? "#FCD34D" :
                          rule.rule_id.includes("L") ? "#93C5FD" :
                            "#6EE7B7",
                    }}
                  >
                    {rule.rule_id}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.8)" }}>{rule.description}</p>
                    <p className="text-xs font-semibold font-sans mt-1" style={{ color: "rgba(255,255,255,0.6)" }}>
                      → {rule.outcome}
                    </p>
                    {rule.article_ref && (
                      <p className="text-xs font-sans mt-1" style={{ color: "rgba(232,168,56,0.7)" }}>{rule.article_ref}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Save as AI System */}
        {savedSystemId ? (
          <div
            className="rounded-xl p-4 flex items-center gap-3"
            style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.25)" }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ flexShrink: 0, color: "#6EE7B7" }}>
              <path d="M15 5L7 13L3 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="flex-1">
              <p className="text-sm font-semibold font-sans" style={{ color: "#6EE7B7" }}>Saved to AI System Inventory</p>
              <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>This assessment is now tracked in your workspace.</p>
            </div>
            {onGoToInventory && (
              <button
                onClick={onGoToInventory}
                className="flex-shrink-0 text-xs font-semibold font-sans px-3 py-1.5 rounded-lg"
                style={{ background: "rgba(16,185,129,0.15)", color: "#6EE7B7", border: "1px solid rgba(16,185,129,0.3)" }}
              >
                View Inventory
              </button>
            )}
          </div>
        ) : (
          <button
            onClick={() => setShowSaveModal(true)}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-sans font-semibold text-sm transition-all"
            style={{
              background: "rgba(255,255,255,0.04)",
              color: "rgba(255,255,255,0.7)",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            Save to AI System Inventory
          </button>
        )}

        <div className="flex flex-col sm:flex-row gap-4 pt-2">
          <button
            onClick={handleDownloadPDF}
            disabled={generating}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-sans font-semibold text-sm transition-all disabled:opacity-60"
            style={{
              background: "rgba(255,255,255,0.07)",
              color: "#FFFFFF",
              border: "1px solid rgba(255,255,255,0.15)",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 2v9M8 11l-3-3M8 11l3-3M3 13h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {generating ? "Generating PDF..." : "Download / View PDF Report"}
          </button>
          <a
            href="https://lexratio.eu/contact"
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-sans font-semibold text-sm transition-all hover:scale-105"
            style={{
              background: "#E8A838",
              color: "#0D1B2A",
              boxShadow: "0 4px 20px rgba(232,168,56,0.3)",
              textDecoration: "none",
            }}
          >
            Book a Compliance Consultation
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 8H13M13 8L9 4M13 8L9 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
      </main>

      <Footer />
    </div>
  );
}

function ControlCard({ control, gap }: { control: import("../types").Control; gap?: GapControl }) {
  const status = gap?.status ?? "not_started";
  const statusColors = {
    implemented: { bg: "rgba(16,185,129,0.1)", border: "rgba(16,185,129,0.25)", color: "#6EE7B7", label: "Implemented" },
    partial: { bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.25)", color: "#FCD34D", label: "In Progress" },
    not_started: { bg: "rgba(220,38,38,0.08)", border: "rgba(220,38,38,0.2)", color: "#FCA5A5", label: "Not Started" },
  };
  const sc = statusColors[status];

  return (
    <div
      className="rounded-xl p-4"
      style={{
        background: "rgba(255,255,255,0.02)",
        border: "1px solid rgba(255,255,255,0.07)",
      }}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex-shrink-0 text-xs font-bold font-sans px-2 py-0.5 rounded mt-0.5"
          style={{
            background: PRIORITY_COLORS[control.priority] + "22",
            color: PRIORITY_COLORS[control.priority],
          }}
        >
          {control.priority}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.3)" }}>{control.control_id} </span>
              <span className="text-sm font-semibold font-sans" style={{ color: "rgba(255,255,255,0.9)" }}>{control.title}</span>
            </div>
            <span
              className="flex-shrink-0 text-xs font-semibold font-sans px-2 py-0.5 rounded"
              style={{ background: sc.bg, border: `1px solid ${sc.border}`, color: sc.color }}
            >
              {sc.label}
            </span>
          </div>
          <p className="text-xs font-sans mt-1 leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
            {control.description}
          </p>
          <p className="text-xs font-sans mt-1" style={{ color: "rgba(232,168,56,0.65)" }}>
            {control.legal_basis_stub}
          </p>
        </div>
      </div>
    </div>
  );
}

function GapCard({ gap }: { gap: GapControl }) {
  const statusColors = {
    not_started: { bg: "rgba(220,38,38,0.08)", border: "rgba(220,38,38,0.25)", label: "Not Started", color: "#FCA5A5" },
    partial: { bg: "rgba(245,158,11,0.08)", border: "rgba(245,158,11,0.25)", label: "In Progress", color: "#FCD34D" },
    implemented: { bg: "rgba(16,185,129,0.08)", border: "rgba(16,185,129,0.25)", label: "Implemented", color: "#6EE7B7" },
  };
  const sc = statusColors[gap.status];

  return (
    <div
      className="rounded-xl p-4"
      style={{ background: sc.bg, border: `1px solid ${sc.border}` }}
    >
      <div className="flex items-start gap-3">
        <div
          className="flex-shrink-0 w-2 rounded-full mt-1.5 self-stretch"
          style={{ background: sc.color, minHeight: 16 }}
        />
        <div className="flex-1">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <span className="text-sm font-semibold font-sans" style={{ color: "rgba(255,255,255,0.9)" }}>
              {gap.control.title}
            </span>
            <span
              className="text-xs font-bold font-sans px-2 py-0.5 rounded"
              style={{
                background: PRIORITY_COLORS[gap.control.priority] + "22",
                color: PRIORITY_COLORS[gap.control.priority],
              }}
            >
              {gap.control.priority}
            </span>
          </div>
          <p className="text-xs font-sans mt-1" style={{ color: "rgba(255,255,255,0.5)" }}>
            {gap.control.description}
          </p>
          {gap.control.required_evidence_examples.length > 0 && (
            <div className="mt-2">
              <p className="text-xs font-semibold font-sans mb-1" style={{ color: "rgba(255,255,255,0.4)" }}>
                Required evidence:
              </p>
              <ul className="space-y-0.5">
                {gap.control.required_evidence_examples.slice(0, 3).map((ex, i) => (
                  <li key={i} className="text-xs font-sans flex items-start gap-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>
                    <span style={{ color: "rgba(255,255,255,0.2)" }}>–</span>
                    {ex}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs font-sans mt-2" style={{ color: "rgba(232,168,56,0.65)" }}>
            {gap.control.legal_basis_stub}
          </p>
        </div>
      </div>
    </div>
  );
}
