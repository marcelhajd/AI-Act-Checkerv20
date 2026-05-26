import { useState, useEffect } from "react";
import * as api from "../lib/api";
import type {
  AISystem,
  ReadinessCheck,
  EvidenceItem,
  ActionItem,
  RequirementArea,
  ClassificationResult,
  ClassificationTriggeredRule,
  ClassificationGap,
} from "../lib/api";

// ── Constants ──────────────────────────────────────────────────────────────────

const MATURITY_SHORT: Record<api.MaturityLevel, string> = {
  L1_NOT_DOCUMENTED_NOT_IMPLEMENTED: "L1 — Not documented / not implemented",
  L2_DOCUMENTATION_IN_PROGRESS: "L2 — Documentation in progress",
  L3_DOCUMENTED_NOT_IMPLEMENTED: "L3 — Documented, not implemented",
  L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS: "L4 — Implementation in progress",
  L5_DOCUMENTED_IMPLEMENTED: "L5 — Documented & implemented",
  L6_IMPLEMENTED_NOT_DOCUMENTED: "L6 — Implemented, not documented",
  NA_NOT_APPLICABLE: "N/A — Not applicable",
};

const RISK_COLORS_PRINT: Record<string, string> = {
  prohibited: "#DC2626",
  high: "#D97706",
  limited: "#2563EB",
  minimal: "#059669",
};

const STATUS_LABELS: Record<api.AISystemStatus, string> = {
  planned: "Planned",
  in_development: "In Development",
  pilot: "Pilot",
  in_production: "In Production",
  deprecated: "Deprecated",
};

const EVIDENCE_STATUS_LABELS: Record<api.ReadinessEvidenceStatus, string> = {
  none: "None",
  partial: "Partial",
  sufficient: "Sufficient",
  not_applicable: "N/A",
};

const EV_STATUS_LABELS: Record<api.EvidenceStatus, string> = {
  missing: "Missing",
  planned: "Planned",
  collected: "Collected",
  reviewed: "Reviewed",
  accepted: "Accepted",
  not_applicable: "N/A",
};

function fmtDate(d: string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// ── Score helpers ──────────────────────────────────────────────────────────────

function calcReadinessScore(checks: ReadinessCheck[]) {
  let total = 0;
  let sum = 0;
  let completed = 0;
  let inProgress = 0;
  let missing = 0;
  let notApplicable = 0;

  for (const c of checks) {
    const score = api.MATURITY_SCORE[c.maturity_level];
    if (score === null) { notApplicable++; continue; }
    total++;
    sum += score;
    if (score === 100) completed++;
    else if (score === 0) missing++;
    else inProgress++;
  }

  return {
    score: total > 0 ? Math.round(sum / total) : 0,
    completed,
    inProgress,
    missing,
    notApplicable,
    total,
  };
}

// ── Print CSS (injected as a <style> element) ─────────────────────────────────

const PRINT_STYLE = `
  @media print {
    .no-print { display: none !important; }
    body { background: white !important; }
    .report-root { padding: 0 !important; background: white !important; }
    .report-page { box-shadow: none !important; border: none !important; }
    .section-break { page-break-before: always; }
    a { color: inherit !important; text-decoration: none !important; }
  }
  @page {
    margin: 16mm 14mm;
    size: A4 portrait;
  }
`;

// ── Sub-components ─────────────────────────────────────────────────────────────

function SectionHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 16, borderBottom: "2px solid #E8A838", paddingBottom: 8 }}>
      <h2 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#0D1B2A", letterSpacing: "0.02em" }}>{title}</h2>
      {subtitle && <p style={{ margin: "4px 0 0", fontSize: 11, color: "#6B7280" }}>{subtitle}</p>}
    </div>
  );
}

function KV({ label, value, color }: { label: string; value: React.ReactNode; color?: string }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <span style={{ fontSize: 10, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</span>
      <div style={{ fontSize: 12, color: color ?? "#111827", marginTop: 2 }}>{value ?? "—"}</div>
    </div>
  );
}

function Chip({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span style={{
      display: "inline-block", fontSize: 10, fontWeight: 700, color,
      background: bg, borderRadius: 999, padding: "2px 8px",
      marginRight: 4, border: `1px solid ${color}40`,
    }}>
      {label}
    </span>
  );
}

// ── Section 1 — Cover ─────────────────────────────────────────────────────────

function CoverSection({ system }: { system: AISystem }) {
  const riskColor = RISK_COLORS_PRINT[system.risk_tier ?? ""] ?? "#6B7280";

  return (
    <div style={{
      background: "#0D1B2A",
      color: "#FFFFFF",
      padding: "48px 40px",
      borderRadius: 12,
      marginBottom: 32,
      pageBreakInside: "avoid",
    }}>
      {/* Logo row */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 40 }}>
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <rect width="32" height="32" rx="8" fill="#E8A838" />
          <path d="M9 23L16 9l7 14H9z" fill="#0D1B2A" />
        </svg>
        <span style={{ fontSize: 14, fontWeight: 700, color: "#E8A838", letterSpacing: "0.04em" }}>LexRatio</span>
        <span style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", marginLeft: 4 }}>AI Act Compliance</span>
      </div>

      <h1 style={{ margin: "0 0 8px", fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em" }}>
        AI Act Readiness Report
      </h1>
      <div style={{ fontSize: 16, color: "rgba(255,255,255,0.7)", marginBottom: 32 }}>
        {system.name}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 32px" }}>
        {[
          ["Owner", system.owner || "—"],
          ["Status", system.status ? STATUS_LABELS[system.status] : "—"],
          ["Risk Tier", system.risk_tier?.toUpperCase() ?? "—"],
          ["Date Generated", fmtDate(new Date().toISOString())],
        ].map(([label, value]) => (
          <div key={label}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>
              {label}
            </div>
            <div style={{ fontSize: 13, color: label === "Risk Tier" ? riskColor : "rgba(255,255,255,0.9)", fontWeight: 600 }}>
              {value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Section 2 — Executive Summary ─────────────────────────────────────────────

interface ExecSummaryProps {
  system: AISystem;
  checks: ReadinessCheck[];
  evidence: EvidenceItem[];
  actions: ActionItem[];
}

function ExecSummary({ system, checks, evidence, actions }: ExecSummaryProps) {
  const riskScore = calcReadinessScore(checks);
  const openActions   = actions.filter((a) => a.status === "open").length;
  const highCritical  = actions.filter((a) => a.status !== "completed" && a.status !== "cancelled" && (a.priority === "high" || a.priority === "critical")).length;
  const overdueCount  = actions.filter((a) => {
    if (!a.due_date) return false;
    if (a.status === "completed" || a.status === "cancelled") return false;
    return new Date(a.due_date) < new Date();
  }).length;
  const riskColor = RISK_COLORS_PRINT[system.risk_tier ?? ""] ?? "#6B7280";

  const metrics = [
    { label: "Risk Tier",         value: system.risk_tier?.charAt(0).toUpperCase() ?? "—" + (system.risk_tier?.slice(1) ?? ""), color: riskColor },
    { label: "EU Nexus",          value: system.eu_nexus === "yes" ? "In Scope" : system.eu_nexus === "no" ? "Out of Scope" : "Uncertain", color: "#111827" },
    { label: "Readiness Score",   value: checks.length > 0 ? `${riskScore.score}%` : "Not assessed", color: riskScore.score >= 75 ? "#059669" : riskScore.score >= 40 ? "#D97706" : "#DC2626" },
    { label: "Open Actions",      value: String(openActions),   color: openActions > 0 ? "#D97706" : "#059669" },
    { label: "High/Critical Actions", value: String(highCritical), color: highCritical > 0 ? "#DC2626" : "#059669" },
    { label: "Evidence Items",    value: String(evidence.length), color: "#111827" },
    { label: "Overdue Actions",   value: String(overdueCount),  color: overdueCount > 0 ? "#DC2626" : "#059669" },
    { label: "Role",              value: system.role ?? "—",    color: "#111827" },
  ];

  return (
    <div style={{ marginBottom: 28 }}>
      <SectionHeading title="Executive Summary" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
        {metrics.map(({ label, value, color }) => (
          <div key={label} style={{
            background: "#F9FAFB",
            border: "1px solid #E5E7EB",
            borderRadius: 8,
            padding: "12px 14px",
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#9CA3AF", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
              {label}
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color }}>{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Section 3 — System Profile ────────────────────────────────────────────────

function SystemProfile({ system }: { system: AISystem }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <SectionHeading title="AI System Profile" />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 32px" }}>
        <KV label="System Name"    value={system.name} />
        <KV label="Owner"         value={system.owner} />
        <KV label="Status"        value={system.status ? STATUS_LABELS[system.status] : "—"} />
        <KV label="Role"          value={system.role ?? "—"} />
        <KV label="Risk Tier"     value={system.risk_tier ?? "—"} color={RISK_COLORS_PRINT[system.risk_tier ?? ""] ?? "#111827"} />
        <KV label="EU Nexus"      value={system.eu_nexus === "yes" ? "In Scope" : system.eu_nexus === "no" ? "Out of Scope" : "Uncertain"} />
        <KV label="Next Review"   value={fmtDate(system.next_review ?? null)} />
        <KV label="Review Trigger" value={system.review_trigger || "—"} />
        {system.assessment_id && <KV label="Linked Assessment" value={<span style={{ fontFamily: "monospace", fontSize: 11 }}>{system.assessment_id}</span>} />}
      </div>
      {system.description && (
        <div style={{ marginTop: 8 }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.06em" }}>Description</span>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#374151", lineHeight: 1.6 }}>{system.description}</p>
        </div>
      )}
      {system.obligations_note && (
        <div style={{ marginTop: 8 }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.06em" }}>Obligations Note</span>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#374151", lineHeight: 1.6 }}>{system.obligations_note}</p>
        </div>
      )}
    </div>
  );
}

// ── Section 4 — Classification Result ─────────────────────────────────────────

const CL_PRIORITY_COLOR: Record<string, string> = { P1: "#DC2626", P2: "#D97706", P3: "#6B7280" };
const CL_RISK_COLOR: Record<string, string> = {
  prohibited: "#DC2626", high: "#D97706", limited: "#2563EB", minimal: "#059669", unknown: "#6B7280",
};
const CL_GAP_STATUS: Record<string, string> = {
  not_started: "Not Started", partial: "Partial", implemented: "Implemented",
};

function ClassificationReportSection({ classification }: { classification: ClassificationResult | null }) {
  const rules = classification?.triggered_rules ?? [];
  const gaps  = classification?.gaps ?? [];

  if (!classification?.classified) {
    return (
      <div style={{ marginBottom: 28 }}>
        <SectionHeading title="Classification Result" subtitle="No linked classification details are available for this AI system." />
      </div>
    );
  }

  return (
    <div style={{ marginBottom: 28 }}>
      <SectionHeading title="Classification Result" />

      {/* Summary metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 16 }}>
        {[
          { label: "Role", value: classification.role ? classification.role.charAt(0).toUpperCase() + classification.role.slice(1) : "—" },
          {
            label: "Risk Category",
            value: classification.risk_category ? classification.risk_category.charAt(0).toUpperCase() + classification.risk_category.slice(1) : "—",
            color: CL_RISK_COLOR[classification.risk_category ?? ""] ?? "#111827",
          },
          { label: "Confidence", value: classification.confidence !== undefined ? `${classification.confidence}%` : "—" },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ padding: "8px 12px", background: "#F9FAFB", border: "1px solid #E5E7EB", borderRadius: 8 }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: "#9CA3AF", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>{label}</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: color ?? "#111827" }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Explanation summary */}
      {classification.explanation_summary && (
        <div style={{ background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, padding: "10px 14px", marginBottom: 16 }}>
          <div style={{ fontSize: 9, fontWeight: 700, color: "#92400E", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Explanation Summary</div>
          <p style={{ margin: 0, fontSize: 11, color: "#451A03", lineHeight: 1.65 }}>{classification.explanation_summary}</p>
        </div>
      )}

      {/* Triggered rules */}
      {rules.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
            Triggered Rules ({rules.length})
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
            <thead>
              <tr style={{ background: "#F9FAFB" }}>
                {["Article", "Description", "Outcome"].map((h) => (
                  <th key={h} style={{ padding: "5px 8px", textAlign: "left", color: "#6B7280", fontWeight: 600, border: "1px solid #E5E7EB" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(rules as ClassificationTriggeredRule[]).map((r, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #F3F4F6" }}>
                  <td style={{ padding: "5px 8px", border: "1px solid #E5E7EB", whiteSpace: "nowrap" }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: "#1D4ED8", background: "#EFF6FF", padding: "2px 7px", borderRadius: 12 }}>
                      {r.article_ref}
                    </span>
                  </td>
                  <td style={{ padding: "5px 8px", color: "#374151", border: "1px solid #E5E7EB" }}>{r.description}</td>
                  <td style={{ padding: "5px 8px", color: "#6B7280", border: "1px solid #E5E7EB" }}>{r.outcome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Gap controls */}
      {gaps.length > 0 && (
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
            Compliance Gaps ({gaps.length})
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
            <thead>
              <tr style={{ background: "#F9FAFB" }}>
                {["Control", "Priority", "Legal Basis", "Status"].map((h) => (
                  <th key={h} style={{ padding: "5px 8px", textAlign: "left", color: "#6B7280", fontWeight: 600, border: "1px solid #E5E7EB" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(gaps as ClassificationGap[]).map((g) => (
                <tr key={g.control_id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                  <td style={{ padding: "5px 8px", fontWeight: 600, color: "#111827", border: "1px solid #E5E7EB" }}>{g.title}</td>
                  <td style={{ padding: "5px 8px", border: "1px solid #E5E7EB" }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: CL_PRIORITY_COLOR[g.priority] ?? "#6B7280", background: (CL_PRIORITY_COLOR[g.priority] ?? "#6B7280") + "14", padding: "2px 7px", borderRadius: 12 }}>
                      {g.priority}
                    </span>
                  </td>
                  <td style={{ padding: "5px 8px", color: "#6B7280", border: "1px solid #E5E7EB", fontSize: 10 }}>{g.legal_basis_stub || "—"}</td>
                  <td style={{ padding: "5px 8px", color: "#6B7280", border: "1px solid #E5E7EB" }}>{CL_GAP_STATUS[g.status] ?? g.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rules.length === 0 && gaps.length === 0 && (
        <p style={{ margin: 0, fontSize: 11, color: "#9CA3AF" }}>No triggered rules or compliance gaps were recorded for this classification.</p>
      )}
    </div>
  );
}

// ── Section 5 — Readiness Assessment ──────────────────────────────────────────

function ReadinessSummary({ checks }: { checks: ReadinessCheck[] }) {
  if (checks.length === 0) {
    return (
      <div style={{ marginBottom: 28 }}>
        <SectionHeading title="Readiness Assessment" subtitle="No readiness assessment has been initialised for this system." />
      </div>
    );
  }

  const { score, completed, inProgress, missing, notApplicable } = calcReadinessScore(checks);
  const scoreColor = score >= 75 ? "#059669" : score >= 40 ? "#D97706" : "#DC2626";

  return (
    <div style={{ marginBottom: 28 }}>
      <SectionHeading title="Readiness Assessment" subtitle="Article references are a compliance aid — verify against current AI Act text." />

      {/* Score overview */}
      <div style={{ display: "flex", alignItems: "center", gap: 24, marginBottom: 16, padding: "12px 16px", background: "#F9FAFB", borderRadius: 8, border: "1px solid #E5E7EB" }}>
        <div style={{ textAlign: "center", minWidth: 60 }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: scoreColor, lineHeight: 1 }}>{score}%</div>
          <div style={{ fontSize: 10, color: "#9CA3AF", fontWeight: 600, textTransform: "uppercase" }}>Score</div>
        </div>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          {[
            { label: "Completed",   value: completed,   color: "#059669" },
            { label: "In Progress", value: inProgress,  color: "#7C3AED" },
            { label: "Missing",     value: missing,     color: "#DC2626" },
            { label: "N/A",         value: notApplicable, color: "#9CA3AF" },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ fontSize: 11 }}>
              <span style={{ fontWeight: 700, color }}>{value}</span>
              <span style={{ color: "#6B7280", marginLeft: 4 }}>{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Check rows */}
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
        <thead>
          <tr style={{ background: "#F3F4F6" }}>
            {["Area", "Articles", "Maturity", "Priority", "Evidence", "Gap / Notes"].map((h) => (
              <th key={h} style={{ padding: "6px 8px", textAlign: "left", fontWeight: 700, color: "#6B7280", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {checks.map((c, i) => {
            const refs = api.AREA_ARTICLE_REFS[c.requirement_area];
            const score = api.MATURITY_SCORE[c.maturity_level];
            const scoreColor = score === null ? "#9CA3AF" : score === 100 ? "#059669" : score === 0 ? "#DC2626" : "#D97706";
            return (
              <tr key={c.id} style={{ borderBottom: "1px solid #F3F4F6", background: i % 2 === 0 ? "white" : "#FAFAFA" }}>
                <td style={{ padding: "5px 8px", fontWeight: 600, color: "#111827", fontSize: 11 }}>
                  {api.REQUIREMENT_AREA_LABELS[c.requirement_area as RequirementArea]}
                </td>
                <td style={{ padding: "5px 8px", color: "#2563EB", fontSize: 10, whiteSpace: "nowrap" }}>
                  {refs.articles.join(", ")}
                </td>
                <td style={{ padding: "5px 8px", color: scoreColor, fontWeight: 700, fontSize: 10, whiteSpace: "nowrap" }}>
                  {MATURITY_SHORT[c.maturity_level]}
                </td>
                <td style={{ padding: "5px 8px" }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: c.priority === "critical" ? "#DC2626" : c.priority === "high" ? "#D97706" : c.priority === "medium" ? "#2563EB" : "#6B7280" }}>
                    {c.priority.charAt(0).toUpperCase() + c.priority.slice(1)}
                  </span>
                </td>
                <td style={{ padding: "5px 8px", fontSize: 10, color: "#374151" }}>
                  {EVIDENCE_STATUS_LABELS[c.evidence_status]}
                </td>
                <td style={{ padding: "5px 8px", fontSize: 10, color: "#374151", maxWidth: 180 }}>
                  {c.gap_description || (c.recommended_action ? `→ ${c.recommended_action.slice(0, 80)}` : "—")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Section 5 — Evidence ──────────────────────────────────────────────────────

function EvidenceSummary({ evidence }: { evidence: EvidenceItem[] }) {
  if (evidence.length === 0) {
    return (
      <div style={{ marginBottom: 28 }}>
        <SectionHeading title="Evidence" subtitle="No evidence items recorded for this system." />
      </div>
    );
  }

  const byStatus = evidence.reduce<Record<string, number>>((acc, e) => {
    acc[e.status] = (acc[e.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div style={{ marginBottom: 28 }}>
      <SectionHeading title="Evidence" subtitle={`${evidence.length} item${evidence.length !== 1 ? "s" : ""} recorded`} />

      {/* Status summary */}
      <div style={{ display: "flex", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
        {Object.entries(byStatus).map(([status, count]) => (
          <Chip
            key={status}
            label={`${count} ${EV_STATUS_LABELS[status as api.EvidenceStatus] ?? status}`}
            color={status === "accepted" ? "#059669" : status === "collected" || status === "reviewed" ? "#D97706" : status === "missing" ? "#DC2626" : "#6B7280"}
            bg={status === "accepted" ? "#ECFDF5" : status === "collected" || status === "reviewed" ? "#FFFBEB" : status === "missing" ? "#FEF2F2" : "#F9FAFB"}
          />
        ))}
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
        <thead>
          <tr style={{ background: "#F3F4F6" }}>
            {["Title", "Type", "Owner", "Status", "Created"].map((h) => (
              <th key={h} style={{ padding: "6px 8px", textAlign: "left", fontWeight: 700, color: "#6B7280", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {evidence.map((e, i) => (
            <tr key={e.id} style={{ borderBottom: "1px solid #F3F4F6", background: i % 2 === 0 ? "white" : "#FAFAFA" }}>
              <td style={{ padding: "5px 8px", fontWeight: 600, color: "#111827" }}>{e.title}</td>
              <td style={{ padding: "5px 8px", color: "#6B7280" }}>{e.evidence_type.replace(/_/g, " ")}</td>
              <td style={{ padding: "5px 8px", color: "#6B7280" }}>{e.owner ?? "—"}</td>
              <td style={{ padding: "5px 8px" }}>
                <span style={{ fontWeight: 700, color: e.status === "accepted" ? "#059669" : e.status === "missing" ? "#DC2626" : "#D97706", fontSize: 10 }}>
                  {EV_STATUS_LABELS[e.status]}
                </span>
              </td>
              <td style={{ padding: "5px 8px", color: "#9CA3AF", whiteSpace: "nowrap" }}>{fmtDate(e.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Section 6 — Action Plan ───────────────────────────────────────────────────

function ActionPlanSummary({ actions }: { actions: ActionItem[] }) {
  if (actions.length === 0) {
    return (
      <div style={{ marginBottom: 28 }}>
        <SectionHeading title="Action Plan" subtitle="No action items recorded for this system." />
      </div>
    );
  }

  const open       = actions.filter((a) => a.status === "open").length;
  const inProgress = actions.filter((a) => a.status === "in_progress").length;
  const blocked    = actions.filter((a) => a.status === "blocked").length;
  const completed  = actions.filter((a) => a.status === "completed").length;
  const overdue    = actions.filter((a) => {
    if (!a.due_date) return false;
    if (a.status === "completed" || a.status === "cancelled") return false;
    return new Date(a.due_date) < new Date();
  }).length;

  return (
    <div style={{ marginBottom: 28 }}>
      <SectionHeading title="Action Plan" subtitle={`${actions.length} action${actions.length !== 1 ? "s" : ""} recorded`} />

      {/* Summary pills */}
      <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        {[
          { label: `${open} Open`,       color: "#2563EB", bg: "#EFF6FF" },
          { label: `${inProgress} In Progress`, color: "#7C3AED", bg: "#F5F3FF" },
          { label: `${blocked} Blocked`, color: "#DC2626", bg: "#FEF2F2" },
          { label: `${completed} Completed`, color: "#059669", bg: "#ECFDF5" },
          ...(overdue > 0 ? [{ label: `${overdue} Overdue`, color: "#DC2626", bg: "#FEF2F2" }] : []),
        ].map(({ label, color, bg }) => (
          <Chip key={label} label={label} color={color} bg={bg} />
        ))}
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
        <thead>
          <tr style={{ background: "#F3F4F6" }}>
            {["Title", "Priority", "Status", "Assignee", "Due Date", "Area"].map((h) => (
              <th key={h} style={{ padding: "6px 8px", textAlign: "left", fontWeight: 700, color: "#6B7280", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {actions.map((a, i) => {
            const isOverdue = a.due_date && a.status !== "completed" && a.status !== "cancelled" && new Date(a.due_date) < new Date();
            return (
              <tr key={a.id} style={{ borderBottom: "1px solid #F3F4F6", background: i % 2 === 0 ? "white" : "#FAFAFA" }}>
                <td style={{ padding: "5px 8px", fontWeight: 600, color: a.status === "completed" ? "#9CA3AF" : "#111827", textDecoration: a.status === "completed" ? "line-through" : "none" }}>
                  {a.title}
                </td>
                <td style={{ padding: "5px 8px" }}>
                  <span style={{ fontWeight: 700, fontSize: 10, color: a.priority === "critical" ? "#DC2626" : a.priority === "high" ? "#D97706" : a.priority === "medium" ? "#2563EB" : "#6B7280" }}>
                    {a.priority.charAt(0).toUpperCase() + a.priority.slice(1)}
                  </span>
                </td>
                <td style={{ padding: "5px 8px", fontSize: 10, fontWeight: 700, color: a.status === "completed" ? "#059669" : a.status === "blocked" ? "#DC2626" : a.status === "in_progress" ? "#7C3AED" : "#2563EB" }}>
                  {api.ACTION_STATUS_LABELS[a.status]}
                </td>
                <td style={{ padding: "5px 8px", color: "#6B7280" }}>{a.assignee || "—"}</td>
                <td style={{ padding: "5px 8px", color: isOverdue ? "#DC2626" : "#6B7280", whiteSpace: "nowrap", fontWeight: isOverdue ? 700 : 400 }}>
                  {fmtDate(a.due_date)}
                </td>
                <td style={{ padding: "5px 8px", color: "#6B7280", fontSize: 10 }}>
                  {a.readiness_area ? api.REQUIREMENT_AREA_LABELS[a.readiness_area as RequirementArea]?.split(" ")[0] ?? a.readiness_area : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Section 7 — Disclaimer ────────────────────────────────────────────────────

function Disclaimer() {
  return (
    <div style={{
      marginTop: 32,
      padding: "14px 16px",
      background: "#F9FAFB",
      border: "1px solid #E5E7EB",
      borderRadius: 8,
      fontSize: 10,
      color: "#6B7280",
      lineHeight: 1.6,
    }}>
      <strong style={{ color: "#374151" }}>Disclaimer.</strong>{" "}
      This report is a preliminary compliance-support output and does not constitute legal advice. Final classification, obligations, and legal interpretation should be verified by a qualified legal professional against the current EU AI Act text and applicable guidance. Article references provided are for navigation purposes only and may not reflect all applicable provisions.
    </div>
  );
}

// ── Main ReportPage ───────────────────────────────────────────────────────────

interface Props {
  systemId: string;
  onBack: () => void;
}

export function ReportPage({ systemId, onBack }: Props) {
  const [system,         setSystem]         = useState<AISystem | null>(null);
  const [checks,         setChecks]         = useState<ReadinessCheck[]>([]);
  const [evidence,       setEvidence]       = useState<EvidenceItem[]>([]);
  const [actions,        setActions]        = useState<ActionItem[]>([]);
  const [classification, setClassification] = useState<ClassificationResult | null>(null);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getAISystem(systemId),
      api.listReadinessChecks(systemId),
      api.listEvidence(systemId),
      api.listActionItems(systemId),
      api.getClassification(systemId),
    ])
      .then(([sys, readiness, ev, act, cl]) => {
        setSystem(sys);
        setChecks(readiness.checks);
        setEvidence(ev.items);
        setActions(act.items);
        setClassification(cl);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Failed to load report data");
      })
      .finally(() => setLoading(false));
  }, [systemId]);

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0D1B2A" }}>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 14, fontFamily: "sans-serif" }}>Generating report…</p>
      </div>
    );
  }

  if (error || !system) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0D1B2A", gap: 16 }}>
        <p style={{ color: "#FCA5A5", fontSize: 14, fontFamily: "sans-serif" }}>{error ?? "System not found"}</p>
        <button onClick={onBack} style={{ padding: "8px 20px", background: "#E8A838", color: "#0D1B2A", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 700 }}>
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="report-root" style={{ minHeight: "100vh", background: "#F3F4F6", fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* Injected print styles */}
      <style>{PRINT_STYLE}</style>

      {/* Navigation bar — hidden in print */}
      <div className="no-print" style={{
        position: "sticky", top: 0, zIndex: 10,
        background: "#0D1B2A",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
        padding: "12px 24px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button
            onClick={onBack}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, color: "rgba(255,255,255,0.7)", cursor: "pointer", fontSize: 13, fontWeight: 600 }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M9 11L5 7l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to system
          </button>
          <div style={{ color: "rgba(255,255,255,0.35)", fontSize: 12 }}>|</div>
          <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 13 }}>{system.name}</span>
        </div>
        <button
          onClick={() => window.print()}
          style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "8px 18px",
            background: "#E8A838", color: "#0D1B2A",
            border: "none", borderRadius: 8, cursor: "pointer",
            fontSize: 13, fontWeight: 700,
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M3.5 5V2.5h7V5M3.5 10.5H2A1.5 1.5 0 01.5 9V6A1.5 1.5 0 012 4.5h10A1.5 1.5 0 0113.5 6v3A1.5 1.5 0 0112 10.5h-1.5M3.5 8h7v3.5h-7V8z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Print / Save as PDF
        </button>
      </div>

      {/* Report content */}
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "32px 24px" }}>
        <div className="report-page" style={{
          background: "white",
          borderRadius: 12,
          padding: "40px 48px",
          boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
        }}>
          <CoverSection system={system} />
          <ExecSummary system={system} checks={checks} evidence={evidence} actions={actions} />
          <div className="section-break">
            <SystemProfile system={system} />
          </div>
          <div className="section-break">
            <ClassificationReportSection classification={classification} />
          </div>
          <div className="section-break">
            <ReadinessSummary checks={checks} />
          </div>
          <div className="section-break">
            <EvidenceSummary evidence={evidence} />
          </div>
          <ActionPlanSummary actions={actions} />
          <Disclaimer />
        </div>
      </div>
    </div>
  );
}
