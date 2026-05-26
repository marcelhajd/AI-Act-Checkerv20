import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Logo } from "../components/Logo";
import { Footer } from "../components/Footer";
import { EvidenceSection } from "../components/EvidenceSection";
import { ReadinessSection } from "../components/ReadinessSection";
import { ActionPlanSection } from "../components/ActionPlanSection";
import { ClassificationSection } from "../components/ClassificationSection";
import { LinkAssessmentModal } from "../components/LinkAssessmentModal";
import type { AISystem, AISystemStatus, UpdateAISystemInput } from "../lib/api";
import * as api from "../lib/api";

const STATUS_OPTIONS: { value: AISystemStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "in_development", label: "In Development" },
  { value: "pilot", label: "Pilot" },
  { value: "in_production", label: "In Production" },
  { value: "deprecated", label: "Deprecated" },
];

const STATUS_COLORS: Record<AISystemStatus, { color: string; bg: string; border: string }> = {
  planned: { color: "#93C5FD", bg: "rgba(59,130,246,0.1)", border: "rgba(59,130,246,0.25)" },
  in_development: { color: "#FCD34D", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.25)" },
  pilot: { color: "#C4B5FD", bg: "rgba(139,92,246,0.1)", border: "rgba(139,92,246,0.25)" },
  in_production: { color: "#6EE7B7", bg: "rgba(16,185,129,0.1)", border: "rgba(16,185,129,0.25)" },
  deprecated: { color: "rgba(255,255,255,0.3)", bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.1)" },
};

const RISK_COLORS: Record<string, string> = {
  prohibited: "#DC2626",
  high: "#F59E0B",
  limited: "#3B82F6",
  minimal: "#10B981",
};

const NEXT_STEPS: Record<string, string[]> = {
  prohibited: [
    "Halt deployment immediately — seek immediate legal advice.",
    "Document the prohibited use case and rectify before any re-deployment.",
    "Engage your Data Protection Officer (DPO) and legal counsel.",
  ],
  high: [
    "Establish a conformity assessment process (Article 43).",
    "Complete technical documentation (Annex IV).",
    "Implement a risk management system (Article 9).",
    "Register the system in the EU AI Act database (Article 49).",
    "Appoint a human oversight responsible (Article 26).",
  ],
  limited: [
    "Implement transparency disclosures (Article 50).",
    "Inform users they are interacting with an AI system.",
    "If GPAI model: comply with Title V obligations.",
  ],
  minimal: [
    "No mandatory obligations — consider adopting a voluntary code of conduct.",
    "Document AI governance policy internally.",
    "Monitor regulatory developments for future obligation changes.",
  ],
};

interface Props {
  systemId: string;
  onBack: () => void;
  onLogout: () => void;
  onRequireReauth: () => void;
  onViewReport: () => void;
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.4)" }}>
        {label}
      </dt>
      <dd className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.8)" }}>
        {value || <span style={{ color: "rgba(255,255,255,0.25)" }}>—</span>}
      </dd>
    </div>
  );
}

export function SystemDetailPage({ systemId, onBack, onLogout, onRequireReauth, onViewReport }: Props) {
  const [system, setSystem] = useState<AISystem | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState<UpdateAISystemInput>({});
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [classificationRefreshToken, setClassificationRefreshToken] = useState(0);

  useEffect(() => {
    setLoading(true);
    api.getAISystem(systemId)
      .then((s) => {
        setSystem(s);
        setEditForm({
          name: s.name,
          owner: s.owner,
          description: s.description,
          status: s.status,
          next_review: s.next_review ?? undefined,
          obligations_note: s.obligations_note,
          review_trigger: s.review_trigger,
        });
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.message.includes("401")) {
          onRequireReauth();
        } else {
          toast.error("Could not load AI system.");
        }
      })
      .finally(() => setLoading(false));
  }, [systemId, onRequireReauth]);

  const handleSave = async () => {
    if (!system) return;
    setSaving(true);
    try {
      const updated = await api.updateAISystem(system.id, editForm);
      setSystem(updated);
      setEditing(false);
      toast.success("System updated");
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) {
        onRequireReauth();
      } else {
        toast.error("Could not save changes.");
      }
    } finally {
      setSaving(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 8,
    color: "#FFFFFF",
    padding: "8px 12px",
    fontSize: 14,
    fontFamily: "var(--font-sans, sans-serif)",
    outline: "none",
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#0D1B2A" }}>
        <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.35)" }}>Loading…</p>
      </div>
    );
  }

  if (!system) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#0D1B2A" }}>
        <div className="text-center">
          <p className="font-semibold font-sans mb-2" style={{ color: "rgba(255,255,255,0.7)" }}>System not found</p>
          <button onClick={onBack} className="text-sm font-sans" style={{ color: "#E8A838" }}>← Back to Inventory</button>
        </div>
      </div>
    );
  }

  const sc = STATUS_COLORS[system.status];
  const riskColor = RISK_COLORS[system.risk_tier] ?? "rgba(255,255,255,0.5)";
  const nextSteps = NEXT_STEPS[system.risk_tier] ?? NEXT_STEPS.minimal;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#0D1B2A" }}>
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 py-4"
        style={{ background: "#0D1B2A", borderBottom: "1px solid rgba(255,255,255,0.08)" }}
      >
        <Logo size="sm" />
        <div className="flex items-center gap-2">
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-sans font-medium"
            style={{
              background: "transparent",
              color: "rgba(255,255,255,0.4)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
            title="Sign out of workspace"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M5 2H2a1 1 0 00-1 1v8a1 1 0 001 1h3M9 10l3-3-3-3M12 7H5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Sign out
          </button>
          {!editing && (
            <>
              <button
                onClick={onViewReport}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium"
                style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.65)", border: "1px solid rgba(255,255,255,0.1)" }}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M8.5 1.5H3a1 1 0 00-1 1v9a1 1 0 001 1h8a1 1 0 001-1v-6M8.5 1.5L12 5M8.5 1.5V5H12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Report
              </button>
              <button
                onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium"
                style={{ background: "rgba(232,168,56,0.12)", color: "#E8A838", border: "1px solid rgba(232,168,56,0.3)" }}
              >
                Edit
              </button>
            </>
          )}
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium"
            style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.65)", border: "1px solid rgba(255,255,255,0.12)" }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M11 7H3M3 7L6 4M3 7L6 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Inventory
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-8 max-w-4xl mx-auto w-full space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4 flex-wrap">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span
                className="text-xs font-semibold font-sans px-2 py-0.5 rounded-full"
                style={{ background: sc.bg, border: `1px solid ${sc.border}`, color: sc.color }}
              >
                {STATUS_OPTIONS.find((o) => o.value === system.status)?.label ?? system.status}
              </span>
              {system.eu_nexus === "yes" && (
                <span
                  className="text-xs font-semibold font-sans px-2 py-0.5 rounded-full"
                  style={{ background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.25)", color: "#93C5FD" }}
                >
                  EU Nexus
                </span>
              )}
            </div>
            <h1 className="font-sans text-2xl sm:text-3xl font-bold" style={{ color: "#FFFFFF" }}>
              {system.name}
            </h1>
            {system.owner && (
              <p className="text-sm font-sans mt-1" style={{ color: "rgba(255,255,255,0.45)" }}>
                {system.owner}
              </p>
            )}
          </div>
        </div>

        {/* Classification result */}
        <div
          className="rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-4"
          style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
        >
          <div>
            <div className="text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>
              Role
            </div>
            <div className="text-sm font-semibold font-sans capitalize" style={{ color: "#FFFFFF" }}>
              {system.role || "—"}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>
              Risk Tier
            </div>
            <div className="text-sm font-semibold font-sans capitalize" style={{ color: riskColor }}>
              {system.risk_tier || "—"}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>
              EU Nexus
            </div>
            <div className="text-sm font-semibold font-sans capitalize" style={{ color: "#FFFFFF" }}>
              {system.eu_nexus}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>
              Obligations
            </div>
            <div className="text-sm font-semibold font-sans" style={{ color: system.obligations_assessed ? "#6EE7B7" : "#FCA5A5" }}>
              {system.obligations_assessed ? "Assessed" : "Pending"}
            </div>
          </div>
        </div>

        {/* Edit form or profile */}
        {editing ? (
          <div
            className="rounded-2xl p-6 space-y-4"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <h2 className="text-base font-bold font-sans" style={{ color: "#FFFFFF" }}>Edit System Profile</h2>

            <div>
              <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>Name</label>
              <input type="text" value={editForm.name ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} style={inputStyle} />
            </div>
            <div>
              <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>Owner / Team</label>
              <input type="text" value={editForm.owner ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, owner: e.target.value }))} style={inputStyle} />
            </div>
            <div>
              <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>Description</label>
              <textarea rows={3} value={editForm.description ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))} style={{ ...inputStyle, resize: "vertical" }} />
            </div>
            <div>
              <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>Status</label>
              <select value={editForm.status ?? system.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value as AISystemStatus }))} style={{ ...inputStyle, cursor: "pointer", colorScheme: "dark" }}>
                {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value} style={{ background: "#0F2035" }}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>Next Review Date</label>
              <input type="date" value={editForm.next_review ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, next_review: e.target.value || null }))} style={{ ...inputStyle, colorScheme: "dark" }} />
            </div>
            <div>
              <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>Review Trigger</label>
              <input type="text" placeholder="e.g. Significant change in training data" value={editForm.review_trigger ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, review_trigger: e.target.value }))} style={inputStyle} />
            </div>
            <div>
              <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>Obligations Note</label>
              <textarea rows={3} value={editForm.obligations_note ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, obligations_note: e.target.value }))} style={{ ...inputStyle, resize: "vertical" }} />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setEditing(false)}
                className="flex-1 px-4 py-3 rounded-xl text-sm font-sans font-semibold"
                style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.1)" }}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 px-4 py-3 rounded-xl text-sm font-sans font-semibold disabled:opacity-60"
                style={{ background: "#E8A838", color: "#0D1B2A" }}
              >
                {saving ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </div>
        ) : (
          <div
            className="rounded-2xl p-6"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <h2 className="text-base font-bold font-sans mb-5" style={{ color: "#FFFFFF" }}>System Profile</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Field label="Description" value={system.description} />
              <Field label="Legal Basis" value={system.legal_basis} />
              <Field label="Next Review" value={
                system.next_review
                  ? new Date(system.next_review).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
                  : null
              } />
              <Field label="Review Trigger" value={system.review_trigger} />
              <Field label="Created" value={new Date(system.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} />
              <Field label="Last Updated" value={new Date(system.updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} />
              {system.obligations_note && (
                <div className="sm:col-span-2">
                  <Field label="Obligations Note" value={system.obligations_note} />
                </div>
              )}
            </dl>
          </div>
        )}

        {/* Evidence gaps */}
        {system.risk_tier && (
          <div
            className="rounded-2xl p-6"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <h2 className="text-base font-bold font-sans mb-4" style={{ color: "#FFFFFF" }}>Recommended Next Steps</h2>
            <p className="text-sm font-sans mb-4" style={{ color: "rgba(255,255,255,0.45)" }}>
              Based on <span className="capitalize" style={{ color: riskColor }}>{system.risk_tier} risk</span> classification for a <span className="capitalize">{system.role || "system"}</span>:
            </p>
            <ol className="space-y-3">
              {nextSteps.map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span
                    className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold font-sans"
                    style={{ background: riskColor + "22", color: riskColor }}
                  >
                    {i + 1}
                  </span>
                  <span className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.7)" }}>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Classification */}
        <ClassificationSection
          aiSystemId={system.id}
          onRequireReauth={onRequireReauth}
          refreshToken={classificationRefreshToken}
        />

        {/* Evidence */}
        <EvidenceSection aiSystemId={system.id} onRequireReauth={onRequireReauth} />

        {/* Readiness */}
        <ReadinessSection aiSystemId={system.id} onRequireReauth={onRequireReauth} />

        {/* Action Plan */}
        <ActionPlanSection aiSystemId={system.id} onRequireReauth={onRequireReauth} />

        {/* Assessment link */}
        <div
          className="rounded-2xl p-4"
          style={{ background: "rgba(232,168,56,0.05)", border: "1px solid rgba(232,168,56,0.15)" }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ flexShrink: 0, color: "#E8A838" }}>
                <path d="M9 3H5a2 2 0 00-2 2v9a2 2 0 002 2h9a2 2 0 002-2v-4M14 2l2 2-7 7H7v-2l7-7z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div>
                <p className="text-sm font-semibold font-sans" style={{ color: "#E8A838" }}>Linked Assessment</p>
                {system.assessment_id ? (
                  <p className="text-xs font-sans font-mono mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
                    {system.assessment_id}
                  </p>
                ) : (
                  <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>
                    No assessment linked — classification details unavailable
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={() => setShowLinkModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans font-semibold flex-shrink-0"
              style={{ background: "rgba(232,168,56,0.15)", color: "#E8A838", border: "1px solid rgba(232,168,56,0.3)" }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M7.5 4.5L10 2M10 2H7.5M10 2v2.5M4.5 7.5L2 10M2 10h2.5M2 10V7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {system.assessment_id ? "Change" : "Link Assessment"}
            </button>
          </div>
        </div>

        {/* Link Assessment Modal */}
        {showLinkModal && (
          <LinkAssessmentModal
            aiSystemId={system.id}
            currentAssessmentId={system.assessment_id ?? null}
            onLinked={(newId) => {
              setSystem((prev) => prev ? { ...prev, assessment_id: newId || null } : prev);
              setClassificationRefreshToken((t) => t + 1);
              setShowLinkModal(false);
            }}
            onClose={() => setShowLinkModal(false)}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}
