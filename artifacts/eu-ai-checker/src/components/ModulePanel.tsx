import { useState } from "react";
import type { Module } from "../data/modules";
import type { ModuleAnswers } from "../types";
import { ModuleItem } from "./ModuleItem";
import { ClassificationBanner } from "./ClassificationBanner";

interface ModulePanelProps {
  module: Module;
  answers: ModuleAnswers;
  onChange: (itemId: string, value: import("../types").AnswerValue) => void;
  completedCount: number;
}

export function ModulePanel({
  module,
  answers,
  onChange,
  completedCount,
}: ModulePanelProps) {
  const [expanded, setExpanded] = useState(false);
  const isModule1 = module.id === 1;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2
            className="font-serif text-2xl sm:text-3xl font-bold"
            style={{ color: "#FFFFFF" }}
          >
            {module.name}
          </h2>
          <div
            className="text-sm font-sans px-3 py-1 rounded-full"
            style={{
              background: "rgba(232,168,56,0.12)",
              color: "#E8A838",
              border: "1px solid rgba(232,168,56,0.25)",
            }}
          >
            {completedCount}/{module.items.length} answered
          </div>
        </div>

        <p
          className="text-sm sm:text-base font-sans leading-relaxed"
          style={{ color: "rgba(255,255,255,0.6)" }}
        >
          {module.legalObligation}
        </p>

        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-3 flex items-center gap-2 text-sm font-sans font-medium transition-colors"
          style={{ color: "#E8A838" }}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            style={{
              transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.2s",
            }}
          >
            <path
              d="M2 5L7 9L12 5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {expanded ? "Hide" : "Why does this matter?"}
        </button>

        {expanded && (
          <div
            className="mt-3 rounded-xl p-4 text-sm font-sans leading-relaxed"
            style={{
              background: "rgba(232,168,56,0.06)",
              border: "1px solid rgba(232,168,56,0.15)",
              color: "rgba(255,255,255,0.7)",
            }}
          >
            {module.whyMatters}
          </div>
        )}
      </div>

      <div className="space-y-3">
        {module.items.map((item) => (
          <ModuleItem
            key={item.id}
            item={item}
            answer={answers[item.id] ?? null}
            onChange={onChange}
            isModule1={isModule1}
          />
        ))}
      </div>

      {isModule1 && <ClassificationBanner answers={answers} />}
    </div>
  );
}
