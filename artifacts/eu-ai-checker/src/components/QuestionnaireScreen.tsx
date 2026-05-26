import { useState, useEffect } from "react";
import { QUESTIONS } from "@workspace/compliance-engine";
import { Logo } from "./Logo";
import { Footer } from "./Footer";
import type { QuestionAnswer, Question } from "../types";

interface Props {
  answers: QuestionAnswer[];
  isSubmitting?: boolean;
  onComplete: (answers: QuestionAnswer[]) => void;
  onBack: () => void;
}

function getVisibleQuestions(answers: QuestionAnswer[]): Question[] {
  return QUESTIONS.filter((q) => {
    if (!q.skipIf) return true;
    const val = answers.find((a) => a.question_id === q.skipIf!.question_id)?.value ?? "";
    return !q.skipIf.values.includes(val);
  });
}

function ProgressBar({ current, total }: { current: number; total: number }) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex-1 h-1.5 rounded-full overflow-hidden"
        style={{ background: "rgba(255,255,255,0.1)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: "#E8A838" }}
        />
      </div>
      <span className="text-xs font-sans" style={{ color: "rgba(255,255,255,0.4)", minWidth: 60 }}>
        {current} / {total}
      </span>
    </div>
  );
}

export function QuestionnaireScreen({ answers: initialAnswers, isSubmitting = false, onComplete, onBack }: Props) {
  const [answers, setAnswers] = useState<QuestionAnswer[]>(initialAnswers);
  const lastAnsweredIndex = Math.max(
    0,
    getVisibleQuestions(initialAnswers).findIndex((q) =>
      !initialAnswers.find((a) => a.question_id === q.id)
    ) - 1
  );
  const [currentIndex, setCurrentIndex] = useState(
    lastAnsweredIndex >= 0 ? lastAnsweredIndex : getVisibleQuestions(initialAnswers).length - 1
  );
  const [textValue, setTextValue] = useState(() => {
    const first = QUESTIONS[0];
    return initialAnswers.find((a) => a.question_id === first?.id)?.value ?? "";
  });

  const visibleQuestions = getVisibleQuestions(answers);
  const currentQuestion = visibleQuestions[currentIndex];
  const totalVisible = visibleQuestions.length;

  // Sync textarea value whenever the current question changes
  useEffect(() => {
    const stored = answers.find((a) => a.question_id === currentQuestion?.id)?.value ?? "";
    setTextValue(stored);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex]);

  const getCurrentAnswer = (): string => {
    return answers.find((a) => a.question_id === currentQuestion?.id)?.value ?? "";
  };

  const setAnswer = (question_id: string, value: string) => {
    setAnswers((prev) => {
      const filtered = prev.filter((a) => a.question_id !== question_id);
      return [...filtered, { question_id, value }];
    });
  };

  const canAdvance = (): boolean => {
    if (!currentQuestion) return false;
    const answer = answers.find((a) => a.question_id === currentQuestion.id)?.value ?? "";
    if (currentQuestion.type === "text") return answer.trim().length > 2;
    return answer !== "";
  };

  const handleNext = () => {
    if (currentIndex < totalVisible - 1) {
      setCurrentIndex((i) => i + 1);
      setTextValue("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      onComplete(answers);
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
      setTextValue("");
    } else {
      onBack();
    }
  };

  const handleOptionSelect = (value: string) => {
    setAnswer(currentQuestion.id, value);
  };

  const handleTextChange = (value: string) => {
    setTextValue(value);
    setAnswer(currentQuestion.id, value.trim());
  };

  if (!currentQuestion) return null;

  const currentAnswer = getCurrentAnswer();
  const isLastQuestion = currentIndex === totalVisible - 1;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#0D1B2A" }}>
      <header
        className="sticky top-0 z-50 px-6 py-4"
        style={{
          background: "#0D1B2A",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div className="max-w-2xl mx-auto flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Logo size="sm" />
            <div className="flex items-center gap-2">
              <span
                className="text-xs font-semibold font-sans px-2 py-1 rounded-md"
                style={{ background: "rgba(232,168,56,0.15)", color: "#E8A838" }}
              >
                Step 2 of 3
              </span>
            </div>
          </div>
          <ProgressBar current={currentIndex + 1} total={totalVisible} />
        </div>
      </header>

      <main className="flex-1 px-4 py-10 max-w-2xl mx-auto w-full">
        <div
          className="rounded-2xl p-8"
          style={{
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <div className="mb-2">
            <span className="text-xs font-sans font-semibold" style={{ color: "rgba(255,255,255,0.3)" }}>
              Question {currentIndex + 1} of {totalVisible}
            </span>
          </div>

          <h2 className="text-xl font-bold font-sans mb-2" style={{ color: "#FFFFFF" }}>
            {currentQuestion.text}
          </h2>

          {currentQuestion.subtext && (
            <p className="text-sm font-sans mb-6" style={{ color: "rgba(255,255,255,0.5)" }}>
              {currentQuestion.subtext}
            </p>
          )}

          {!currentQuestion.subtext && <div className="mb-6" />}

          {currentQuestion.type === "text" && (
            <div style={{ position: "relative" }}>
              <textarea
                rows={4}
                placeholder="Type your answer here…"
                value={textValue}
                maxLength={500}
                onChange={(e) => handleTextChange(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-sm font-sans resize-none outline-none transition-all"
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "#FFFFFF",
                  paddingBottom: "2rem",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  bottom: "0.5rem",
                  right: "0.75rem",
                  fontSize: "0.7rem",
                  color: (textValue || currentAnswer).length > 450
                    ? "#F59E0B"
                    : "rgba(255,255,255,0.3)",
                  fontFamily: "Inter, sans-serif",
                }}
              >
                {(textValue || currentAnswer).length} / 500
              </div>
            </div>
          )}

          {(currentQuestion.type === "single_choice" || currentQuestion.type === "yes_no_partial") &&
            currentQuestion.options && (
              <div className="space-y-2">
                {currentQuestion.options.map((opt) => {
                  const isSelected = currentAnswer === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => handleOptionSelect(opt.value)}
                      className="w-full text-left p-4 rounded-xl transition-all"
                      style={{
                        background: isSelected ? "rgba(232,168,56,0.1)" : "rgba(255,255,255,0.03)",
                        border: isSelected
                          ? "1px solid rgba(232,168,56,0.6)"
                          : "1px solid rgba(255,255,255,0.08)",
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="mt-0.5 w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center"
                          style={{
                            borderColor: isSelected ? "#E8A838" : "rgba(255,255,255,0.25)",
                            background: isSelected ? "#E8A838" : "transparent",
                          }}
                        >
                          {isSelected && (
                            <div className="w-1.5 h-1.5 rounded-full" style={{ background: "#0D1B2A" }} />
                          )}
                        </div>
                        <div className="flex-1">
                          <div
                            className="text-sm font-semibold font-sans"
                            style={{ color: isSelected ? "#E8A838" : "rgba(255,255,255,0.85)" }}
                          >
                            {opt.label}
                          </div>
                          {opt.description && (
                            <div
                              className="text-xs font-sans mt-1"
                              style={{ color: "rgba(255,255,255,0.45)" }}
                            >
                              {opt.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

          {currentQuestion.articleRef && (
            <div
              className="mt-6 flex items-center gap-2 text-xs font-sans"
              style={{ color: "rgba(232,168,56,0.6)" }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.2" />
                <path d="M6 5V9M6 3.5V4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
              {currentQuestion.articleRef}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between">
          <button
            onClick={handleBack}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-sans font-medium transition-all hover:opacity-80"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "rgba(255,255,255,0.6)",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 12L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back
          </button>

          <button
            onClick={handleNext}
            disabled={!canAdvance() || isSubmitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-sans font-semibold transition-all"
            style={{
              background: canAdvance() && !isSubmitting ? "#E8A838" : "rgba(255,255,255,0.08)",
              color: canAdvance() && !isSubmitting ? "#0D1B2A" : "rgba(255,255,255,0.25)",
              cursor: canAdvance() && !isSubmitting ? "pointer" : "not-allowed",
              boxShadow: canAdvance() && !isSubmitting ? "0 4px 16px rgba(232,168,56,0.25)" : "none",
              minWidth: 140,
              justifyContent: "center",
            }}
          >
            {isSubmitting ? (
              <>
                <svg
                  width="15" height="15" viewBox="0 0 15 15" fill="none"
                  style={{ animation: "spin 0.8s linear infinite" }}
                >
                  <circle cx="7.5" cy="7.5" r="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="28" strokeDashoffset="10" />
                </svg>
                Saving…
              </>
            ) : (
              <>
                {isLastQuestion ? "View Results" : "Next Question"}
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </>
            )}
          </button>
        </div>

        <div className="mt-8 grid grid-cols-5 gap-1.5">
          {visibleQuestions.map((_, i) => {
            const qId = visibleQuestions[i].id;
            const answered = answers.find((a) => a.question_id === qId);
            return (
              <div
                key={i}
                className="h-1.5 rounded-full cursor-pointer transition-all"
                onClick={() => setCurrentIndex(i)}
                style={{
                  background:
                    i === currentIndex
                      ? "#E8A838"
                      : answered
                      ? "rgba(232,168,56,0.4)"
                      : "rgba(255,255,255,0.08)",
                }}
              />
            );
          })}
        </div>
      </main>

      <Footer />
    </div>
  );
}
