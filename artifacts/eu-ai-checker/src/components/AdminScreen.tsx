import { useState, useEffect, useCallback } from "react";
import { listAssessments, deleteAssessment, type AssessmentListRow } from "../lib/api";
import { Logo } from "./Logo";

const SECTOR_LABELS: Record<string, string> = {
  finance: "Finance & Banking",
  healthcare: "Healthcare & Pharma",
  hr: "HR & Recruitment",
  education: "Education",
  law_enforcement: "Law Enforcement",
  infrastructure: "Critical Infrastructure",
  other: "Other",
};

const RISK_COLORS: Record<string, { color: string; bg: string; label: string }> = {
  prohibited: { color: "#FCA5A5", bg: "rgba(220,38,38,0.15)", label: "Prohibited" },
  high:       { color: "#FCD34D", bg: "rgba(245,158,11,0.15)", label: "High Risk" },
  limited:    { color: "#93C5FD", bg: "rgba(59,130,246,0.15)", label: "Limited Risk" },
  minimal:    { color: "#6EE7B7", bg: "rgba(16,185,129,0.15)", label: "Minimal Risk" },
  unknown:    { color: "rgba(255,255,255,0.4)", bg: "rgba(255,255,255,0.06)", label: "Unknown" },
};

function fmt(dateStr: string | null): string {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-GB", {
      day: "2-digit", month: "short", year: "numeric",
    });
  } catch { return dateStr; }
}

type EnvTag = "dev" | "production";

interface TaggedRow extends AssessmentListRow {
  _env: EnvTag;
  _origin: string;
}

async function fetchFromOrigin(baseUrl: string, tag: EnvTag): Promise<TaggedRow[]> {
  const url = baseUrl.replace(/\/$/, "") + "/api/assessments";
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status}`);
  const rows = await res.json() as AssessmentListRow[];
  return rows.map((r) => ({ ...r, _env: tag, _origin: baseUrl }));
}

export function AdminScreen({ onBack }: { onBack: () => void }) {
  const [rows, setRows] = useState<TaggedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sources, setSources] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setErrors([]);

    const errs: string[] = [];
    const all: TaggedRow[] = [];
    const seen = new Set<string>();

    // Determine current origin tag
    const currentHost = window.location.hostname;

    // 1. Always fetch from the current environment
    try {
      const local = await listAssessments();
      const tag: EnvTag = currentHost.includes("riker.replit.dev") ? "dev" : "production";
      for (const r of local) {
        if (!seen.has(r.id)) { seen.add(r.id); all.push({ ...r, _env: tag, _origin: window.location.origin }); }
      }
    } catch {
      errs.push("Could not load local assessments — check the API server.");
    }

    // 2. Discover and fetch published domains from config
    try {
      const cfgRes = await fetch("/api/config");
      if (cfgRes.ok) {
        const cfg = await cfgRes.json() as { domains: string[] };
        const discovered: string[] = [];
        for (const domain of cfg.domains) {
          const origin = `https://${domain}`;
          if (domain === currentHost) continue; // same as current, already fetched
          discovered.push(origin);
          try {
            const remote = await fetchFromOrigin(origin, "production");
            for (const r of remote) {
              if (!seen.has(r.id)) { seen.add(r.id); all.push(r); }
            }
          } catch {
            errs.push(`Could not reach ${origin} — the published app may be offline.`);
          }
        }
        setSources(discovered);
      }
    } catch { /* config endpoint unreachable */ }

    // Sort newest first
    all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    setRows(all);
    setErrors(errs);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const handleDelete = async (id: string, origin: string) => {
    setDeleting(id);
    try {
      if (origin === window.location.origin) {
        await deleteAssessment(id);
      } else {
        const res = await fetch(`${origin}/api/assessments/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error(`${res.status}`);
      }
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch {
      setErrors((prev) => [...prev, "Failed to delete assessment."]);
    } finally {
      setDeleting(null);
      setConfirmDelete(null);
    }
  };

  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    return (
      r.company_name.toLowerCase().includes(q) ||
      (r.email ?? "").toLowerCase().includes(q) ||
      (r.sector ?? "").toLowerCase().includes(q)
    );
  });

  const emailCount = rows.filter((r) => r.email).length;
  const prodCount = rows.filter((r) => r._env === "production").length;
  const devCount = rows.filter((r) => r._env === "dev").length;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#0D1B2A" }}>
      {/* Header */}
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 py-4"
        style={{ background: "#0D1B2A", borderBottom: "1px solid rgba(255,255,255,0.08)" }}
      >
        <Logo size="sm" />
        <div className="flex items-center gap-3">
          <button
            onClick={load}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-sans font-medium"
            style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.65)", border: "1px solid rgba(255,255,255,0.12)" }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M2 7a5 5 0 1 0 1-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M2 4v3h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Refresh
          </button>
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-medium"
            style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.65)", border: "1px solid rgba(255,255,255,0.12)" }}
          >
            ← Back
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-8 max-w-6xl mx-auto w-full space-y-6">
        {/* Title + stats */}
        <div className="flex flex-col sm:flex-row sm:items-end gap-4 justify-between">
          <div>
            <h1 className="font-sans text-2xl font-bold" style={{ color: "#FFFFFF" }}>
              Submissions Dashboard
            </h1>
            <p className="text-sm font-sans mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>
              Aggregated across all environments
              {sources.length > 0 && (
                <span> · <span style={{ color: "rgba(255,255,255,0.25)" }}>{sources.join(", ")}</span></span>
              )}
            </p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <div className="rounded-xl px-4 py-2 text-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="text-xl font-bold font-sans" style={{ color: "#FFFFFF" }}>{rows.length}</div>
              <div className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>Total</div>
            </div>
            <div className="rounded-xl px-4 py-2 text-center" style={{ background: "rgba(232,168,56,0.08)", border: "1px solid rgba(232,168,56,0.2)" }}>
              <div className="text-xl font-bold font-sans" style={{ color: "#E8A838" }}>{emailCount}</div>
              <div className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>Emails captured</div>
            </div>
            {prodCount > 0 && (
              <div className="rounded-xl px-4 py-2 text-center" style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)" }}>
                <div className="text-xl font-bold font-sans" style={{ color: "#6EE7B7" }}>{prodCount}</div>
                <div className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>Production</div>
              </div>
            )}
            {devCount > 0 && (
              <div className="rounded-xl px-4 py-2 text-center" style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)" }}>
                <div className="text-xl font-bold font-sans" style={{ color: "#93C5FD" }}>{devCount}</div>
                <div className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>Dev</div>
              </div>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2" width="15" height="15" viewBox="0 0 15 15" fill="none" style={{ color: "rgba(255,255,255,0.3)" }}>
            <path d="M10 10L13 13M6 11A5 5 0 1 0 6 1a5 5 0 0 0 0 10z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            type="text"
            placeholder="Search by company, email or sector…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm font-sans outline-none"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "#FFFFFF" }}
          />
        </div>

        {/* Errors */}
        {errors.map((err, i) => (
          <div key={i} className="rounded-xl px-4 py-3 text-sm font-sans" style={{ background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.25)", color: "#FCA5A5" }}>
            {err}
          </div>
        ))}

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center py-20" style={{ color: "rgba(255,255,255,0.3)" }}>
            <svg className="animate-spin mr-3" width="20" height="20" viewBox="0 0 20 20" fill="none">
              <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2" strokeOpacity="0.3" />
              <path d="M10 2a8 8 0 0 1 8 8" stroke="#E8A838" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="font-sans text-sm">Loading assessments…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20" style={{ color: "rgba(255,255,255,0.3)" }}>
            <div className="text-4xl mb-3">📋</div>
            <p className="font-sans text-sm">{rows.length === 0 ? "No assessments yet." : "No results match your search."}</p>
          </div>
        ) : (
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            {/* Table header */}
            <div
              className="grid text-xs font-semibold font-sans uppercase tracking-wider px-4 py-3"
              style={{
                background: "rgba(255,255,255,0.04)",
                color: "rgba(255,255,255,0.4)",
                gridTemplateColumns: "2fr 1fr 1fr 2fr 1fr 0.7fr auto",
                gap: "1rem",
              }}
            >
              <span>Company</span>
              <span>Sector</span>
              <span>Risk</span>
              <span>Email captured</span>
              <span>Date</span>
              <span>Env</span>
              <span />
            </div>

            {filtered.map((row, i) => {
              const risk = RISK_COLORS[row.risk_category ?? "unknown"] ?? RISK_COLORS.unknown;
              return (
                <div
                  key={`${row._env}-${row.id}`}
                  className="grid items-center px-4 py-3.5"
                  style={{
                    gridTemplateColumns: "2fr 1fr 1fr 2fr 1fr 0.7fr auto",
                    gap: "1rem",
                    background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.015)",
                    borderTop: "1px solid rgba(255,255,255,0.05)",
                  }}
                >
                  {/* Company */}
                  <div>
                    <div className="text-sm font-semibold font-sans truncate" style={{ color: "#FFFFFF" }}>
                      {row.company_name || "—"}
                    </div>
                    <div className="text-xs font-sans mt-0.5 font-mono" style={{ color: "rgba(255,255,255,0.2)" }}>
                      {row.id.slice(0, 8)}…
                    </div>
                  </div>

                  {/* Sector */}
                  <div className="text-xs font-sans truncate" style={{ color: "rgba(255,255,255,0.55)" }}>
                    {SECTOR_LABELS[row.sector] ?? row.sector ?? "—"}
                  </div>

                  {/* Risk */}
                  <div>
                    {row.risk_category ? (
                      <span className="inline-block text-xs font-semibold font-sans px-2 py-0.5 rounded" style={{ background: risk.bg, color: risk.color }}>
                        {risk.label}
                      </span>
                    ) : (
                      <span className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.2)" }}>—</span>
                    )}
                  </div>

                  {/* Email */}
                  <div className="text-sm font-sans truncate">
                    {row.email ? (
                      <a href={`mailto:${row.email}`} style={{ color: "#E8A838", textDecoration: "none" }} title={row.email}>
                        {row.email}
                      </a>
                    ) : (
                      <span style={{ color: "rgba(255,255,255,0.2)" }}>—</span>
                    )}
                  </div>

                  {/* Date */}
                  <div className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
                    {fmt(row.created_at)}
                  </div>

                  {/* Env badge */}
                  <div>
                    <span
                      className="inline-block text-xs font-semibold font-sans px-2 py-0.5 rounded"
                      style={
                        row._env === "production"
                          ? { background: "rgba(16,185,129,0.12)", color: "#6EE7B7" }
                          : { background: "rgba(59,130,246,0.12)", color: "#93C5FD" }
                      }
                    >
                      {row._env === "production" ? "Prod" : "Dev"}
                    </span>
                  </div>

                  {/* Delete */}
                  <div>
                    {confirmDelete === row.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(row.id, row._origin)}
                          disabled={deleting === row.id}
                          className="text-xs font-semibold font-sans px-2 py-1 rounded"
                          style={{ background: "rgba(220,38,38,0.2)", color: "#FCA5A5", border: "1px solid rgba(220,38,38,0.3)" }}
                        >
                          {deleting === row.id ? "…" : "Yes"}
                        </button>
                        <button
                          onClick={() => setConfirmDelete(null)}
                          className="text-xs font-semibold font-sans px-2 py-1 rounded"
                          style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.1)" }}
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDelete(row.id)}
                        className="text-xs font-sans px-2 py-1 rounded opacity-40 hover:opacity-100 transition-opacity"
                        style={{ background: "rgba(220,38,38,0.1)", color: "#FCA5A5", border: "1px solid rgba(220,38,38,0.2)" }}
                        title="Delete assessment"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
