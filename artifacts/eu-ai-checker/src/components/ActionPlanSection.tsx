import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import * as api from "../lib/api";
import type {
  ActionItem,
  ActionItemStatus,
  ActionItemPriority,
  CreateActionItemInput,
  UpdateActionItemInput,
  RequirementArea,
} from "../lib/api";

// ── Priority config ────────────────────────────────────────────────────────────
const PRIORITY_CONFIG: Record<ActionItemPriority, { color: string; bg: string; border: string; label: string }> = {
  critical: { color: "#FCA5A5", bg: "rgba(239,68,68,0.1)", border: "rgba(239,68,68,0.25)", label: "Critical" },
  high:     { color: "#FCD34D", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.25)", label: "High" },
  medium:   { color: "#93C5FD", bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.2)", label: "Medium" },
  low:      { color: "rgba(255,255,255,0.35)", bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.1)", label: "Low" },
};

const STATUS_CONFIG: Record<ActionItemStatus, { color: string; bg: string; border: string; label: string }> = {
  open:       { color: "#93C5FD", bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.2)", label: "Open" },
  in_progress:{ color: "#C4B5FD", bg: "rgba(139,92,246,0.08)", border: "rgba(139,92,246,0.2)", label: "In Progress" },
  blocked:    { color: "#FCA5A5", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.2)", label: "Blocked" },
  completed:  { color: "#6EE7B7", bg: "rgba(16,185,129,0.08)", border: "rgba(16,185,129,0.2)", label: "Completed" },
  cancelled:  { color: "rgba(255,255,255,0.25)", bg: "rgba(255,255,255,0.02)", border: "rgba(255,255,255,0.08)", label: "Cancelled" },
};

const STATUS_OPTIONS: ActionItemStatus[] = ["open", "in_progress", "blocked", "completed", "cancelled"];
const PRIORITY_OPTIONS: ActionItemPriority[] = ["critical", "high", "medium", "low"];

const AREA_LABELS: Partial<Record<RequirementArea, string>> = {
  QUALITY_MANAGEMENT_SYSTEM:    "Quality Management System",
  RISK_MANAGEMENT_SYSTEM:       "Risk Management System",
  DATA_AND_DATA_GOVERNANCE:     "Data & Data Governance",
  HUMAN_OVERSIGHT:              "Human Oversight",
  TRANSPARENCY:                 "Transparency",
  ACCURACY:                     "Accuracy",
  ROBUSTNESS:                   "Robustness",
  CYBERSECURITY:                "Cybersecurity",
  RECORDS_LOGGING:              "Records & Logging",
  TECHNICAL_DOCUMENTATION:      "Technical Documentation",
  POST_MARKET_MONITORING:       "Post-Market Monitoring",
  SERIOUS_INCIDENT_MANAGEMENT:  "Serious Incident Management",
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function isOverdue(item: ActionItem): boolean {
  if (!item.due_date) return false;
  if (item.status === "completed" || item.status === "cancelled") return false;
  return new Date(item.due_date) < new Date();
}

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

function fmtDate(d: string): string {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// ── Summary row ───────────────────────────────────────────────────────────────
interface SummaryProps { items: ActionItem[] }
function Summary({ items }: SummaryProps) {
  const open       = items.filter((i) => i.status === "open").length;
  const inProgress = items.filter((i) => i.status === "in_progress").length;
  const blocked    = items.filter((i) => i.status === "blocked").length;
  const completed  = items.filter((i) => i.status === "completed").length;
  const overdue    = items.filter(isOverdue).length;

  const pills = [
    { label: "Open",        value: open,       color: STATUS_CONFIG.open.color },
    { label: "In Progress", value: inProgress,  color: STATUS_CONFIG.in_progress.color },
    { label: "Blocked",     value: blocked,     color: STATUS_CONFIG.blocked.color },
    { label: "Completed",   value: completed,   color: STATUS_CONFIG.completed.color },
    { label: "Overdue",     value: overdue,     color: "#FCA5A5" },
  ];

  return (
    <div className="flex flex-wrap gap-3">
      {pills.map((p) => (
        <div key={p.label} className="flex items-center gap-1.5">
          <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.35)" }}>{p.label}:</span>
          <span className="text-xs font-semibold font-sans" style={{ color: p.value > 0 ? p.color : "rgba(255,255,255,0.2)" }}>
            {p.value}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Create / Edit form ────────────────────────────────────────────────────────
interface FormProps {
  aiSystemId: string;
  initial?: ActionItem;
  onSave: (item: ActionItem) => void;
  onCancel: () => void;
}

function ActionForm({ aiSystemId, initial, onSave, onCancel }: FormProps) {
  const [title, setTitle]           = useState(initial?.title ?? "");
  const [description, setDesc]      = useState(initial?.description ?? "");
  const [assignee, setAssignee]     = useState(initial?.assignee ?? "");
  const [dueDate, setDueDate]       = useState(initial?.due_date ?? "");
  const [status, setStatus]         = useState<ActionItemStatus>(initial?.status ?? "open");
  const [priority, setPriority]     = useState<ActionItemPriority>(initial?.priority ?? "medium");
  const [saving, setSaving]         = useState(false);

  const handleSave = async () => {
    if (!title.trim()) { toast.error("Title is required"); return; }
    setSaving(true);
    try {
      let saved: ActionItem;
      if (initial) {
        const update: UpdateActionItemInput = {
          title: title.trim(),
          description,
          assignee,
          due_date: dueDate || null,
          status,
          priority,
        };
        saved = await api.updateActionItem(initial.id, update);
        toast.success("Action updated");
      } else {
        const create: CreateActionItemInput = {
          ai_system_id: aiSystemId,
          title: title.trim(),
          description,
          assignee,
          due_date: dueDate || null,
          status,
          priority,
          source: "manual",
        };
        saved = await api.createActionItem(create);
        toast.success("Action created");
      }
      onSave(saved);
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) {
        toast.error("Session expired.");
      } else {
        toast.error("Could not save action item.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>
          Title *
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs to be done?"
          style={inputStyle}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value as ActionItemStatus)}
            style={{ ...inputStyle, cursor: "pointer", colorScheme: "dark" }}>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s} style={{ background: "#0F2035" }}>{STATUS_CONFIG[s].label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Priority</label>
          <select value={priority} onChange={(e) => setPriority(e.target.value as ActionItemPriority)}
            style={{ ...inputStyle, cursor: "pointer", colorScheme: "dark" }}>
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p} style={{ background: "#0F2035" }}>{PRIORITY_CONFIG[p].label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Assignee</label>
          <input type="text" value={assignee} onChange={(e) => setAssignee(e.target.value)}
            placeholder="Who?" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Due Date</label>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
            style={{ ...inputStyle, colorScheme: "dark" }} />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Description</label>
        <textarea rows={2} value={description} onChange={(e) => setDesc(e.target.value)}
          placeholder="Additional details" style={{ ...inputStyle, resize: "vertical" }} />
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
          {saving ? "Saving…" : initial ? "Update" : "Create"}
        </button>
      </div>
    </div>
  );
}

// ── Action card ────────────────────────────────────────────────────────────────
interface CardProps {
  item: ActionItem;
  onUpdate: (updated: ActionItem) => void;
  onDelete: (id: string) => void;
}

function ActionCard({ item, onUpdate, onDelete }: CardProps) {
  const [editing, setEditing]   = useState(false);
  const [deleting, setDeleting] = useState(false);
  const overdue                 = isOverdue(item);
  const sc                      = STATUS_CONFIG[item.status];
  const pc                      = PRIORITY_CONFIG[item.priority];

  const handleStatusCycle = async () => {
    const order: ActionItemStatus[] = ["open", "in_progress", "blocked", "completed"];
    const idx = order.indexOf(item.status);
    const next = idx >= 0 && idx < order.length - 1 ? order[idx + 1]! : "open";
    try {
      const updated = await api.updateActionItem(item.id, { status: next });
      onUpdate(updated);
    } catch {
      toast.error("Could not update status.");
    }
  };

  const handleDelete = async () => {
    if (!deleting) { setDeleting(true); return; }
    try {
      await api.deleteActionItem(item.id);
      onDelete(item.id);
      toast.success("Action deleted");
    } catch {
      toast.error("Could not delete action.");
    }
  };

  if (editing) {
    return (
      <div className="rounded-xl p-4 space-y-3"
        style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(232,168,56,0.2)" }}>
        <ActionForm
          aiSystemId={item.ai_system_id}
          initial={item}
          onSave={(updated) => { onUpdate(updated); setEditing(false); }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }

  return (
    <div
      className="rounded-xl p-4 space-y-2"
      style={{
        background: "rgba(255,255,255,0.025)",
        border: overdue ? "1px solid rgba(239,68,68,0.2)" : "1px solid rgba(255,255,255,0.07)",
      }}
    >
      <div className="flex items-start gap-2">
        {/* Status quick-toggle */}
        <button
          onClick={handleStatusCycle}
          title={`Status: ${sc.label} — click to advance`}
          className="flex-shrink-0 mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center"
          style={{
            borderColor: sc.color,
            background: item.status === "completed" ? sc.color : "transparent",
          }}
        >
          {item.status === "completed" && (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M2 5l2.5 2.5L8 3" stroke="#0D1B2A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-sm font-semibold font-sans"
              style={{ color: item.status === "completed" || item.status === "cancelled" ? "rgba(255,255,255,0.35)" : "#FFFFFF",
                textDecoration: item.status === "completed" ? "line-through" : "none" }}
            >
              {item.title}
            </span>
            <span className="text-xs font-semibold font-sans px-1.5 py-0.5 rounded-full"
              style={{ color: sc.color, background: sc.bg, border: `1px solid ${sc.border}` }}>
              {sc.label}
            </span>
            <span className="text-xs font-semibold font-sans px-1.5 py-0.5 rounded-full"
              style={{ color: pc.color, background: pc.bg, border: `1px solid ${pc.border}` }}>
              {pc.label}
            </span>
            {overdue && (
              <span className="text-xs font-semibold font-sans px-1.5 py-0.5 rounded-full"
                style={{ color: "#FCA5A5", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
                Overdue
              </span>
            )}
            {item.source === "readiness_gap" && item.readiness_area && (
              <span className="text-xs font-sans px-1.5 py-0.5 rounded-full"
                style={{ color: "rgba(255,255,255,0.35)", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }}>
                {AREA_LABELS[item.readiness_area as RequirementArea] ?? item.readiness_area}
              </span>
            )}
          </div>

          {item.description && (
            <p className="text-xs font-sans mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>
              {item.description.length > 120 ? item.description.slice(0, 120) + "…" : item.description}
            </p>
          )}

          <div className="flex flex-wrap gap-3 mt-1.5">
            {item.assignee && (
              <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)" }}>
                👤 {item.assignee}
              </span>
            )}
            {item.due_date && (
              <span className="text-xs font-sans" style={{ color: overdue ? "#FCA5A5" : "rgba(255,255,255,0.4)" }}>
                📅 {fmtDate(item.due_date)}
              </span>
            )}
            {item.completed_at && (
              <span className="text-xs font-sans" style={{ color: "#6EE7B7" }}>
                ✓ Completed {fmtDate(item.completed_at)}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button onClick={() => setEditing(true)}
            className="text-xs font-sans font-semibold px-2 py-1 rounded-lg"
            style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.45)", border: "1px solid rgba(255,255,255,0.09)" }}>
            Edit
          </button>
          <button
            onClick={handleDelete}
            className="text-xs font-sans font-semibold px-2 py-1 rounded-lg"
            style={{
              background: deleting ? "rgba(220,38,38,0.15)" : "rgba(255,255,255,0.03)",
              color: deleting ? "#FCA5A5" : "rgba(255,255,255,0.3)",
              border: deleting ? "1px solid rgba(220,38,38,0.3)" : "1px solid rgba(255,255,255,0.07)",
            }}
            title={deleting ? "Click again to confirm delete" : "Delete"}
            onBlur={() => setDeleting(false)}
          >
            {deleting ? "Confirm?" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
interface Props {
  aiSystemId: string;
  onRequireReauth: () => void;
}

export function ActionPlanSection({ aiSystemId, onRequireReauth }: Props) {
  const [items, setItems]           = useState<ActionItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [adding, setAdding]         = useState(false);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api.listActionItems(aiSystemId)
      .then((res) => setItems(res.items))
      .catch((err: unknown) => {
        if (err instanceof Error && err.message.includes("401")) onRequireReauth();
        else toast.error("Could not load action items.");
      })
      .finally(() => setLoading(false));
  }, [aiSystemId, onRequireReauth]);

  useEffect(() => { load(); }, [load]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await api.generateActionsFromReadiness(aiSystemId);
      if (res.created === 0) {
        toast.info("No new actions to generate — all readiness gaps already have actions, or no gaps have descriptions yet.");
      } else {
        toast.success(`Generated ${res.created} action item${res.created !== 1 ? "s" : ""} from readiness gaps`);
        setItems((prev) => [...prev, ...res.items]);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) onRequireReauth();
      else toast.error("Could not generate actions.");
    } finally {
      setGenerating(false);
    }
  };

  const handleUpdate = (updated: ActionItem) =>
    setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));

  const handleDelete = (id: string) =>
    setItems((prev) => prev.filter((i) => i.id !== id));

  const overdueCount = items.filter(isOverdue).length;

  return (
    <div
      className="rounded-2xl p-6 space-y-5"
      style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-base font-bold font-sans" style={{ color: "#FFFFFF" }}>Action Plan</h2>
          <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
            {items.length === 0 ? "No actions yet" : `${items.length} action${items.length !== 1 ? "s" : ""}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans font-semibold disabled:opacity-60"
            style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.65)", border: "1px solid rgba(255,255,255,0.12)" }}
          >
            {generating ? (
              "Generating…"
            ) : (
              <>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                  <path d="M2 6h8M6 2l4 4-4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Generate from readiness gaps
              </>
            )}
          </button>
          <button
            onClick={() => setAdding(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans font-semibold"
            style={{ background: "#E8A838", color: "#0D1B2A" }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Add action
          </button>
        </div>
      </div>

      {/* Summary */}
      {items.length > 0 && <Summary items={items} />}

      {/* Overdue warning */}
      {overdueCount > 0 && (
        <div className="flex items-center gap-3 rounded-xl px-4 py-3"
          style={{ background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.18)" }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, color: "#FCA5A5" }}>
            <path d="M8 5v4M8 11h.01M2 14h12L8 2 2 14z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="text-xs font-sans" style={{ color: "#FCA5A5" }}>
            <strong>{overdueCount}</strong> overdue action{overdueCount !== 1 ? "s" : ""} — past their due date
          </p>
        </div>
      )}

      {/* Add form */}
      {adding && (
        <div className="rounded-xl p-4"
          style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(232,168,56,0.2)" }}>
          <p className="text-xs font-semibold font-sans uppercase tracking-wider mb-3" style={{ color: "rgba(255,255,255,0.4)" }}>
            New action item
          </p>
          <ActionForm
            aiSystemId={aiSystemId}
            onSave={(item) => { setItems((prev) => [...prev, item]); setAdding(false); }}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}

      {/* Content */}
      {loading ? (
        <p className="text-sm font-sans text-center py-6" style={{ color: "rgba(255,255,255,0.25)" }}>
          Loading actions…
        </p>
      ) : items.length === 0 && !adding ? (
        <div className="text-center py-8">
          <p className="text-sm font-sans font-semibold mb-1" style={{ color: "rgba(255,255,255,0.4)" }}>No actions yet</p>
          <p className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.25)" }}>
            Add actions manually or generate them from readiness gaps (after initializing a readiness assessment).
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <ActionCard key={item.id} item={item} onUpdate={handleUpdate} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
