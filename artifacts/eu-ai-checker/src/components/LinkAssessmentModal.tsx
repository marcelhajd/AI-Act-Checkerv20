import { useState, useEffect } from "react";
import { toast } from "sonner";
import * as api from "../lib/api";
import type { AssessmentPreview, RecentAssessment } from "../lib/api";

const RISK_COLOR: Record<string, string> = {
  Provider: "#10B981",
  Deployer: "#3B82F6",
  Importer: "#8B5CF6",
  Distributor: "#F59E0B",
  Unknown: "#6B7280",
};

const RISK_TIER_COLOR: Record<string, string> = {
  prohibited: "#DC2626",
  high: "#F59E0B",
  limited: "#3B82F6",
  minimal: "#10B981",
};

const SECTOR_LABELS: Record<string, string> = {
  employment: "Employment",
  education: "Education",
  healthcare: "Healthcare",
  critical_infrastructure: "Critical Infra.",
  law_enforcement: "Law Enforcement",
  migration_border: "Migration / Border",
  judicial: "Judicial",
  finance: "Finance",
  marketing: "Marketing",
  other: "Other",
};

interface Props {
  aiSystemId: string;
  currentAssessmentId: string | null;
  onLinked: (assessmentId: string) => void;
  onClose: () => void;
}

export function LinkAssessmentModal({ aiSystemId, currentAssessmentId, onLinked, onClose }: Props) {
  const [assessmentId, setAssessmentId] = useState(currentAssessmentId ?? "");
  const [preview, setPreview] = useState<AssessmentPreview | null>(null);
  const [validating, setValidating] = useState(false);
  const [linking, setLinking] = useState(false);
  const [recents, setRecents] = useState<RecentAssessment[]>([]);
  const [recentsLoading, setRecentsLoading] = useState(true);

  useEffect(() => {
    api.getRecentAssessments(20)
      .then(setRecents)
      .catch(() => {})
      .finally(() => setRecentsLoading(false));
  }, []);

  const handleValidate = async (idToValidate?: string) => {
    const id = (idToValidate ?? assessmentId).trim();
    if (!id) return;
    if (!idToValidate) {
      // Only update input state when validating from the text field
    } else {
      setAssessmentId(id);
    }
    setValidating(true);
    setPreview(null);
    try {
      const result = await api.getAssessmentPreview(id);
      setPreview(result);
    } catch {
      toast.error("Could not reach the API — please try again.");
    } finally {
      setValidating(false);
    }
  };

  const handlePickRecent = (recent: RecentAssessment) => {
    setAssessmentId(recent.assessment_id);
    setPreview(null);
    handleValidate(recent.assessment_id);
  };

  const handleLink = async () => {
    const id = assessmentId.trim();
    if (!id || !preview?.found) return;
    setLinking(true);
    try {
      await api.updateAISystem(aiSystemId, { assessment_id: id });
      toast.success("Assessment linked successfully");
      onLinked(id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not link assessment");
    } finally {
      setLinking(false);
    }
  };

  const handleUnlink = async () => {
    if (!window.confirm("Remove the linked assessment from this AI system?")) return;
    setLinking(true);
    try {
      await api.updateAISystem(aiSystemId, { assessment_id: null });
      toast.success("Assessment unlinked");
      onLinked("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not unlink assessment");
    } finally {
      setLinking(false);
    }
  };

  const canLink = !!preview?.found && assessmentId.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg rounded-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto"
        style={{ background: "#132030", border: "1px solid rgba(255,255,255,0.1)" }}
      >
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold font-sans" style={{ color: "#FFFFFF" }}>
              Link Assessment
            </h2>
            <p className="text-xs font-sans mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>
              Pick a recent assessment or enter an ID manually.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.5)", border: "none" }}
          >
            ✕
          </button>
        </div>

        {/* Recent assessments picker */}
        <div>
          <p className="text-xs font-semibold font-sans mb-2 uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.35)" }}>
            Recent Assessments
          </p>
          {recentsLoading ? (
            <p className="text-xs font-sans py-2" style={{ color: "rgba(255,255,255,0.25)" }}>Loading…</p>
          ) : recents.length === 0 ? (
            <p className="text-xs font-sans py-2" style={{ color: "rgba(255,255,255,0.25)" }}>No assessments found.</p>
          ) : (
            <div
              className="rounded-xl overflow-hidden"
              style={{ border: "1px solid rgba(255,255,255,0.08)", maxHeight: 220, overflowY: "auto" }}
            >
              {recents.map((r) => {
                const isSelected = assessmentId.trim() === r.assessment_id;
                const tierColor = RISK_TIER_COLOR[r.risk_category ?? ""] ?? "#6B7280";
                return (
                  <button
                    key={r.assessment_id}
                    onClick={() => handlePickRecent(r)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-left"
                    style={{
                      background: isSelected ? "rgba(232,168,56,0.1)" : "rgba(255,255,255,0.02)",
                      borderBottom: "1px solid rgba(255,255,255,0.05)",
                      borderLeft: isSelected ? "2px solid #E8A838" : "2px solid transparent",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)"; }}
                    onMouseLeave={(e) => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.02)"; }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-sans font-medium truncate" style={{ color: "rgba(255,255,255,0.85)" }}>
                          {r.company_name || "Anonymous"}
                        </span>
                        {r.sector && (
                          <span className="text-xs font-sans flex-shrink-0" style={{ color: "rgba(255,255,255,0.3)" }}>
                            {SECTOR_LABELS[r.sector] ?? r.sector}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.3)" }}>
                          {new Date(r.created_at).toLocaleDateString()}
                        </span>
                        {r.evaluated && r.risk_category && (
                          <span
                            className="text-xs font-semibold px-1.5 py-0 rounded capitalize"
                            style={{ background: tierColor + "22", color: tierColor }}
                          >
                            {r.risk_category}
                          </span>
                        )}
                        {r.evaluated && r.role && (
                          <span className="text-xs font-sans" style={{ color: RISK_COLOR[r.role] ?? "#6B7280" }}>
                            {r.role}
                          </span>
                        )}
                        {!r.evaluated && (
                          <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.25)" }}>
                            Not evaluated
                          </span>
                        )}
                      </div>
                    </div>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ flexShrink: 0, color: "rgba(255,255,255,0.25)" }}>
                      <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.07)" }} />
          <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.2)" }}>or enter ID manually</span>
          <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.07)" }} />
        </div>

        {/* Manual input row */}
        <div className="flex gap-2">
          <input
            type="text"
            value={assessmentId}
            onChange={(e) => {
              setAssessmentId(e.target.value);
              setPreview(null);
            }}
            onKeyDown={(e) => { if (e.key === "Enter") handleValidate(); }}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            className="flex-1 px-3 py-2 rounded-xl text-sm font-mono"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "rgba(255,255,255,0.85)",
              outline: "none",
            }}
          />
          <button
            onClick={() => handleValidate()}
            disabled={!assessmentId.trim() || validating}
            className="px-4 py-2 rounded-xl text-sm font-sans font-semibold flex-shrink-0"
            style={{
              background: assessmentId.trim() ? "rgba(232,168,56,0.15)" : "rgba(255,255,255,0.05)",
              color: assessmentId.trim() ? "#E8A838" : "rgba(255,255,255,0.25)",
              border: `1px solid ${assessmentId.trim() ? "rgba(232,168,56,0.3)" : "rgba(255,255,255,0.08)"}`,
              cursor: assessmentId.trim() ? "pointer" : "default",
            }}
          >
            {validating ? "Checking…" : "Validate"}
          </button>
        </div>

        {/* Preview result */}
        {preview !== null && (
          <div>
            {!preview.found && (
              <div
                className="rounded-xl p-4 flex items-center gap-3"
                style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)" }}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, color: "#EF4444" }}>
                  <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M8 5v3M8 10h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <p className="text-sm font-sans" style={{ color: "#FCA5A5" }}>
                  No assessment found with this ID. Check that the ID is correct and the assessment has been submitted.
                </p>
              </div>
            )}

            {preview.found && !preview.evaluated && (
              <div
                className="rounded-xl p-4 flex items-center gap-3"
                style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)" }}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, color: "#F59E0B" }}>
                  <path d="M8 1.5L14.5 13.5H1.5L8 1.5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  <path d="M8 6v3M8 11h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <div>
                  <p className="text-sm font-sans font-medium" style={{ color: "#FCD34D" }}>
                    Assessment found — not yet evaluated
                  </p>
                  <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.45)" }}>
                    You can link this assessment now. Classification details will appear once the questionnaire is completed.
                  </p>
                </div>
              </div>
            )}

            {preview.found && preview.evaluated && (
              <div
                className="rounded-xl p-4 space-y-3"
                style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.2)" }}
              >
                <div className="flex items-center gap-2">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, color: "#10B981" }}>
                    <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M5 8l2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <p className="text-sm font-sans font-semibold" style={{ color: "#6EE7B7" }}>
                    Assessment found with evaluation result
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {preview.role && (
                    <span
                      className="text-xs font-semibold font-sans px-2 py-0.5 rounded-full"
                      style={{
                        background: (RISK_COLOR[preview.role] ?? "#6B7280") + "22",
                        color: RISK_COLOR[preview.role] ?? "#6B7280",
                        border: `1px solid ${RISK_COLOR[preview.role] ?? "#6B7280"}44`,
                      }}
                    >
                      {preview.role}
                    </span>
                  )}
                  {preview.risk_category && (
                    <span
                      className="text-xs font-semibold font-sans px-2 py-0.5 rounded-full capitalize"
                      style={{
                        background: (RISK_TIER_COLOR[preview.risk_category] ?? "#6B7280") + "22",
                        color: RISK_TIER_COLOR[preview.risk_category] ?? "#6B7280",
                        border: `1px solid ${RISK_TIER_COLOR[preview.risk_category] ?? "#6B7280"}44`,
                      }}
                    >
                      {preview.risk_category} risk
                    </span>
                  )}
                  {preview.confidence !== undefined && (
                    <span
                      className="text-xs font-semibold font-sans px-2 py-0.5 rounded-full"
                      style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)" }}
                    >
                      {preview.confidence}% confidence
                    </span>
                  )}
                </div>
                {preview.explanation_summary && (
                  <p className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.5)" }}>
                    {preview.explanation_summary}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={handleLink}
            disabled={!canLink || linking}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-sans font-semibold"
            style={{
              background: canLink ? "#E8A838" : "rgba(255,255,255,0.07)",
              color: canLink ? "#0D1B2A" : "rgba(255,255,255,0.25)",
              cursor: canLink ? "pointer" : "default",
              border: "none",
            }}
          >
            {linking ? "Linking…" : "Link Assessment"}
          </button>
          {currentAssessmentId && (
            <button
              onClick={handleUnlink}
              disabled={linking}
              className="px-4 py-2.5 rounded-xl text-sm font-sans font-medium"
              style={{
                background: "transparent",
                color: "#EF4444",
                border: "1px solid rgba(239,68,68,0.3)",
              }}
            >
              Unlink
            </button>
          )}
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-sans font-medium"
            style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,255,255,0.1)" }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
