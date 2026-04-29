import { useState, useEffect, useRef, useCallback } from "react";
import type { CheckerSession, SessionListResponse } from "../lib/sessions";
import {
  createSession,
  upsertSession,
  listSessions,
  deleteSession,
  buildPayload,
} from "../lib/sessions";
import type { IntakeData, QuestionAnswer } from "../types";

interface Props {
  intake: IntakeData;
  answers: QuestionAnswer[];
  sessionId: string | null;
  isDirty: boolean;
  onSessionSaved: (session: CheckerSession) => void;
  onSessionLoaded: (session: CheckerSession) => void;
  onSessionIdChange: (id: string | null) => void;
}

function formatRelativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function SessionBar({ intake, answers, sessionId, isDirty, onSessionSaved, onSessionLoaded, onSessionIdChange }: Props) {
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showSessions, setShowSessions] = useState(false);
  const [sessions, setSessions] = useState<CheckerSession[]>([]);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowSessions(false);
      }
    }
    if (showSessions) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showSessions]);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const payload = buildPayload(intake, answers);
      const session = sessionId
        ? await upsertSession(sessionId, payload)
        : await createSession(payload);
      setLastSaved(session.updated_at);
      onSessionSaved(session);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setIsSaving(false);
    }
  }, [intake, answers, sessionId, onSessionSaved]);

  const handleOpenSessions = async () => {
    setIsLoading(true);
    try {
      const data: SessionListResponse = await listSessions(10);
      setSessions(data.sessions);
      setShowSessions(true);
    } catch {
      // silent fail — just show empty list
      setSessions([]);
      setShowSessions(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoad = (session: CheckerSession) => {
    setLastSaved(session.updated_at);
    setShowSessions(false);
    onSessionLoaded(session);
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (id === sessionId) onSessionIdChange(null);
    } catch { /* silent */ }
  };

  const saveBtnLabel = isSaving ? "Saving…" : isDirty ? "Save" : "Saved";
  const statusColor = saveError ? "#EF4444" : isDirty ? "#E8A838" : "rgba(255,255,255,0.3)";

  return (
    <div
      className="flex items-center gap-3 px-4 py-2 text-xs font-sans"
      style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
    >
      {/* Status indicator */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <span style={{ color: statusColor }}>
          {saveError ? `⚠ ${saveError}` : isDirty ? "● Unsaved changes" : lastSaved ? `✓ Saved ${formatRelativeTime(lastSaved)}` : ""}
        </span>
      </div>

      {/* Load session button */}
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={handleOpenSessions}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all hover:opacity-80"
          style={{
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.1)",
            color: "rgba(255,255,255,0.5)",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2 3h8M2 6h6M2 9h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          {isLoading ? "Loading…" : "Sessions"}
        </button>

        {showSessions && (
          <div
            className="absolute right-0 mt-1 rounded-xl overflow-hidden"
            style={{
              zIndex: 9999,
              background: "#0D1B2A",
              border: "1px solid rgba(255,255,255,0.12)",
              minWidth: 280,
              boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
            }}
          >
            {sessions.length === 0 ? (
              <div className="px-4 py-3" style={{ color: "rgba(255,255,255,0.35)" }}>
                No saved sessions yet.
              </div>
            ) : (
              sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleLoad(s)}
                  className="w-full text-left flex items-start justify-between gap-2 px-4 py-3 transition-all hover:opacity-90"
                  style={{
                    background: s.id === sessionId ? "rgba(232,168,56,0.08)" : "transparent",
                    borderBottom: "1px solid rgba(255,255,255,0.05)",
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold truncate" style={{ color: s.id === sessionId ? "#E8A838" : "#FFFFFF" }}>
                      {s.payload.company_name || "Unnamed"}
                    </div>
                    <div style={{ color: "rgba(255,255,255,0.35)" }}>
                      {s.payload.sector} · {formatRelativeTime(s.updated_at)}
                    </div>
                  </div>
                  <span
                    onClick={(e) => handleDelete(s.id, e)}
                    className="flex-shrink-0 p-1 rounded hover:opacity-80"
                    style={{ color: "rgba(255,255,255,0.25)" }}
                    title="Delete"
                  >
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M2 2L8 8M8 2L2 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                    </svg>
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Save button */}
      <button
        onClick={handleSave}
        disabled={isSaving || (!isDirty && !!sessionId)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
        style={{
          background: isDirty && !isSaving ? "#E8A838" : "rgba(255,255,255,0.06)",
          color: isDirty && !isSaving ? "#0D1B2A" : "rgba(255,255,255,0.25)",
          cursor: isSaving || (!isDirty && !!sessionId) ? "not-allowed" : "pointer",
        }}
      >
        {isSaving ? (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ animation: "spin 0.8s linear infinite" }}>
            <circle cx="5" cy="5" r="4" stroke="currentColor" strokeWidth="1.2" strokeDasharray="18" strokeDashoffset="6" />
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M2 5.5L4 7.5L8 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {saveBtnLabel}
      </button>
    </div>
  );
}
