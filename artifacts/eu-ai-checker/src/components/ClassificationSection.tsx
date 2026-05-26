import { useState, useEffect } from "react";
import * as api from "../lib/api";
import type { RequirementArea, MaturityLevel, ReadinessCheck } from "../lib/api";

const PRIORITY_COLOR: Record<string, string> = {
  P1: "#DC2626",
  P2: "#D97706",
  P3: "#6B7280",
};

const RISK_COLOR: Record<string, string> = {
  prohibited: "#DC2626",
  high: "#D97706",
  limited: "#2563EB",
  minimal: "#059669",
  unknown: "#6B7280",
};

const GAP_STATUS_LABEL: Record<string, string> = {
  not_started: "Not Started",
  partial: "Partial",
  implemented: "Implemented",
};

// ── Task 5: Gap status bridge ─────────────────────────────────────────────────
// Build a reverse map from article reference strings → RequirementArea.
const ARTICLE_TO_AREA: Record<string, RequirementArea> = {};
for (const [area, { articles }] of Object.entries(api.AREA_ARTICLE_REFS)) {
  for (const art of articles) {
    // Normalise "Art. 9" → "Art. 9" (the key we'll match against)
    ARTICLE_TO_AREA[art] = area as RequirementArea;
  }
}

/** Parse "Art. 9 (risk management)" → ["Art. 9"] */
function parseArticles(stub: string): string[] {
  const matches = stub.match(/Art\.\s*\d+/g) ?? [];
  return matches.map((s) => s.replace(/\s+/, " "));
}

interface InferredStatus {
  label: string;
  color: string;
}

function inferGapStatus(
  legalBasisStub: string,
  readinessByArea: Map<RequirementArea, MaturityLevel>
): InferredStatus | null {
  const articles = parseArticles(legalBasisStub);
  for (const art of articles) {
    const area = ARTICLE_TO_AREA[art];
    if (area) {
      const maturity = readinessByArea.get(area);
      if (maturity) {
        if (maturity === "L5_DOCUMENTED_IMPLEMENTED") {
          return { label: "Covered", color: "#10B981" };
        }
        if (
          maturity === "L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS" ||
          maturity === "L3_DOCUMENTED_NOT_IMPLEMENTED" ||
          maturity === "L6_IMPLEMENTED_NOT_DOCUMENTED"
        ) {
          return { label: "In Progress", color: "#F59E0B" };
        }
        if (
          maturity === "L2_DOCUMENTATION_IN_PROGRESS" ||
          maturity === "L1_NOT_DOCUMENTED_NOT_IMPLEMENTED"
        ) {
          return { label: "Open", color: "#EF4444" };
        }
        if (maturity === "NA_NOT_APPLICABLE") {
          return { label: "Not Applicable", color: "#6B7280" };
        }
      }
    }
  }
  return null;
}

function Pill({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span style={{
      display: "inline-block", padding: "2px 8px", borderRadius: 20,
      fontSize: 11, fontWeight: 700, fontFamily: "sans-serif",
      color, background: bg, border: `1px solid ${color}22`,
    }}>
      {label}
    </span>
  );
}

interface Props {
  aiSystemId: string;
  onRequireReauth: () => void;
  refreshToken?: number;
}

export function ClassificationSection({ aiSystemId, onRequireReauth, refreshToken }: Props) {
  const [open, setOpen]   = useState(false);
  const [cl, setCl]       = useState<api.ClassificationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [readinessByArea, setReadinessByArea] = useState<Map<RequirementArea, MaturityLevel>>(new Map());

  useEffect(() => {
    setLoading(true);
    setError(null);
    api.getClassification(aiSystemId)
      .then(setCl)
      .catch((err: unknown) => {
        if (err instanceof Error && err.message === "unauthorized") {
          onRequireReauth();
        } else {
          setError(err instanceof Error ? err.message : "Failed to load classification");
        }
      })
      .finally(() => setLoading(false));
  }, [aiSystemId, refreshToken]);

  // Fetch readiness checks when classified, to power the gap status bridge
  useEffect(() => {
    if (!cl?.classified) {
      setReadinessByArea(new Map());
      return;
    }
    api.listReadinessChecks(aiSystemId)
      .then((resp) => {
        const map = new Map<RequirementArea, MaturityLevel>();
        for (const check of resp.checks as ReadinessCheck[]) {
          map.set(check.requirement_area, check.maturity_level);
        }
        setReadinessByArea(map);
      })
      .catch(() => {
        // Non-fatal: bridge just won't show inferred statuses
        setReadinessByArea(new Map());
      });
  }, [aiSystemId, cl?.classified, refreshToken]);

  const rules = cl?.triggered_rules ?? [];
  const gaps  = cl?.gaps ?? [];
  const hasReadiness = readinessByArea.size > 0;

  return (
    <div
      className="rounded-2xl"
      style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)", overflow: "hidden" }}
    >
      {/* Header */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between p-5"
        style={{ background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
      >
        <div className="flex items-center gap-3">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ color: "#E8A838", flexShrink: 0 }}>
            <path d="M9 1l2.06 5.9H17l-4.97 3.61 1.9 5.9L9 13.77l-4.93 2.74 1.9-5.9L1 7.9h5.94L9 1z"
              stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          <span className="text-sm font-semibold font-sans" style={{ color: "rgba(255,255,255,0.9)" }}>
            Classification Result
          </span>
          {cl?.classified && cl.risk_category && (
            <Pill
              label={(cl.risk_category.charAt(0).toUpperCase() + cl.risk_category.slice(1)) + " Risk"}
              color={RISK_COLOR[cl.risk_category] ?? "#6B7280"}
              bg={(RISK_COLOR[cl.risk_category] ?? "#6B7280") + "18"}
            />
          )}
          {cl?.classified && cl.confidence !== undefined && (
            <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
              {cl.confidence}% confidence
            </span>
          )}
          {!cl?.classified && !loading && (
            <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.3)" }}>
              No linked assessment
            </span>
          )}
        </div>
        <svg
          width="16" height="16" viewBox="0 0 16 16" fill="none"
          style={{ color: "rgba(255,255,255,0.3)", transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s", flexShrink: 0 }}
        >
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Body */}
      {open && (
        <div style={{ padding: "0 20px 20px" }}>
          {loading && (
            <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.3)" }}>Loading…</p>
          )}
          {error && (
            <p className="text-sm font-sans" style={{ color: "#FCA5A5" }}>{error}</p>
          )}

          {!loading && !error && !cl?.classified && (
            <div
              className="rounded-xl p-4"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
            >
              <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.45)" }}>
                No linked classification details are available for this AI system.
                Link an assessment in the system profile to see the classification result here.
              </p>
            </div>
          )}

          {!loading && !error && cl?.classified && (
            <>
              {/* Metric row */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 18 }}>
                {[
                  { label: "Role", value: cl.role ? cl.role.charAt(0).toUpperCase() + cl.role.slice(1) : "—" },
                  { label: "Risk Category", value: cl.risk_category ? cl.risk_category.charAt(0).toUpperCase() + cl.risk_category.slice(1) : "—" },
                  { label: "Confidence", value: cl.confidence !== undefined ? `${cl.confidence}%` : "—" },
                ].map(({ label, value }) => (
                  <div
                    key={label}
                    className="rounded-xl p-3 flex flex-col gap-1"
                    style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}
                  >
                    <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>{label}</span>
                    <span className="text-sm font-semibold font-sans" style={{ color: "rgba(255,255,255,0.85)" }}>{value}</span>
                  </div>
                ))}
              </div>

              {/* Explanation summary */}
              {cl.explanation_summary && (
                <div
                  className="rounded-xl p-4 mb-4"
                  style={{ background: "rgba(232,168,56,0.05)", border: "1px solid rgba(232,168,56,0.12)" }}
                >
                  <p className="text-xs font-semibold font-sans mb-1" style={{ color: "#E8A838" }}>
                    Explanation Summary
                  </p>
                  <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.65)", lineHeight: 1.6 }}>
                    {cl.explanation_summary}
                  </p>
                </div>
              )}

              {/* Triggered rules */}
              {rules.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-semibold font-sans mb-2" style={{ color: "rgba(255,255,255,0.5)" }}>
                    Triggered Rules ({rules.length})
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {rules.map((r, i) => (
                      <div
                        key={i}
                        className="rounded-xl p-3 flex items-start gap-3"
                        style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
                      >
                        <span style={{
                          flexShrink: 0, fontSize: 10, fontWeight: 700, fontFamily: "sans-serif",
                          padding: "2px 7px", borderRadius: 20,
                          background: "rgba(37,99,235,0.15)", color: "#60A5FA",
                          border: "1px solid rgba(37,99,235,0.25)", whiteSpace: "nowrap",
                        }}>
                          {r.article_ref}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.7)", lineHeight: 1.5 }}>
                            {r.description}
                          </p>
                          {r.outcome && (
                            <p className="text-xs font-sans mt-1" style={{ color: "rgba(255,255,255,0.35)" }}>
                              → {r.outcome}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Gap controls */}
              {gaps.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold font-sans" style={{ color: "rgba(255,255,255,0.5)" }}>
                      Compliance Gaps ({gaps.length})
                    </p>
                    {hasReadiness && (
                      <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.25)" }}>
                        Progress inferred from readiness assessment
                      </span>
                    )}
                  </div>
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                      <thead>
                        <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                          {["Control", "Priority", "Legal Basis", "Status"].map((h) => (
                            <th key={h} style={{ padding: "6px 8px", textAlign: "left", color: "rgba(255,255,255,0.35)", fontWeight: 600, fontFamily: "sans-serif", whiteSpace: "nowrap" }}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {gaps.map((g) => {
                          const inferred = hasReadiness ? inferGapStatus(g.legal_basis_stub, readinessByArea) : null;
                          return (
                            <tr key={g.control_id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              <td style={{ padding: "7px 8px", color: "rgba(255,255,255,0.75)", fontFamily: "sans-serif" }}>{g.title}</td>
                              <td style={{ padding: "7px 8px", whiteSpace: "nowrap" }}>
                                <Pill label={g.priority} color={PRIORITY_COLOR[g.priority] ?? "#6B7280"} bg={(PRIORITY_COLOR[g.priority] ?? "#6B7280") + "18"} />
                              </td>
                              <td style={{ padding: "7px 8px", color: "rgba(255,255,255,0.4)", fontFamily: "sans-serif", fontSize: 11 }}>{g.legal_basis_stub || "—"}</td>
                              <td style={{ padding: "7px 8px", fontFamily: "sans-serif" }}>
                                {inferred ? (
                                  <span style={{ color: inferred.color, fontWeight: 600 }}>{inferred.label}</span>
                                ) : (
                                  <span style={{ color: "rgba(255,255,255,0.4)" }}>
                                    {GAP_STATUS_LABEL[g.status] ?? g.status}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {rules.length === 0 && gaps.length === 0 && (
                <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.3)" }}>
                  No triggered rules or compliance gaps found for this classification.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
