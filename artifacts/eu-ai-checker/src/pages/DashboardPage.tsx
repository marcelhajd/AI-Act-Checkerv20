import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Logo } from "../components/Logo";
import { Footer } from "../components/Footer";
import type { DashboardSummary, DashboardSystemSummary } from "../lib/api";
import * as api from "../lib/api";

const RISK_COLOR: Record<string, string> = {
  prohibited: "#DC2626",
  high: "#F59E0B",
  limited: "#3B82F6",
  minimal: "#10B981",
  unknown: "#6B7280",
};

const STATUS_LABEL: Record<string, string> = {
  planned: "Planned",
  in_development: "In Dev",
  pilot: "Pilot",
  in_production: "Production",
  deprecated: "Deprecated",
};

const ROLE_LABEL: Record<string, string> = {
  Provider: "Provider",
  Deployer: "Deployer",
  Importer: "Importer",
  Distributor: "Distributor",
  Unknown: "Unknown",
  unknown: "Unknown",
};

interface Props {
  onInventory: () => void;
  onNewAssessment: () => void;
  onViewSystem: (id: string) => void;
  onLogout: () => void;
  onRequireReauth: () => void;
}

function MetricCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  accent?: string;
}) {
  return (
    <div
      className="rounded-2xl p-5 flex flex-col gap-2"
      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
    >
      <span className="text-xs font-semibold font-sans uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.4)" }}>
        {label}
      </span>
      <span
        className="text-3xl font-bold font-sans"
        style={{ color: accent ?? "#FFFFFF" }}
      >
        {value}
      </span>
      {sub && (
        <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.35)" }}>
          {sub}
        </span>
      )}
    </div>
  );
}

function DistBar({
  label,
  items,
  total,
  colorMap,
}: {
  label: string;
  items: [string, number][];
  total: number;
  colorMap?: Record<string, string>;
}) {
  const defaultColors = ["#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EF4444", "#6B7280"];
  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
    >
      <h3 className="text-xs font-semibold font-sans uppercase tracking-wider mb-4" style={{ color: "rgba(255,255,255,0.4)" }}>
        {label}
      </h3>
      {items.length === 0 ? (
        <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.25)" }}>No data</p>
      ) : (
        <div className="space-y-3">
          {items.map(([key, count], i) => {
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            const color = colorMap?.[key] ?? defaultColors[i % defaultColors.length];
            return (
              <div key={key}>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-sans capitalize" style={{ color: "rgba(255,255,255,0.65)" }}>
                    {STATUS_LABEL[key] ?? ROLE_LABEL[key] ?? key}
                  </span>
                  <span className="text-xs font-sans font-medium" style={{ color }}>
                    {count} <span style={{ color: "rgba(255,255,255,0.3)" }}>({pct}%)</span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.07)" }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, background: color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SystemRow({ sys, onView }: { sys: DashboardSystemSummary; onView: (id: string) => void }) {
  const riskColor = RISK_COLOR[sys.risk_tier] ?? "#6B7280";
  return (
    <button
      onClick={() => onView(sys.id)}
      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all"
      style={{ background: "transparent", border: "none" }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
    >
      <div
        className="w-2 h-2 rounded-full flex-shrink-0"
        style={{ background: riskColor }}
      />
      <span className="text-sm font-sans font-medium flex-1 truncate" style={{ color: "rgba(255,255,255,0.8)" }}>
        {sys.name}
      </span>
      {sys.owner && (
        <span className="text-xs font-sans hidden sm:block" style={{ color: "rgba(255,255,255,0.3)" }}>
          {sys.owner}
        </span>
      )}
      <span
        className="text-xs font-semibold font-sans px-2 py-0.5 rounded-full capitalize"
        style={{ background: riskColor + "22", color: riskColor, border: `1px solid ${riskColor}44` }}
      >
        {sys.risk_tier || "—"}
      </span>
    </button>
  );
}

export function DashboardPage({ onInventory, onNewAssessment, onViewSystem, onLogout, onRequireReauth }: Props) {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const summary = await api.getDashboardSummary();
      setData(summary);
      setLastUpdated(new Date());
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) {
        onRequireReauth();
      } else {
        toast.error("Could not load dashboard — API may be unavailable.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onRequireReauth]);

  useEffect(() => { load(); }, [load]);

  const riskEntries: [string, number][] = data
    ? Object.entries(data.systems_by_risk_tier).sort((a, b) => {
        const order = ["prohibited", "high", "limited", "minimal", "unknown"];
        return order.indexOf(a[0]) - order.indexOf(b[0]);
      })
    : [];

  const statusEntries: [string, number][] = data
    ? Object.entries(data.systems_by_status).sort((a, b) => b[1] - a[1])
    : [];

  const roleEntries: [string, number][] = data
    ? Object.entries(data.systems_by_role).sort((a, b) => b[1] - a[1])
    : [];

  const attentionSystems = data ? [
    ...data.top_risk_systems,
    ...data.systems_needing_review_soon.filter(
      (s) => !data.top_risk_systems.find((t) => t.id === s.id)
    ),
  ].slice(0, 8) : [];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#0D1B2A" }}>
      {/* Header */}
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 py-4"
        style={{ background: "#0D1B2A", borderBottom: "1px solid rgba(255,255,255,0.08)" }}
      >
        <div className="flex items-center gap-6">
          <Logo size="sm" />
          <nav className="hidden sm:flex items-center gap-1">
            <span
              className="px-3 py-1.5 rounded-lg text-sm font-sans font-semibold"
              style={{ background: "rgba(232,168,56,0.15)", color: "#E8A838" }}
            >
              Dashboard
            </span>
            <button
              onClick={onInventory}
              className="px-3 py-1.5 rounded-lg text-sm font-sans font-medium"
              style={{ background: "transparent", color: "rgba(255,255,255,0.5)", border: "none" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.85)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.5)"; }}
            >
              Inventory
            </button>
            <button
              onClick={onNewAssessment}
              className="px-3 py-1.5 rounded-lg text-sm font-sans font-medium"
              style={{ background: "transparent", color: "rgba(255,255,255,0.5)", border: "none" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.85)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.5)"; }}
            >
              New Assessment
            </button>
          </nav>
        </div>
        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-sans font-medium"
          style={{ background: "transparent", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.08)" }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M5 2H2a1 1 0 00-1 1v8a1 1 0 001 1h3M9 10l3-3-3-3M12 7H5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Sign out
        </button>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-8 max-w-6xl mx-auto w-full space-y-8">
        {/* Title */}
        <div className="flex items-start justify-between gap-4">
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
              Overview
            </h1>
            <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
              EU AI Act compliance status across your AI system portfolio
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5 flex-shrink-0 pt-1">
            <button
              onClick={() => load(true)}
              disabled={loading || refreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans font-medium"
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "rgba(255,255,255,0.6)",
                cursor: loading || refreshing ? "default" : "pointer",
              }}
            >
              <svg
                width="12" height="12" viewBox="0 0 12 12" fill="none"
                style={{ animation: refreshing ? "spin 1s linear infinite" : "none" }}
              >
                <path d="M10.5 6A4.5 4.5 0 1 1 6 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M10.5 1.5v3h-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
            {lastUpdated && (
              <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.2)" }}>
                Updated {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
          </div>
        ) : !data ? null : (
          <>
            {/* Metric cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <MetricCard
                label="Total AI Systems"
                value={data.total_systems}
                sub="registered in workspace"
              />
              <MetricCard
                label="Avg Readiness"
                value={data.average_readiness_score !== null ? `${data.average_readiness_score}%` : "—"}
                sub={data.systems_without_readiness > 0 ? `${data.systems_without_readiness} without assessment` : "all assessed"}
                accent={
                  data.average_readiness_score === null ? "#6B7280"
                    : data.average_readiness_score >= 75 ? "#10B981"
                    : data.average_readiness_score >= 40 ? "#F59E0B"
                    : "#EF4444"
                }
              />
              <MetricCard
                label="Open Actions"
                value={data.total_open_actions}
                sub="across all systems"
                accent={data.total_open_actions > 0 ? "#F59E0B" : "#10B981"}
              />
              <MetricCard
                label="Overdue Actions"
                value={data.total_overdue_actions}
                sub="past due date"
                accent={data.total_overdue_actions > 0 ? "#EF4444" : "#10B981"}
              />
              <MetricCard
                label="Critical Gaps"
                value={data.systems_with_critical_gaps}
                sub={`${data.systems_with_high_gaps} with P1/P2 gaps`}
                accent={data.systems_with_critical_gaps > 0 ? "#EF4444" : "#10B981"}
              />
              <MetricCard
                label="Evidence Items"
                value={data.total_evidence_items}
                sub="total uploaded"
              />
            </div>

            {/* Distribution bars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <DistBar
                label="By Risk Tier"
                items={riskEntries}
                total={data.total_systems}
                colorMap={RISK_COLOR}
              />
              <DistBar
                label="By Status"
                items={statusEntries}
                total={data.total_systems}
              />
              <DistBar
                label="By Role"
                items={roleEntries}
                total={data.total_systems}
              />
            </div>

            {/* Attention list */}
            {attentionSystems.length > 0 && (
              <div
                className="rounded-2xl p-5"
                style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <h2 className="text-sm font-bold font-sans mb-1" style={{ color: "#FFFFFF" }}>
                  Systems Needing Attention
                </h2>
                <p className="text-xs font-sans mb-4" style={{ color: "rgba(255,255,255,0.35)" }}>
                  Prohibited/high-risk systems and those with upcoming review dates
                </p>
                <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                  {attentionSystems.map((sys) => (
                    <SystemRow key={sys.id} sys={sys} onView={onViewSystem} />
                  ))}
                </div>
              </div>
            )}

            {/* Systems without readiness */}
            {data.systems_without_readiness > 0 && (
              <div
                className="rounded-2xl p-4 flex items-start gap-3"
                style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.2)" }}
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ flexShrink: 0, marginTop: 2, color: "#F59E0B" }}>
                  <path d="M9 2L16.5 15H1.5L9 2z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  <path d="M9 7v4M9 13h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <div>
                  <p className="text-sm font-semibold font-sans" style={{ color: "#F59E0B" }}>
                    {data.systems_without_readiness} system{data.systems_without_readiness !== 1 ? "s" : ""} without a readiness assessment
                  </p>
                  <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>
                    Open each system's profile to bootstrap a readiness checklist.
                  </p>
                </div>
              </div>
            )}

            {/* Review soon banner */}
            {data.systems_needing_review_soon.length > 0 && (
              <div
                className="rounded-2xl p-4 flex items-start gap-3"
                style={{ background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.2)" }}
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ flexShrink: 0, marginTop: 2, color: "#3B82F6" }}>
                  <circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M9 5v4l3 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <div>
                  <p className="text-sm font-semibold font-sans" style={{ color: "#93C5FD" }}>
                    {data.systems_needing_review_soon.length} system{data.systems_needing_review_soon.length !== 1 ? "s" : ""} due for review within 30 days
                  </p>
                  <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>
                    {data.systems_needing_review_soon.map((s) => s.name).join(", ")}
                  </p>
                </div>
              </div>
            )}

            {/* Recent systems */}
            {data.recent_systems.length > 0 && (
              <div
                className="rounded-2xl p-5"
                style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold font-sans" style={{ color: "#FFFFFF" }}>
                    Recently Added
                  </h2>
                  <button
                    onClick={onInventory}
                    className="text-xs font-sans font-medium"
                    style={{ color: "#E8A838", background: "transparent", border: "none" }}
                  >
                    View all →
                  </button>
                </div>
                <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                  {data.recent_systems.map((sys) => (
                    <SystemRow key={sys.id} sys={sys} onView={onViewSystem} />
                  ))}
                </div>
              </div>
            )}

            {/* Empty state */}
            {data.total_systems === 0 && (
              <div className="flex flex-col items-center justify-center py-16 gap-4">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center"
                  style={{ background: "rgba(232,168,56,0.1)", border: "1px solid rgba(232,168,56,0.2)" }}
                >
                  <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                    <path d="M6 8h20M6 16h20M6 24h12" stroke="#E8A838" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <div className="text-center">
                  <p className="text-base font-bold font-sans mb-1" style={{ color: "#FFFFFF" }}>No AI systems yet</p>
                  <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
                    Complete an assessment and save to inventory, or add a system directly.
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={onNewAssessment}
                    className="px-4 py-2 rounded-xl text-sm font-sans font-semibold"
                    style={{ background: "#E8A838", color: "#0D1B2A" }}
                  >
                    Run Assessment
                  </button>
                  <button
                    onClick={onInventory}
                    className="px-4 py-2 rounded-xl text-sm font-sans font-medium"
                    style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.7)", border: "1px solid rgba(255,255,255,0.12)" }}
                  >
                    Go to Inventory
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
