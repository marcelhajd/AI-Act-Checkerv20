import { useState, useEffect } from "react";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { WizardScreen } from "./components/WizardScreen";
import { ResultsScreen } from "./components/ResultsScreen";
import { calculateResults } from "./lib/scoring";
import { saveAnswers, loadAnswers, clearAnswers } from "./lib/storage";
import type { AssessmentAnswers, AnswerValue, Screen } from "./types";

export default function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [currentModule, setCurrentModule] = useState(1);
  const [answers, setAnswers] = useState<AssessmentAnswers>({});

  useEffect(() => {
    const saved = loadAnswers();
    if (saved && Object.keys(saved).length > 0) {
      setAnswers(saved);
    }
  }, []);

  const handleAnswerChange = (
    moduleId: number,
    itemId: string,
    value: AnswerValue
  ) => {
    setAnswers((prev) => {
      const updated: AssessmentAnswers = {
        ...prev,
        [moduleId]: {
          ...prev[moduleId],
          [itemId]: value,
        },
      };
      if (value === null) {
        const modAnswers = { ...(updated[moduleId] || {}) };
        delete modAnswers[itemId];
        updated[moduleId] = modAnswers;
      }
      saveAnswers(updated);
      return updated;
    });
  };

  const handleNavigate = (moduleId: number) => {
    if (moduleId < 1 || moduleId > 10) return;
    setCurrentModule(moduleId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStart = () => {
    setScreen("wizard");
    setCurrentModule(1);
    window.scrollTo({ top: 0 });
  };

  const handleViewResults = () => {
    setScreen("results");
    window.scrollTo({ top: 0 });
  };

  const handleRestart = () => {
    clearAnswers();
    setAnswers({});
    setCurrentModule(1);
    setScreen("welcome");
    window.scrollTo({ top: 0 });
  };

  const handleBackToWizard = () => {
    setScreen("wizard");
    window.scrollTo({ top: 0 });
  };

  const results = calculateResults(answers);

  return (
    <>
      {screen === "welcome" && <WelcomeScreen onStart={handleStart} />}
      {screen === "wizard" && (
        <WizardScreen
          answers={answers}
          currentModule={currentModule}
          onAnswerChange={handleAnswerChange}
          onNavigate={handleNavigate}
          onViewResults={handleViewResults}
        />
      )}
      {screen === "results" && (
        <ResultsScreen
          results={results}
          onRestart={handleRestart}
          onBackToWizard={handleBackToWizard}
        />
      )}
    </>
  );
}
