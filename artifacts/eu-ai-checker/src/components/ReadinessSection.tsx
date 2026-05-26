import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import * as api from "../lib/api";
import { AREA_ARTICLE_REFS } from "../lib/api";
import type {
  ReadinessCheck,
  MaturityLevel,
  ReadinessDifficulty,
  ReadinessEvidenceStatus,
  ReadinessPriority,
  RequirementArea,
  UpdateReadinessInput,
  EvidenceItem,
  EvidenceType,
} from "../lib/api";

// ── Evidence → Area mapping ────────────────────────────────────────────────────
const EVIDENCE_TYPE_TO_AREA: Partial<Record<EvidenceType, RequirementArea>> = {
  risk_management_note: "RISK_MANAGEMENT_SYSTEM",
  data_governance_note: "DATA_AND_DATA_GOVERNANCE",
  human_oversight_process: "HUMAN_OVERSIGHT",
  technical_documentation: "TECHNICAL_DOCUMENTATION",
  logging_or_records: "RECORDS_LOGGING",
  post_market_monitoring: "POST_MARKET_MONITORING",
  incident_management: "SERIOUS_INCIDENT_MANAGEMENT",
};

// ── Score helpers ──────────────────────────────────────────────────────────────
function calcReadinessScore(checks: ReadinessCheck[]): {
  score: number;
  completed: number;
  inProgress: number;
  missing: number;
  notApplicable: number;
  criticalHighGaps: number;
} {
  let total = 0;
  let sum = 0;
  let completed = 0;
  let inProgress = 0;
  let missing = 0;
  let notApplicable = 0;
  let criticalHighGaps = 0;

  for (const c of checks) {
    const score = api.MATURITY_SCORE[c.maturity_level];
    if (score === null) {
      notApplicable++;
      continue;
    }
    total++;
    sum += score;
    if (score === 100) completed++;
    else if (score === 0) missing++;
    else inProgress++;

    if (score < 100 && (c.priority === "critical" || c.priority === "high")) {
      criticalHighGaps++;
    }
  }

  return {
    score: total > 0 ? Math.round(sum / total) : 0,
    completed,
    inProgress,
    missing,
    notApplicable,
    criticalHighGaps,
  };
}

// ── Priority config ────────────────────────────────────────────────────────────
const PRIORITY_CONFIG: Record<ReadinessPriority, { color: string; bg: string; border: string; label: string }> = {
  critical: { color: "#FCA5A5", bg: "rgba(239,68,68,0.1)", border: "rgba(239,68,68,0.25)", label: "Critical" },
  high: { color: "#FCD34D", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.25)", label: "High" },
  medium: { color: "#93C5FD", bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.2)", label: "Medium" },
  low: { color: "rgba(255,255,255,0.35)", bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.1)", label: "Low" },
};

const MATURITY_COLOR: Record<MaturityLevel, string> = {
  L1_NOT_DOCUMENTED_NOT_IMPLEMENTED: "#FCA5A5",
  L2_DOCUMENTATION_IN_PROGRESS: "#FCD34D",
  L3_DOCUMENTED_NOT_IMPLEMENTED: "#93C5FD",
  L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS: "#C4B5FD",
  L5_DOCUMENTED_IMPLEMENTED: "#6EE7B7",
  L6_IMPLEMENTED_NOT_DOCUMENTED: "#6EE7B7",
  NA_NOT_APPLICABLE: "rgba(255,255,255,0.25)",
};

// Short labels for badges
const MATURITY_SHORT: Record<MaturityLevel, string> = {
  L1_NOT_DOCUMENTED_NOT_IMPLEMENTED: "L1",
  L2_DOCUMENTATION_IN_PROGRESS: "L2",
  L3_DOCUMENTED_NOT_IMPLEMENTED: "L3",
  L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS: "L4",
  L5_DOCUMENTED_IMPLEMENTED: "L5",
  L6_IMPLEMENTED_NOT_DOCUMENTED: "L6",
  NA_NOT_APPLICABLE: "N/A",
};

const MATURITY_OPTIONS: MaturityLevel[] = [
  "L1_NOT_DOCUMENTED_NOT_IMPLEMENTED",
  "L2_DOCUMENTATION_IN_PROGRESS",
  "L3_DOCUMENTED_NOT_IMPLEMENTED",
  "L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS",
  "L5_DOCUMENTED_IMPLEMENTED",
  "L6_IMPLEMENTED_NOT_DOCUMENTED",
  "NA_NOT_APPLICABLE",
];

const PRIORITY_OPTIONS: ReadinessPriority[] = ["critical", "high", "medium", "low"];
const DIFFICULTY_OPTIONS: ReadinessDifficulty[] = ["high", "medium", "low"];
const EVIDENCE_STATUS_OPTIONS: ReadinessEvidenceStatus[] = ["none", "partial", "sufficient", "not_applicable"];

const EVIDENCE_STATUS_LABELS: Record<ReadinessEvidenceStatus, string> = {
  none: "None",
  partial: "Partial",
  sufficient: "Sufficient",
  not_applicable: "N/A",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "rgba(255,255,255,0.04)",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 8,
  color: "#FFFFFF",
  padding: "8px 12px",
  fontSize: 13,
  fontFamily: "var(--font-sans, sans-serif)",
  outline: "none",
};

// ── Score Ring ─────────────────────────────────────────────────────────────────
function ScoreRing({ score }: { score: number }) {
  const r = 28;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 75 ? "#6EE7B7" : score >= 40 ? "#FCD34D" : "#FCA5A5";

  return (
    <div className="relative flex items-center justify-center" style={{ width: 72, height: 72 }}>
      <svg width="72" height="72" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="36" cy="36" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
        <circle
          cx="36" cy="36" r={r} fill="none"
          stroke={color} strokeWidth="6"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.6s ease" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-lg font-bold font-sans" style={{ color, lineHeight: 1 }}>{score}</span>
        <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.35)" }}>%</span>
      </div>
    </div>
  );
}

// ── Edit form ─────────────────────────────────────────────────────────────────
interface EditFormProps {
  check: ReadinessCheck;
  onSave: (updated: ReadinessCheck) => void;
  onCancel: () => void;
}

function EditForm({ check, onSave, onCancel }: EditFormProps) {
  const [form, setForm] = useState<Required<UpdateReadinessInput>>({
    maturity_level: check.maturity_level,
    perceived_difficulty: check.perceived_difficulty,
    evidence_status: check.evidence_status,
    gap_description: check.gap_description,
    recommended_action: check.recommended_action,
    owner: check.owner,
    target_date: check.target_date,
    priority: check.priority,
  });
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.updateReadinessCheck(check.id, form);
      onSave(updated);
      toast.success("Readiness check updated");
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) {
        toast.error("Session expired. Please log in again.");
      } else {
        toast.error("Could not save readiness check.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 pt-3 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Maturity</label>
          <select value={form.maturity_level} onChange={(e) => set("maturity_level", e.target.value as MaturityLevel)}
            style={{ ...inputStyle, cursor: "pointer", colorScheme: "dark" }}>
            {MATURITY_OPTIONS.map((m) => (
              <option key={m} value={m} style={{ background: "#0F2035" }}>{MATURITY_SHORT[m]} — {api.MATURITY_LABELS[m].split(" — ")[1]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Priority</label>
          <select value={form.priority} onChange={(e) => set("priority", e.target.value as ReadinessPriority)}
            style={{ ...inputStyle, cursor: "pointer", colorScheme: "dark" }}>
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p} style={{ background: "#0F2035" }}>{PRIORITY_CONFIG[p].label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Evidence</label>
          <select value={form.evidence_status} onChange={(e) => set("evidence_status", e.target.value as ReadinessEvidenceStatus)}
            style={{ ...inputStyle, cursor: "pointer", colorScheme: "dark" }}>
            {EVIDENCE_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s} style={{ background: "#0F2035" }}>{EVIDENCE_STATUS_LABELS[s]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Difficulty</label>
          <select value={form.perceived_difficulty ?? ""} onChange={(e) => set("perceived_difficulty", (e.target.value || null) as ReadinessDifficulty | null)}
            style={{ ...inputStyle, cursor: "pointer", colorScheme: "dark" }}>
            <option value="" style={{ background: "#0F2035" }}>—</option>
            {DIFFICULTY_OPTIONS.map((d) => (
              <option key={d} value={d} style={{ background: "#0F2035" }} className="capitalize">{d.charAt(0).toUpperCase() + d.slice(1)}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Owner</label>
          <input type="text" value={form.owner} onChange={(e) => set("owner", e.target.value)}
            placeholder="e.g. Legal Team" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Target Date</label>
          <input type="date" value={form.target_date ?? ""} onChange={(e) => set("target_date", e.target.value || null)}
            style={{ ...inputStyle, colorScheme: "dark" }} />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Gap Description</label>
        <textarea rows={2} value={form.gap_description} onChange={(e) => set("gap_description", e.target.value)}
          placeholder="Describe the gap or current status" style={{ ...inputStyle, resize: "vertical" }} />
      </div>

      <div>
        <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Recommended Action</label>
        <textarea rows={2} value={form.recommended_action} onChange={(e) => set("recommended_action", e.target.value)}
          placeholder="What action is needed to close this gap?" style={{ ...inputStyle, resize: "vertical" }} />
      </div>

      <div className="flex gap-2 pt-1">
        <button onClick={onCancel}
          className="flex-1 px-3 py-2 rounded-lg text-xs font-sans font-semibold"
          style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.1)" }}>
          Cancel
        </button>
        <button onClick={handleSave} disabled={saving}
          className="flex-1 px-3 py-2 rounded-lg text-xs font-sans font-semibold disabled:opacity-60"
          style={{ background: "#E8A838", color: "#0D1B2A" }}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}

// ── Readiness card ─────────────────────────────────────────────────────────────
interface CheckCardProps {
  check: ReadinessCheck;
  evidenceCount: number;
  onUpdate: (updated: ReadinessCheck) => void;
}

function CheckCard({ check, evidenceCount, onUpdate }: CheckCardProps) {
  const [expanded, setExpanded] = useState(false);
  const score = api.MATURITY_SCORE[check.maturity_level];
  const matColor = MATURITY_COLOR[check.maturity_level];
  const pc = PRIORITY_CONFIG[check.priority];
  const isNA = check.maturity_level === "NA_NOT_APPLICABLE";

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}
    >
      <button
        className="w-full text-left px-4 py-3 flex items-center gap-3"
        onClick={() => setExpanded((x) => !x)}
      >
        {/* Maturity badge */}
        <span
          className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-sans"
          style={{ background: matColor + "18", color: matColor, border: `1px solid ${matColor}33` }}
        >
          {MATURITY_SHORT[check.maturity_level]}
        </span>

        {/* Area label */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold font-sans" style={{ color: isNA ? "rgba(255,255,255,0.35)" : "#FFFFFF" }}>
              {api.REQUIREMENT_AREA_LABELS[check.requirement_area]}
            </span>
            {/* Priority badge */}
            <span
              className="text-xs font-semibold font-sans px-1.5 py-0.5 rounded-full"
              style={{ color: pc.color, background: pc.bg, border: `1px solid ${pc.border}` }}
            >
              {pc.label}
            </span>
            {/* Article reference chips */}
            {AREA_ARTICLE_REFS[check.requirement_area].articles.map((art) => (
              <span
                key={art}
                className="text-xs font-sans px-1.5 py-0.5 rounded-full"
                style={{ color: "#93C5FD", background: "rgba(59,130,246,0.07)", border: "1px solid rgba(59,130,246,0.18)" }}
              >
                {art}
              </span>
            ))}
            {/* Evidence count */}
            {evidenceCount > 0 && (
              <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.35)" }}>
                {evidenceCount} evidence
              </span>
            )}
          </div>
          {/* Score bar */}
          {!isNA && (
            <div className="flex items-center gap-2 mt-1.5">
              <div className="flex-1 h-1 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                <div
                  className="h-1 rounded-full"
                  style={{ width: `${score ?? 0}%`, background: matColor, transition: "width 0.4s ease" }}
                />
              </div>
              <span className="text-xs font-mono font-semibold flex-shrink-0" style={{ color: matColor, minWidth: 28 }}>
                {score}%
              </span>
            </div>
          )}
        </div>

        {/* Expand chevron */}
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{
          flexShrink: 0,
          color: "rgba(255,255,255,0.25)",
          transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
          transition: "transform 0.2s ease",
        }}>
          <path d="M3 5l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {expanded && (
        <div className="px-4 pb-4">
          {/* Gap description preview */}
          {check.gap_description && !expanded && (
            <p className="text-xs font-sans mb-2" style={{ color: "rgba(255,255,255,0.4)" }}>
              {check.gap_description}
            </p>
          )}
          <EditForm
            check={check}
            onSave={(updated) => {
              onUpdate(updated);
              setExpanded(false);
            }}
            onCancel={() => setExpanded(false)}
          />
        </div>
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
interface Props {
  aiSystemId: string;
  onRequireReauth: () => void;
}

export function ReadinessSection({ aiSystemId, onRequireReauth }: Props) {
  const [checks, setChecks] = useState<ReadinessCheck[]>([]);
  const [evidenceItems, setEvidenceItems] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [bootstrapping, setBootstrapping] = useState(false);

  // Evidence count per area
  const evidenceCountByArea = (() => {
    const counts: Partial<Record<RequirementArea, number>> = {};
    for (const item of evidenceItems) {
      const area = EVIDENCE_TYPE_TO_AREA[item.evidence_type];
      if (area) counts[area] = (counts[area] ?? 0) + 1;
    }
    return counts;
  })();

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.listReadinessChecks(aiSystemId),
      api.listEvidence(aiSystemId),
    ])
      .then(([readinessRes, evidenceRes]) => {
        setChecks(readinessRes.checks);
        setEvidenceItems(evidenceRes.items);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.message.includes("401")) {
          onRequireReauth();
        } else {
          toast.error("Could not load readiness data.");
        }
      })
      .finally(() => setLoading(false));
  }, [aiSystemId, onRequireReauth]);

  useEffect(() => { load(); }, [load]);

  const handleBootstrap = async () => {
    setBootstrapping(true);
    try {
      const res = await api.bootstrapReadiness(aiSystemId);
      setChecks(res.checks);
      toast.success("Readiness assessment initialised — 12 areas ready");
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) {
        onRequireReauth();
      } else {
        toast.error("Could not initialise readiness assessment.");
      }
    } finally {
      setBootstrapping(false);
    }
  };

  const handleUpdate = (updated: ReadinessCheck) => {
    setChecks((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const { score, completed, inProgress, missing, notApplicable, criticalHighGaps } =
    calcReadinessScore(checks);

  return (
    <div
      className="rounded-2xl p-6 space-y-5"
      style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-base font-bold font-sans" style={{ color: "#FFFFFF" }}>AI Act Readiness</h2>
          <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
            12 EU AI Act requirement areas
          </p>
          <p className="text-xs font-sans mt-1" style={{ color: "rgba(255,255,255,0.2)" }}>
            Article references are a compliance aid — verify against current AI Act text.
          </p>
        </div>
        {checks.length > 0 && (
          <div className="flex items-center gap-6">
            <ScoreRing score={score} />
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: "#6EE7B7" }} />
                <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.55)" }}>
                  {completed} completed
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: "#C4B5FD" }} />
                <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.55)" }}>
                  {inProgress} in progress
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: "#FCA5A5" }} />
                <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.55)" }}>
                  {missing} missing
                </span>
              </div>
              {notApplicable > 0 && (
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: "rgba(255,255,255,0.15)" }} />
                  <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.35)" }}>
                    {notApplicable} N/A
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Critical/High gap alert */}
      {checks.length > 0 && criticalHighGaps > 0 && (
        <div
          className="flex items-center gap-3 rounded-xl px-4 py-3"
          style={{ background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.18)" }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, color: "#FCA5A5" }}>
            <path d="M8 5v4M8 11h.01M2 14h12L8 2 2 14z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="text-xs font-sans" style={{ color: "#FCA5A5" }}>
            <strong>{criticalHighGaps}</strong> critical or high-priority gap{criticalHighGaps !== 1 ? "s" : ""} require attention
          </p>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <p className="text-sm font-sans text-center py-6" style={{ color: "rgba(255,255,255,0.25)" }}>
          Loading readiness data…
        </p>
      ) : checks.length === 0 ? (
        /* Empty state — bootstrap CTA */
        <div className="text-center py-8 space-y-4">
          <div>
            <p className="text-sm font-sans font-semibold mb-1" style={{ color: "rgba(255,255,255,0.6)" }}>
              No readiness assessment yet
            </p>
            <p className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.3)" }}>
              Initialize to create a self-assessment across all 12 EU AI Act requirement areas.
            </p>
          </div>
          <button
            onClick={handleBootstrap}
            disabled={bootstrapping}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-sans font-semibold disabled:opacity-60"
            style={{ background: "#E8A838", color: "#0D1B2A" }}
          >
            {bootstrapping ? (
              "Initialising…"
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                Initialize Readiness Assessment
              </>
            )}
          </button>
        </div>
      ) : (
        /* Check cards */
        <div className="space-y-2">
          {checks.map((check) => (
            <CheckCard
              key={check.id}
              check={check}
              evidenceCount={evidenceCountByArea[check.requirement_area] ?? 0}
              onUpdate={handleUpdate}
            />
          ))}
        </div>
      )}
    </div>
  );
}
