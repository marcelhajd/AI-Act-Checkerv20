import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import * as api from "../lib/api";
import type {
  EvidenceItem,
  EvidenceType,
  EvidenceStatus,
  CreateEvidenceInput,
  UpdateEvidenceInput,
} from "../lib/api";

const EVIDENCE_TYPES: EvidenceType[] = [
  "system_description",
  "provider_documentation",
  "instructions_for_use",
  "marketing_or_sales_material",
  "terms_of_service",
  "vendor_contract",
  "human_oversight_process",
  "data_governance_note",
  "risk_management_note",
  "technical_documentation",
  "logging_or_records",
  "post_market_monitoring",
  "incident_management",
  "other",
];

const EVIDENCE_STATUSES: EvidenceStatus[] = [
  "missing",
  "planned",
  "collected",
  "reviewed",
  "accepted",
  "not_applicable",
];

const STATUS_COLORS: Record<EvidenceStatus, { color: string; bg: string; border: string }> = {
  missing: { color: "#FCA5A5", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.2)" },
  planned: { color: "#FCD34D", bg: "rgba(245,158,11,0.08)", border: "rgba(245,158,11,0.2)" },
  collected: { color: "#93C5FD", bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.2)" },
  reviewed: { color: "#C4B5FD", bg: "rgba(139,92,246,0.08)", border: "rgba(139,92,246,0.2)" },
  accepted: { color: "#6EE7B7", bg: "rgba(16,185,129,0.08)", border: "rgba(16,185,129,0.2)" },
  not_applicable: { color: "rgba(255,255,255,0.3)", bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.1)" },
};

const EMPTY_FORM: Omit<CreateEvidenceInput, "ai_system_id"> = {
  evidence_type: "other",
  title: "",
  description: "",
  evidence_text: "",
  evidence_url: "",
  owner: "",
  status: "missing",
  control_id: null,
};

interface Props {
  aiSystemId: string;
  onRequireReauth: () => void;
}

function StatusBadge({ status }: { status: EvidenceStatus }) {
  const sc = STATUS_COLORS[status];
  return (
    <span
      className="inline-flex items-center text-xs font-semibold font-sans px-2 py-0.5 rounded-full"
      style={{ color: sc.color, background: sc.bg, border: `1px solid ${sc.border}` }}
    >
      {api.EVIDENCE_STATUS_LABELS[status]}
    </span>
  );
}

function SummaryBar({ items }: { items: EvidenceItem[] }) {
  const counts: Record<EvidenceStatus, number> = {
    missing: 0, planned: 0, collected: 0, reviewed: 0, accepted: 0, not_applicable: 0,
  };
  for (const item of items) counts[item.status]++;

  const summaryStatuses: EvidenceStatus[] = ["missing", "planned", "collected", "reviewed", "accepted"];
  const shown = summaryStatuses.filter((s) => counts[s] > 0);

  if (items.length === 0) return null;

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.35)" }}>
        {items.length} item{items.length !== 1 ? "s" : ""}
      </span>
      {shown.map((s) => {
        const sc = STATUS_COLORS[s];
        return (
          <span key={s} className="flex items-center gap-1 text-xs font-sans" style={{ color: sc.color }}>
            <span className="font-bold">{counts[s]}</span> {api.EVIDENCE_STATUS_LABELS[s]}
          </span>
        );
      })}
      {counts.not_applicable > 0 && (
        <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.25)" }}>
          {counts.not_applicable} N/A
        </span>
      )}
    </div>
  );
}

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

interface EvidenceFormState {
  evidence_type: EvidenceType;
  title: string;
  description: string;
  evidence_text: string;
  evidence_url: string;
  owner: string;
  status: EvidenceStatus;
  control_id: string;
}

function toFormState(item?: EvidenceItem): EvidenceFormState {
  return {
    evidence_type: item?.evidence_type ?? "other",
    title: item?.title ?? "",
    description: item?.description ?? "",
    evidence_text: item?.evidence_text ?? "",
    evidence_url: item?.evidence_url ?? "",
    owner: item?.owner ?? "",
    status: item?.status ?? "missing",
    control_id: item?.control_id ?? "",
  };
}

interface EvidenceFormProps {
  initial?: EvidenceItem;
  aiSystemId: string;
  onSave: (item: EvidenceItem) => void;
  onCancel: () => void;
}

function EvidenceForm({ initial, aiSystemId, onSave, onCancel }: EvidenceFormProps) {
  const [form, setForm] = useState<EvidenceFormState>(toFormState(initial));
  const [saving, setSaving] = useState(false);

  const set = (field: keyof EvidenceFormState) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async () => {
    if (!form.title.trim()) { toast.error("Title is required"); return; }
    setSaving(true);
    try {
      let saved: EvidenceItem;
      if (initial) {
        const patch: UpdateEvidenceInput = {
          evidence_type: form.evidence_type,
          title: form.title,
          description: form.description || undefined,
          evidence_text: form.evidence_text || null,
          evidence_url: form.evidence_url || null,
          owner: form.owner || null,
          status: form.status,
          control_id: form.control_id || null,
        };
        saved = await api.updateEvidence(initial.id, patch);
      } else {
        const create: CreateEvidenceInput = {
          ai_system_id: aiSystemId,
          evidence_type: form.evidence_type,
          title: form.title,
          description: form.description || undefined,
          evidence_text: form.evidence_text || null,
          evidence_url: form.evidence_url || null,
          owner: form.owner || null,
          status: form.status,
          control_id: form.control_id || null,
        };
        saved = await api.createEvidence(create);
      }
      onSave(saved);
      toast.success(initial ? "Evidence updated" : "Evidence added");
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) {
        toast.error("Session expired. Please log in again.");
      } else {
        toast.error("Could not save evidence item.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>
            Evidence Type *
          </label>
          <select value={form.evidence_type} onChange={set("evidence_type")} style={{ ...inputStyle, cursor: "pointer", colorScheme: "dark" }}>
            {EVIDENCE_TYPES.map((t) => (
              <option key={t} value={t} style={{ background: "#0F2035" }}>
                {api.EVIDENCE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>
            Status
          </label>
          <select value={form.status} onChange={set("status")} style={{ ...inputStyle, cursor: "pointer", colorScheme: "dark" }}>
            {EVIDENCE_STATUSES.map((s) => (
              <option key={s} value={s} style={{ background: "#0F2035" }}>
                {api.EVIDENCE_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>
          Title *
        </label>
        <input type="text" value={form.title} onChange={set("title")} placeholder="e.g. Technical documentation v2.0" style={inputStyle} />
      </div>

      <div>
        <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>
          Description
        </label>
        <textarea rows={2} value={form.description} onChange={set("description")} placeholder="Brief description of this evidence" style={{ ...inputStyle, resize: "vertical" }} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>
            Owner / Team
          </label>
          <input type="text" value={form.owner} onChange={set("owner")} placeholder="e.g. Legal Team" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>
            Related Control ID
          </label>
          <input type="text" value={form.control_id} onChange={set("control_id")} placeholder="e.g. C-001 (optional)" style={inputStyle} />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>
          Evidence URL
        </label>
        <input type="url" value={form.evidence_url} onChange={set("evidence_url")} placeholder="https://..." style={inputStyle} />
      </div>

      <div>
        <label className="block text-xs font-semibold font-sans uppercase tracking-wider mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>
          Evidence Notes / Text
        </label>
        <textarea rows={3} value={form.evidence_text} onChange={set("evidence_text")} placeholder="Additional notes, excerpts, or inline evidence text" style={{ ...inputStyle, resize: "vertical" }} />
      </div>

      <div className="flex gap-3 pt-1">
        <button
          onClick={onCancel}
          className="flex-1 px-4 py-2.5 rounded-xl text-sm font-sans font-semibold"
          style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.1)" }}
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="flex-1 px-4 py-2.5 rounded-xl text-sm font-sans font-semibold disabled:opacity-60"
          style={{ background: "#E8A838", color: "#0D1B2A" }}
        >
          {saving ? "Saving…" : initial ? "Update" : "Add Evidence"}
        </button>
      </div>
    </div>
  );
}

interface EvidenceCardProps {
  item: EvidenceItem;
  onEdit: (item: EvidenceItem) => void;
  onDelete: (id: string) => void;
}

function EvidenceCard({ item, onEdit, onDelete }: EvidenceCardProps) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Delete this evidence item?")) return;
    setDeleting(true);
    try {
      await api.deleteEvidence(item.id);
      onDelete(item.id);
      toast.success("Evidence deleted");
    } catch {
      toast.error("Could not delete evidence.");
      setDeleting(false);
    }
  };

  return (
    <div
      className="rounded-xl p-4 space-y-3"
      style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <StatusBadge status={item.status} />
            <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.35)" }}>
              {api.EVIDENCE_TYPE_LABELS[item.evidence_type]}
            </span>
            {item.control_id && (
              <span
                className="text-xs font-mono px-1.5 py-0.5 rounded"
                style={{ background: "rgba(232,168,56,0.1)", color: "#E8A838", border: "1px solid rgba(232,168,56,0.2)" }}
              >
                {item.control_id}
              </span>
            )}
          </div>
          <p className="text-sm font-semibold font-sans" style={{ color: "#FFFFFF" }}>{item.title}</p>
          {item.owner && (
            <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>{item.owner}</p>
          )}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => onEdit(item)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-sans"
            style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.1)" }}
          >
            Edit
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="px-2.5 py-1.5 rounded-lg text-xs font-sans disabled:opacity-50"
            style={{ background: "rgba(239,68,68,0.08)", color: "#FCA5A5", border: "1px solid rgba(239,68,68,0.15)" }}
          >
            {deleting ? "…" : "Delete"}
          </button>
        </div>
      </div>

      {item.description && (
        <p className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.5)" }}>{item.description}</p>
      )}

      {(item.evidence_url || item.evidence_text) && (
        <div className="space-y-1.5 border-t pt-2.5" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
          {item.evidence_url && (
            <a
              href={item.evidence_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs font-sans truncate"
              style={{ color: "#93C5FD" }}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ flexShrink: 0 }}>
                <path d="M1.5 5h7M5.5 2l3 3-3 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {item.evidence_url}
            </a>
          )}
          {item.evidence_text && (
            <p className="text-xs font-sans italic" style={{ color: "rgba(255,255,255,0.35)" }}>
              {item.evidence_text.length > 200 ? item.evidence_text.slice(0, 200) + "…" : item.evidence_text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function EvidenceSection({ aiSystemId, onRequireReauth }: Props) {
  const [items, setItems] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<EvidenceItem | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api.listEvidence(aiSystemId)
      .then((res) => setItems(res.items))
      .catch((err: unknown) => {
        if (err instanceof Error && err.message.includes("401")) {
          onRequireReauth();
        } else {
          toast.error("Could not load evidence.");
        }
      })
      .finally(() => setLoading(false));
  }, [aiSystemId, onRequireReauth]);

  useEffect(() => { load(); }, [load]);

  const handleSaved = (saved: EvidenceItem) => {
    setItems((prev) => {
      const existing = prev.findIndex((i) => i.id === saved.id);
      if (existing >= 0) {
        const next = [...prev];
        next[existing] = saved;
        return next;
      }
      return [...prev, saved];
    });
    setShowForm(false);
    setEditingItem(null);
  };

  const handleDeleted = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleEdit = (item: EvidenceItem) => {
    setEditingItem(item);
    setShowForm(false);
  };

  const handleCancelForm = () => {
    setShowForm(false);
    setEditingItem(null);
  };

  return (
    <div
      className="rounded-2xl p-6 space-y-5"
      style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-bold font-sans" style={{ color: "#FFFFFF" }}>Evidence</h2>
          {!loading && <div className="mt-1"><SummaryBar items={items} /></div>}
        </div>
        {!showForm && !editingItem && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-sans font-medium"
            style={{ background: "rgba(232,168,56,0.1)", color: "#E8A838", border: "1px solid rgba(232,168,56,0.25)" }}
          >
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
              <path d="M6.5 1v11M1 6.5h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            Add Evidence
          </button>
        )}
      </div>

      {/* Add form */}
      {showForm && (
        <div
          className="rounded-xl p-4"
          style={{ background: "rgba(232,168,56,0.04)", border: "1px solid rgba(232,168,56,0.15)" }}
        >
          <p className="text-sm font-semibold font-sans mb-3" style={{ color: "#E8A838" }}>New Evidence Item</p>
          <EvidenceForm
            aiSystemId={aiSystemId}
            onSave={handleSaved}
            onCancel={handleCancelForm}
          />
        </div>
      )}

      {/* Edit form */}
      {editingItem && (
        <div
          className="rounded-xl p-4"
          style={{ background: "rgba(139,92,246,0.04)", border: "1px solid rgba(139,92,246,0.15)" }}
        >
          <p className="text-sm font-semibold font-sans mb-3" style={{ color: "#C4B5FD" }}>Editing: {editingItem.title}</p>
          <EvidenceForm
            initial={editingItem}
            aiSystemId={aiSystemId}
            onSave={handleSaved}
            onCancel={handleCancelForm}
          />
        </div>
      )}

      {/* Evidence list */}
      {loading ? (
        <p className="text-sm font-sans text-center py-4" style={{ color: "rgba(255,255,255,0.25)" }}>Loading evidence…</p>
      ) : items.length === 0 && !showForm ? (
        <div className="text-center py-6 space-y-2">
          <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.3)" }}>No evidence items yet.</p>
          <p className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.2)" }}>
            Add documentation, process records, or links to support your compliance posture.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <EvidenceCard key={item.id} item={item} onEdit={handleEdit} onDelete={handleDeleted} />
          ))}
        </div>
      )}
    </div>
  );
}
