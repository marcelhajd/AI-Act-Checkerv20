import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Logo } from "../components/Logo";
import { Footer } from "../components/Footer";
import type { AISystem, AISystemStatus, AISystemFilters } from "../lib/api";
import * as api from "../lib/api";

const STATUS_LABELS: Record<AISystemStatus, string> = {
  planned: "Planned",
  in_development: "In Development",
  pilot: "Pilot",
  in_production: "In Production",
  deprecated: "Deprecated",
};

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

const ROLE_LABELS: Record<string, string> = {
  provider: "Provider",
  deployer: "Deployer",
  importer: "Importer",
  distributor: "Distributor",
  unknown: "Unknown",
};

interface Props {
  onBack: () => void;
  onDashboard: () => void;
  onViewSystem: (id: string) => void;
  onLogout: () => void;
  onRequireReauth: () => void;
}

export function InventoryPage({ onBack, onDashboard, onViewSystem, onLogout, onRequireReauth }: Props) {
  const [systems, setSystems] = useState<AISystem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<AISystemFilters>({});

  const load = useCallback(async (f: AISystemFilters) => {
    setLoading(true);
    try {
      const res = await api.listAISystems(f, true);
      setSystems(res.systems);
      setTotal(res.total);
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) {
        onRequireReauth();
      } else {
        toast.error("Could not load AI systems — API may be unavailable.");
      }
    } finally {
      setLoading(false);
    }
  }, [onRequireReauth]);

  useEffect(() => { load(filters); }, [load, filters]);

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await api.deleteAISystem(id);
      toast.success(`"${name}" deleted`);
      load(filters);
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) {
        onRequireReauth();
      } else {
        toast.error("Could not delete — try again.");
      }
    }
  };

  const uniqueRoles = [...new Set(systems.map((s) => s.role).filter(Boolean))];
  const uniqueRiskTiers = [...new Set(systems.map((s) => s.risk_tier).filter(Boolean))];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#0D1B2A" }}>
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 py-4"
        style={{ background: "#0D1B2A", borderBottom: "1px solid rgba(255,255,255,0.08)" }}
      >
        <Logo size="sm" />
        <div className="flex items-center gap-2">
          <button
            onClick={onDashboard}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-sans font-medium"
            style={{ background: "rgba(232,168,56,0.1)", color: "#E8A838", border: "1px solid rgba(232,168,56,0.2)" }}
          >
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
              <rect x="1" y="1" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.4" />
              <rect x="7.5" y="1" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.4" />
              <rect x="1" y="7.5" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.4" />
              <rect x="7.5" y="7.5" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            Dashboard
          </button>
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
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium"
            style={{
              background: "rgba(255,255,255,0.07)",
              color: "rgba(255,255,255,0.65)",
              border: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M11 7H3M3 7L6 4M3 7L6 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-8 max-w-6xl mx-auto w-full space-y-6">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span
              className="text-xs font-semibold font-sans px-2 py-1 rounded-md"
              style={{ background: "rgba(232,168,56,0.15)", color: "#E8A838" }}
            >
              Workspace
            </span>
          </div>
          <h1 className="font-sans text-2xl sm:text-3xl font-bold mb-1" style={{ color: "#FFFFFF" }}>
            AI System Inventory
          </h1>
          <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
            {total} system{total !== 1 ? "s" : ""} registered · EU Regulation 2024/1689
          </p>
        </div>

        {/* Filters */}
        <div
          className="rounded-2xl p-4 flex flex-wrap gap-3 items-center"
          style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
        >
          <span className="text-xs font-semibold font-sans uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.4)" }}>
            Filter:
          </span>

          <select
            value={filters.status ?? ""}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value || undefined }))}
            className="text-sm font-sans px-3 py-1.5 rounded-lg"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "rgba(255,255,255,0.75)",
              colorScheme: "dark",
            }}
          >
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>

          <select
            value={filters.role ?? ""}
            onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value || undefined }))}
            className="text-sm font-sans px-3 py-1.5 rounded-lg"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "rgba(255,255,255,0.75)",
              colorScheme: "dark",
            }}
          >
            <option value="">All roles</option>
            {uniqueRoles.map((r) => (
              <option key={r} value={r}>{ROLE_LABELS[r] ?? r}</option>
            ))}
          </select>

          <select
            value={filters.risk_tier ?? ""}
            onChange={(e) => setFilters((f) => ({ ...f, risk_tier: e.target.value || undefined }))}
            className="text-sm font-sans px-3 py-1.5 rounded-lg"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "rgba(255,255,255,0.75)",
              colorScheme: "dark",
            }}
          >
            <option value="">All risk tiers</option>
            {uniqueRiskTiers.map((r) => (
              <option key={r} value={r} style={{ textTransform: "capitalize" }}>{r}</option>
            ))}
          </select>

          {(filters.status || filters.role || filters.risk_tier) && (
            <button
              onClick={() => setFilters({})}
              className="text-xs font-sans font-semibold px-3 py-1.5 rounded-lg"
              style={{ color: "rgba(255,255,255,0.45)", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Table */}
        {loading ? (
          <div className="text-center py-16" style={{ color: "rgba(255,255,255,0.35)" }}>
            <div className="text-sm font-sans">Loading…</div>
          </div>
        ) : systems.length === 0 ? (
          <div
            className="rounded-2xl p-12 text-center"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <div className="text-4xl mb-4">🗂️</div>
            <p className="font-semibold font-sans mb-2" style={{ color: "rgba(255,255,255,0.7)" }}>
              {filters.status || filters.role || filters.risk_tier ? "No systems match these filters" : "No AI systems yet"}
            </p>
            <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.35)" }}>
              Complete an assessment and save the result as an AI system to get started.
            </p>
          </div>
        ) : (
          <div
            className="rounded-2xl overflow-hidden"
            style={{ border: "1px solid rgba(255,255,255,0.08)" }}
          >
            {/* Desktop table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full" style={{ borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                    {["Name", "Owner", "Status", "EU Nexus", "Role", "Risk Tier", "Readiness", "Next Review", ""].map((h) => (
                      <th
                        key={h}
                        className="text-left px-4 py-3 text-xs font-semibold font-sans uppercase tracking-wider"
                        style={{ color: "rgba(255,255,255,0.4)", whiteSpace: "nowrap" }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {systems.map((s, i) => {
                    const sc = STATUS_COLORS[s.status];
                    return (
                      <tr
                        key={s.id}
                        style={{ borderBottom: i < systems.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none", background: "rgba(255,255,255,0.01)" }}
                      >
                        <td className="px-4 py-3">
                          <button
                            onClick={() => onViewSystem(s.id)}
                            className="text-sm font-semibold font-sans text-left hover:underline"
                            style={{ color: "#FFFFFF" }}
                          >
                            {s.name}
                          </button>
                          {s.description && (
                            <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
                              {s.description.length > 60 ? s.description.slice(0, 60) + "…" : s.description}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm font-sans" style={{ color: "rgba(255,255,255,0.6)", whiteSpace: "nowrap" }}>
                          {s.owner || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-xs font-semibold font-sans px-2 py-0.5 rounded-full"
                            style={{ background: sc.bg, border: `1px solid ${sc.border}`, color: sc.color, whiteSpace: "nowrap" }}
                          >
                            {STATUS_LABELS[s.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm font-sans" style={{ color: "rgba(255,255,255,0.6)", whiteSpace: "nowrap" }}>
                          {s.eu_nexus === "yes" ? "Yes" : s.eu_nexus === "no" ? "No" : "Uncertain"}
                        </td>
                        <td className="px-4 py-3 text-sm font-sans" style={{ color: "rgba(255,255,255,0.6)", whiteSpace: "nowrap" }}>
                          {(ROLE_LABELS[s.role] ?? s.role) || "—"}
                        </td>
                        <td className="px-4 py-3" style={{ whiteSpace: "nowrap" }}>
                          {s.risk_tier ? (
                            <span
                              className="text-xs font-semibold font-sans px-2 py-0.5 rounded capitalize"
                              style={{ color: RISK_COLORS[s.risk_tier] ?? "rgba(255,255,255,0.5)" }}
                            >
                              {s.risk_tier}
                            </span>
                          ) : "—"}
                        </td>
                        <td className="px-4 py-3" style={{ whiteSpace: "nowrap" }}>
                          {s.readiness_score != null ? (
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                                <div
                                  className="h-1.5 rounded-full"
                                  style={{
                                    width: `${s.readiness_score}%`,
                                    background: s.readiness_score >= 75 ? "#6EE7B7" : s.readiness_score >= 40 ? "#FCD34D" : "#FCA5A5",
                                  }}
                                />
                              </div>
                              <span className="text-xs font-semibold font-mono" style={{
                                color: s.readiness_score >= 75 ? "#6EE7B7" : s.readiness_score >= 40 ? "#FCD34D" : "#FCA5A5",
                              }}>
                                {s.readiness_score}%
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.2)" }}>Not started</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm font-sans" style={{ color: "rgba(255,255,255,0.5)", whiteSpace: "nowrap" }}>
                          {s.next_review ? new Date(s.next_review).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 justify-end">
                            <button
                              onClick={() => onViewSystem(s.id)}
                              className="text-xs font-sans font-semibold px-3 py-1.5 rounded-lg"
                              style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.1)" }}
                            >
                              View
                            </button>
                            <button
                              onClick={() => handleDelete(s.id, s.name)}
                              className="text-xs font-sans font-semibold px-3 py-1.5 rounded-lg"
                              style={{ background: "rgba(220,38,38,0.08)", color: "#FCA5A5", border: "1px solid rgba(220,38,38,0.2)" }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="sm:hidden divide-y" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
              {systems.map((s) => {
                const sc = STATUS_COLORS[s.status];
                return (
                  <div key={s.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => onViewSystem(s.id)}
                        className="text-sm font-semibold font-sans text-left"
                        style={{ color: "#FFFFFF" }}
                      >
                        {s.name}
                      </button>
                      <span
                        className="flex-shrink-0 text-xs font-semibold font-sans px-2 py-0.5 rounded-full"
                        style={{ background: sc.bg, border: `1px solid ${sc.border}`, color: sc.color }}
                      >
                        {STATUS_LABELS[s.status]}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-sans" style={{ color: "rgba(255,255,255,0.5)" }}>
                      <span>Owner: {s.owner || "—"}</span>
                      <span>EU Nexus: {s.eu_nexus}</span>
                      <span>Role: {(ROLE_LABELS[s.role] ?? s.role) || "—"}</span>
                      <span style={{ color: RISK_COLORS[s.risk_tier] ?? "rgba(255,255,255,0.5)" }}>
                        Risk: {s.risk_tier || "—"}
                      </span>
                      <span style={{ color: s.readiness_score != null ? (s.readiness_score >= 75 ? "#6EE7B7" : s.readiness_score >= 40 ? "#FCD34D" : "#FCA5A5") : "rgba(255,255,255,0.2)" }}>
                        Readiness: {s.readiness_score != null ? `${s.readiness_score}%` : "Not started"}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => onViewSystem(s.id)}
                        className="text-xs font-sans font-semibold px-3 py-1.5 rounded-lg"
                        style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.1)" }}
                      >
                        View
                      </button>
                      <button
                        onClick={() => handleDelete(s.id, s.name)}
                        className="text-xs font-sans font-semibold px-3 py-1.5 rounded-lg"
                        style={{ background: "rgba(220,38,38,0.08)", color: "#FCA5A5", border: "1px solid rgba(220,38,38,0.2)" }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
