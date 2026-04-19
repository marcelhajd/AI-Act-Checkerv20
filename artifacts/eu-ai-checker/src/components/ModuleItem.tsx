import { useState } from "react";
import type { ChecklistItem } from "../data/modules";
import type { AnswerValue } from "../types";

interface ModuleItemProps {
  item: ChecklistItem;
  answer: AnswerValue;
  onChange: (itemId: string, value: AnswerValue) => void;
  isModule1?: boolean;
}

export function ModuleItem({
  item,
  answer,
  onChange,
  isModule1 = false,
}: ModuleItemProps) {
  const [showTooltip, setShowTooltip] = useState(false);

  const options: { value: AnswerValue; label: string; color: string }[] =
    isModule1
      ? [
          { value: "yes", label: "Yes", color: "#059669" },
          { value: "no", label: "No", color: "#6B7280" },
          { value: "unsure", label: "Unsure", color: "#D97706" },
        ]
      : [
          { value: "yes", label: "Yes", color: "#059669" },
          { value: "partial", label: "Partial", color: "#D97706" },
          { value: "no", label: "No", color: "#DC2626" },
        ];

  return (
    <div
      className="rounded-xl p-4 transition-all duration-150"
      style={{
        background: "rgba(255,255,255,0.03)",
        border: `1px solid ${answer ? "rgba(232,168,56,0.2)" : "rgba(255,255,255,0.07)"}`,
      }}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="flex items-start gap-2">
            <p
              className="text-sm sm:text-base font-sans leading-relaxed flex-1"
              style={{ color: "rgba(255,255,255,0.85)" }}
            >
              {item.text}
            </p>
            <div className="relative flex-shrink-0 mt-0.5">
              <button
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
                onFocus={() => setShowTooltip(true)}
                onBlur={() => setShowTooltip(false)}
                onClick={() => setShowTooltip(!showTooltip)}
                className="w-5 h-5 rounded-full flex items-center justify-center text-xs transition-colors"
                style={{
                  background: "rgba(232,168,56,0.15)",
                  color: "#E8A838",
                  border: "1px solid rgba(232,168,56,0.3)",
                }}
                aria-label="Article reference"
              >
                ℹ
              </button>
              {showTooltip && (
                <div
                  className="absolute right-0 top-7 z-50 rounded-lg px-3 py-2 text-xs shadow-xl w-64"
                  style={{
                    background: "#0D1B2A",
                    border: "1px solid rgba(232,168,56,0.3)",
                    color: "#E8A838",
                  }}
                >
                  {item.articleRef}
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2 mt-3 flex-wrap">
            {options.map((opt) => (
              <button
                key={opt.value}
                onClick={() =>
                  onChange(item.id, answer === opt.value ? null : opt.value)
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 font-sans"
                style={
                  answer === opt.value
                    ? {
                        background: opt.color,
                        color: "#fff",
                        border: `1px solid ${opt.color}`,
                        boxShadow: `0 0 0 2px ${opt.color}33`,
                      }
                    : {
                        background: "transparent",
                        color: "rgba(255,255,255,0.5)",
                        border: "1px solid rgba(255,255,255,0.15)",
                      }
                }
              >
                {answer === opt.value && (
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 10 10"
                    fill="none"
                  >
                    <path
                      d="M1.5 5L3.83 7.5L8.5 2.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
