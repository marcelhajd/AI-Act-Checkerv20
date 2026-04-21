import { useState, useEffect } from "react";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { IntakeScreen } from "./components/IntakeScreen";
import { QuestionnaireScreen } from "./components/QuestionnaireScreen";
import { ResultsScreen } from "./components/ResultsScreen";
import { evaluateAssessment } from "./lib/rules";
import {
  saveIntake,
  loadIntake,
  saveQAnswers,
  loadQAnswers,
  saveResult,
  loadResult,
  clearAll,
} from "./lib/storage";
import type { IntakeData, QuestionAnswer, EvaluationResult, Screen } from "./types";

export default function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [intake, setIntake] = useState<IntakeData>({
    company_name: "",
    sector: "",
    company_size: "",
    geography: "",
  });
  const [answers, setAnswers] = useState<QuestionAnswer[]>([]);
  const [result, setResult] = useState<EvaluationResult | null>(null);

  useEffect(() => {
    const savedIntake = loadIntake();
    const savedAnswers = loadQAnswers();
    const savedResult = loadResult();
    if (savedIntake) setIntake(savedIntake);
    if (savedAnswers.length > 0) setAnswers(savedAnswers);
    if (savedResult) setResult(savedResult);
  }, []);

  const handleStart = () => {
    setScreen("intake");
    window.scrollTo({ top: 0 });
  };

  const handleIntakeComplete = (data: IntakeData) => {
    setIntake(data);
    saveIntake(data);
    setScreen("questionnaire");
    window.scrollTo({ top: 0 });
  };

  const handleQuestionnaireComplete = (completedAnswers: QuestionAnswer[]) => {
    setAnswers(completedAnswers);
    saveQAnswers(completedAnswers);
    const evalResult = evaluateAssessment(intake, completedAnswers);
    setResult(evalResult);
    saveResult(evalResult);
    setScreen("results");
    window.scrollTo({ top: 0 });
  };

  const handleRestart = () => {
    clearAll();
    setIntake({ company_name: "", sector: "", company_size: "", geography: "" });
    setAnswers([]);
    setResult(null);
    setScreen("welcome");
    window.scrollTo({ top: 0 });
  };

  const handleBackToQuestionnaire = () => {
    setScreen("questionnaire");
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      {screen === "welcome" && <WelcomeScreen onStart={handleStart} />}
      {screen === "intake" && (
        <IntakeScreen intake={intake} onComplete={handleIntakeComplete} onBack={() => setScreen("welcome")} />
      )}
      {screen === "questionnaire" && (
        <QuestionnaireScreen
          answers={answers}
          onComplete={handleQuestionnaireComplete}
          onBack={() => setScreen("intake")}
        />
      )}
      {screen === "results" && result && (
        <ResultsScreen
          result={result}
          onRestart={handleRestart}
          onBackToQuestionnaire={handleBackToQuestionnaire}
        />
      )}
    </>
  );
}
