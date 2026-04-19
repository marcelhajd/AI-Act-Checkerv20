import { MODULES } from "../data/modules";
import type { AssessmentAnswers } from "../types";

interface ProgressBarProps {
  currentModule: number;
  answers: AssessmentAnswers;
}

export function ProgressBar({ currentModule, answers }: ProgressBarProps) {
  const totalItems = MODULES.reduce((acc, m) => acc + m.items.length, 0);
  const answeredItems = MODULES.reduce((acc, m) => {
    const modAnswers = answers[m.id] || {};
    return acc + m.items.filter((item) => modAnswers[item.id] != null).length;
  }, 0);
  const pct = Math.round((answeredItems / totalItems) * 100);

  return (
    <div
      className="lg:hidden sticky top-0 z-40 px-4 py-3"
      style={{
        background: "#0D1B2A",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      <div className="flex items-center justify-between mb-2">
        <span
          className="text-sm font-sans font-medium"
          style={{ color: "rgba(255,255,255,0.7)" }}
        >
          Step {currentModule} of {MODULES.length}
        </span>
        <span
          className="text-sm font-sans font-semibold"
          style={{ color: "#E8A838" }}
        >
          {pct}% answered
        </span>
      </div>
      <div
        className="w-full h-1.5 rounded-full overflow-hidden"
        style={{ background: "rgba(255,255,255,0.1)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: "#E8A838" }}
        />
      </div>
    </div>
  );
}
