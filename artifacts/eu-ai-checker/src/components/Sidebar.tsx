import { MODULES } from "../data/modules";
import type { AssessmentAnswers } from "../types";

interface SidebarProps {
  currentModule: number;
  answers: AssessmentAnswers;
  onNavigate: (moduleId: number) => void;
}

function isModuleComplete(
  moduleId: number,
  answers: AssessmentAnswers
): boolean {
  const mod = MODULES.find((m) => m.id === moduleId);
  if (!mod) return false;
  const modAnswers = answers[moduleId] || {};
  return mod.items.every((item) => modAnswers[item.id] != null);
}

export function Sidebar({ currentModule, answers, onNavigate }: SidebarProps) {
  return (
    <nav className="hidden lg:flex flex-col gap-1 w-64 flex-shrink-0">
      <div
        className="text-xs font-semibold uppercase tracking-widest mb-3 font-sans"
        style={{ color: "rgba(255,255,255,0.35)", letterSpacing: "0.12em" }}
      >
        Assessment Modules
      </div>
      {MODULES.map((mod) => {
        const complete = isModuleComplete(mod.id, answers);
        const active = mod.id === currentModule;

        return (
          <button
            key={mod.id}
            onClick={() => onNavigate(mod.id)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-150 group"
            style={{
              background: active
                ? "rgba(232,168,56,0.12)"
                : "transparent",
              border: active
                ? "1px solid rgba(232,168,56,0.25)"
                : "1px solid transparent",
            }}
          >
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold transition-all"
              style={
                complete
                  ? {
                      background: "#059669",
                      color: "#fff",
                    }
                  : active
                  ? {
                      background: "#E8A838",
                      color: "#0D1B2A",
                    }
                  : {
                      background: "rgba(255,255,255,0.1)",
                      color: "rgba(255,255,255,0.5)",
                    }
              }
            >
              {complete ? (
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path
                    d="M1.5 5L3.83 7.5L8.5 2.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                mod.id
              )}
            </div>
            <span
              className="text-sm font-sans leading-snug"
              style={{
                color: active
                  ? "#E8A838"
                  : complete
                  ? "rgba(255,255,255,0.7)"
                  : "rgba(255,255,255,0.5)",
                fontWeight: active ? 600 : 400,
              }}
            >
              {mod.name}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
