import { useState } from "react";
import { Logo } from "./Logo";

interface Props {
  onSuccess: () => void;
  onClose?: () => void;
}

export function LoginModal({ onSuccess, onClose }: Props) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        setPassword("");
        onSuccess();
      } else {
        const body = await res.json().catch(() => ({}));
        if (res.status === 503) {
          setError("The workspace is not configured yet. Contact the administrator.");
        } else if (res.status === 401) {
          setError("Incorrect password. Please try again.");
        } else {
          setError((body as { error?: string }).error ?? "Login failed. Please try again.");
        }
      }
    } catch {
      setError("Could not reach the server. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}
    >
      <div
        className="w-full max-w-sm rounded-2xl overflow-hidden"
        style={{ background: "#0F2035", border: "1px solid rgba(255,255,255,0.1)" }}
      >
        <div className="px-6 py-6" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Logo size="sm" />
              <h2 className="font-sans text-lg font-bold mt-4" style={{ color: "#FFFFFF" }}>
                Workspace Login
              </h2>
              <p className="text-sm font-sans mt-1" style={{ color: "rgba(255,255,255,0.45)" }}>
                Enter your admin password to access the AI System Inventory.
              </p>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="flex-shrink-0 p-1.5 rounded-lg mt-1"
                style={{ color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.06)" }}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-6 space-y-4">
          <div>
            <label
              htmlFor="ws-password"
              className="block text-xs font-semibold font-sans uppercase tracking-wider mb-2"
              style={{ color: "rgba(255,255,255,0.45)" }}
            >
              Password
            </label>
            <input
              id="ws-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter workspace password"
              autoFocus
              autoComplete="current-password"
              style={{
                width: "100%",
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.14)",
                borderRadius: 10,
                color: "#FFFFFF",
                padding: "11px 14px",
                fontSize: 14,
                fontFamily: "var(--font-sans, sans-serif)",
                outline: "none",
              }}
            />
          </div>

          {error && (
            <div
              className="rounded-lg px-3 py-2.5 text-sm font-sans"
              style={{ background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.25)", color: "#FCA5A5" }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className="w-full px-4 py-3 rounded-xl text-sm font-sans font-semibold transition-all disabled:opacity-50"
            style={{ background: "#E8A838", color: "#0D1B2A" }}
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>

          <p className="text-xs font-sans text-center" style={{ color: "rgba(255,255,255,0.25)" }}>
            This workspace is protected. The public checker remains open.
          </p>
        </form>
      </div>
    </div>
  );
}
