import { MODULES } from "../data/modules";
import type { AssessmentAnswers, AnswerValue } from "../types";
import { Sidebar } from "./Sidebar";
import { ProgressBar } from "./ProgressBar";
import { ModulePanel } from "./ModulePanel";
import { Logo } from "./Logo";
import { Footer } from "./Footer";

interface WizardScreenProps {
  answers: AssessmentAnswers;
  currentModule: number;
  onAnswerChange: (moduleId: number, itemId: string, value: AnswerValue) => void;
  onNavigate: (moduleId: number) => void;
  onViewResults: () => void;
}

export function WizardScreen({
  answers,
  currentModule,
  onAnswerChange,
  onNavigate,
  onViewResults,
}: WizardScreenProps) {
  const mod = MODULES.find((m) => m.id === currentModule)!;
  const modAnswers = answers[currentModule] || {};

  const completedCount = mod.items.filter(
    (item) => modAnswers[item.id] != null
  ).length;

  const handleAnswerChange = (itemId: string, value: AnswerValue) => {
    onAnswerChange(currentModule, itemId, value);
  };

  const totalAnswered = MODULES.reduce((acc, m) => {
    const ma = answers[m.id] || {};
    return acc + m.items.filter((item) => ma[item.id] != null).length;
  }, 0);
  const totalItems = MODULES.reduce((acc, m) => acc + m.items.length, 0);
  const hasEnoughAnswers = totalAnswered >= Math.floor(totalItems * 0.5);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "#0D1B2A" }}
    >
      <header
        className="sticky top-0 z-50 hidden lg:flex items-center justify-between px-8 py-4"
        style={{
          background: "#0D1B2A",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <Logo size="sm" />
        {hasEnoughAnswers && (
          <button
            onClick={onViewResults}
            className="flex items-center gap-2 px-5 py-2 rounded-lg font-sans font-semibold text-sm transition-all duration-200 hover:scale-105"
            style={{ background: "#E8A838", color: "#0D1B2A" }}
          >
            View Results
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M3 8H13M13 8L9 4M13 8L9 12"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </header>

      <ProgressBar currentModule={currentModule} answers={answers} />

      <div className="flex-1 flex">
        <div className="hidden lg:block p-8 pt-6">
          <Sidebar
            currentModule={currentModule}
            answers={answers}
            onNavigate={onNavigate}
          />
        </div>

        <main
          className="flex-1 px-4 sm:px-8 py-6 lg:py-8 max-w-3xl"
          style={{ minWidth: 0 }}
        >
          <ModulePanel
            module={mod}
            answers={modAnswers}
            onChange={handleAnswerChange}
            completedCount={completedCount}
          />

          <div className="flex items-center justify-between mt-8 gap-4">
            <button
              onClick={() => onNavigate(currentModule - 1)}
              disabled={currentModule === 1}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-sans font-medium text-sm transition-all duration-150 disabled:opacity-30"
              style={{
                background: "rgba(255,255,255,0.08)",
                color: "rgba(255,255,255,0.7)",
                border: "1px solid rgba(255,255,255,0.12)",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M13 8H3M3 8L7 4M3 8L7 12"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Back
            </button>

            <div className="flex items-center gap-2">
              {currentModule === MODULES.length ? (
                <button
                  onClick={onViewResults}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-sans font-semibold text-sm transition-all duration-200 hover:scale-105"
                  style={{ background: "#E8A838", color: "#0D1B2A" }}
                >
                  View Results
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M3 8H13M13 8L9 4M13 8L9 12"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              ) : (
                <button
                  onClick={() => onNavigate(currentModule + 1)}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-sans font-semibold text-sm transition-all duration-200 hover:opacity-90"
                  style={{ background: "#E8A838", color: "#0D1B2A" }}
                >
                  Next Module
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M3 8H13M13 8L9 4M13 8L9 12"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {hasEnoughAnswers && currentModule < MODULES.length && (
            <div className="mt-4 text-center">
              <button
                onClick={onViewResults}
                className="text-sm font-sans underline"
                style={{ color: "rgba(232,168,56,0.7)" }}
              >
                Skip to results
              </button>
            </div>
          )}
        </main>
      </div>

      <Footer />
    </div>
  );
}
