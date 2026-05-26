import { useState } from "react";
import type { EvaluationResult } from "../types";
import type { AISystemStatus, EUNexus, CreateAISystemInput } from "../lib/api";

const STATUS_OPTIONS: { value: AISystemStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "in_development", label: "In Development" },
  { value: "pilot", label: "Pilot" },
  { value: "in_production", label: "In Production" },
  { value: "deprecated", label: "Deprecated" },
];

const NEXUS_OPTIONS: { value: EUNexus; label: string }[] = [
  { value: "yes", label: "Yes — system is used/deployed in the EU" },
  { value: "no", label: "No — no EU nexus" },
  { value: "uncertain", label: "Uncertain" },
];

interface Props {
  result: EvaluationResult;
  assessmentId: string | null;
  onConfirm: (input: CreateAISystemInput) => Promise<void>;
  onClose: () => void;
}

export function SaveSystemModal({ result, assessmentId, onConfirm, onClose }: Props) {
  const [name, setName] = useState(result.intake.company_name ? `${result.intake.company_name} AI System` : "");
  const [owner, setOwner] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<AISystemStatus>("planned");
  const [euNexus, setEuNexus] = useState<EUNexus>("uncertain");
  const [nextReview, setNextReview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError("System name is required."); return; }
    setSaving(true);
    setError(null);
    try {
      await onConfirm({
        name: name.trim(),
        owner: owner.trim(),
        description: description.trim(),
        status,
        eu_nexus: euNexus,
        role: result.role,
        risk_tier: result.risk_category,
        legal_basis: result.triggered_rules.map((r) => r.article_ref).filter(Boolean).join("; "),
        assessment_id: assessmentId ?? undefined,
        obligations_assessed: result.triggered_rules.length > 0,
        obligations_note: result.explanation_summary.slice(0, 500),
        next_review: nextReview || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed. Please try again.");
      setSaving(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 8,
    color: "#FFFFFF",
    padding: "10px 12px",
    fontSize: 14,
    fontFamily: "var(--font-sans, sans-serif)",
    outline: "none",
  };
  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 12,
    fontWeight: 600,
    fontFamily: "var(--font-sans, sans-serif)",
    color: "rgba(255,255,255,0.5)",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden"
        style={{ background: "#0F2035", border: "1px solid rgba(255,255,255,0.1)", maxHeight: "90vh", overflowY: "auto" }}
      >
        <div className="px-6 py-5" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold font-sans" style={{ color: "#FFFFFF" }}>
                Save as AI System
              </h2>
              <p className="text-sm font-sans mt-1" style={{ color: "rgba(255,255,255,0.45)" }}>
                Add this assessment to your AI System Inventory
              </p>
            </div>
            <button
              onClick={onClose}
              className="flex-shrink-0 p-1.5 rounded-lg"
              style={{ color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.06)" }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <div
            className="mt-4 rounded-xl p-3 flex items-center gap-3 text-sm font-sans"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <div
              className="flex-shrink-0 w-2 h-2 rounded-full"
              style={{
                background: result.risk_category === "prohibited" ? "#DC2626"
                  : result.risk_category === "high" ? "#F59E0B"
                  : result.risk_category === "limited" ? "#3B82F6"
                  : "#10B981",
              }}
            />
            <span style={{ color: "rgba(255,255,255,0.7)" }}>
              {result.role} · {result.risk_category} risk · {result.confidence}% confidence
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          <div>
            <label style={labelStyle}>System name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Customer Churn Predictor"
              style={inputStyle}
              autoFocus
            />
          </div>

          <div>
            <label style={labelStyle}>Owner / Team</label>
            <input
              type="text"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="e.g. Data Science Team"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Short description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of what this AI system does…"
              rows={3}
              style={{ ...inputStyle, resize: "vertical" }}
            />
          </div>

          <div>
            <label style={labelStyle}>Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AISystemStatus)}
              style={{ ...inputStyle, cursor: "pointer" }}
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value} style={{ background: "#0F2035" }}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle}>EU Nexus</label>
            <select
              value={euNexus}
              onChange={(e) => setEuNexus(e.target.value as EUNexus)}
              style={{ ...inputStyle, cursor: "pointer" }}
            >
              {NEXUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value} style={{ background: "#0F2035" }}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle}>Next review date</label>
            <input
              type="date"
              value={nextReview}
              onChange={(e) => setNextReview(e.target.value)}
              style={{ ...inputStyle, colorScheme: "dark" }}
            />
          </div>

          {error && (
            <p className="text-sm font-sans" style={{ color: "#FCA5A5" }}>{error}</p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 rounded-xl text-sm font-sans font-semibold transition-all"
              style={{
                background: "rgba(255,255,255,0.05)",
                color: "rgba(255,255,255,0.6)",
                border: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-3 rounded-xl text-sm font-sans font-semibold transition-all disabled:opacity-60"
              style={{
                background: "#E8A838",
                color: "#0D1B2A",
              }}
            >
              {saving ? "Saving…" : "Save to Inventory"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
