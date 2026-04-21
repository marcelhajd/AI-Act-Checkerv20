import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { IntakeScreen } from "./components/IntakeScreen";
import { QuestionnaireScreen } from "./components/QuestionnaireScreen";
import { ResultsScreen } from "./components/ResultsScreen";
import { evaluateAssessment as evaluateLocal } from "./lib/rules";
import * as api from "./lib/api";
import {
  saveIntake,
  loadIntake,
  saveQAnswers,
  loadQAnswers,
  saveResult,
  loadResult,
  saveAssessmentId,
  loadAssessmentId,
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
  const [assessmentId, setAssessmentId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const savedIntake = loadIntake();
    const savedAnswers = loadQAnswers();
    const savedResult = loadResult();
    const savedId = loadAssessmentId();
    if (savedIntake) setIntake(savedIntake);
    if (savedAnswers.length > 0) setAnswers(savedAnswers);
    if (savedResult) setResult(savedResult);
    if (savedId) setAssessmentId(savedId);
  }, []);

  const handleStart = () => {
    setScreen("intake");
    window.scrollTo({ top: 0 });
  };

  const handleIntakeComplete = useCallback(async (data: IntakeData) => {
    setIntake(data);
    saveIntake(data);

    try {
      const created = await api.createAssessment(data);
      setAssessmentId(created.id);
      saveAssessmentId(created.id);
    } catch {
      // API unavailable — continue offline; assessment will still work client-side
    }

    setScreen("questionnaire");
    window.scrollTo({ top: 0 });
  }, []);

  const handleQuestionnaireComplete = useCallback(async (completedAnswers: QuestionAnswer[]) => {
    setAnswers(completedAnswers);
    saveQAnswers(completedAnswers);

    // Compute result locally immediately so we can show results even if API fails
    const localResult = evaluateLocal(intake, completedAnswers);
    setResult(localResult);
    saveResult(localResult);

    setIsSubmitting(true);

    try {
      let currentId = assessmentId;

      // Create assessment if we don't have an ID yet (e.g. offline during intake)
      if (!currentId) {
        const created = await api.createAssessment(intake);
        currentId = created.id;
        setAssessmentId(currentId);
        saveAssessmentId(currentId);
      }

      // Persist answers to DB
      await api.saveAnswers(currentId, completedAnswers);

      // Run server-side evaluate + persist result + gaps in one transaction
      const serverResult = await api.evaluateAssessment(currentId);

      // Update local state with the server's authoritative result
      setResult(serverResult);
      saveResult(serverResult);

      toast.success("Results saved", {
        description: `Assessment persisted · ID ${currentId.slice(0, 8)}…`,
        duration: 4000,
      });
    } catch (err) {
      // API failed — local result is already displayed; show a non-blocking warning
      toast.warning("Saved locally only", {
        description: "Could not reach the API server. Results are shown from local computation.",
        duration: 5000,
      });
      console.warn("API evaluate failed:", err);
    } finally {
      setIsSubmitting(false);
      setScreen("results");
      window.scrollTo({ top: 0 });
    }
  }, [intake, assessmentId]);

  const handleRestart = () => {
    clearAll();
    setIntake({ company_name: "", sector: "", company_size: "", geography: "" });
    setAnswers([]);
    setResult(null);
    setAssessmentId(null);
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
          isSubmitting={isSubmitting}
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
