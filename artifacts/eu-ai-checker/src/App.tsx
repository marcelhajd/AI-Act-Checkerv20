import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { IntakeScreen } from "./components/IntakeScreen";
import { QuestionnaireScreen } from "./components/QuestionnaireScreen";
import { ResultsScreen } from "./components/ResultsScreen";
import { SessionBar } from "./components/SessionBar";
import { evaluateAssessment as evaluateLocal } from "./lib/rules";
import * as api from "./lib/api";
import { buildPayload, upsertSession, createSession, type CheckerSession } from "./lib/sessions";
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

const SESSION_ID_KEY = "ai_act_session_id_v2";

function loadSessionId(): string | null {
  try { return localStorage.getItem(SESSION_ID_KEY); } catch { return null; }
}
function storeSessionId(id: string | null): void {
  try {
    if (id) localStorage.setItem(SESSION_ID_KEY, id);
    else localStorage.removeItem(SESSION_ID_KEY);
  } catch { }
}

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

  // Session persistence state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstMount = useRef(true);

  // Restore from localStorage on mount
  useEffect(() => {
    const savedIntake = loadIntake();
    const savedAnswers = loadQAnswers();
    const savedResult = loadResult();
    const savedAssessmentId = loadAssessmentId();
    const savedSessionId = loadSessionId();
    if (savedIntake) setIntake(savedIntake);
    if (savedAnswers.length > 0) setAnswers(savedAnswers);
    if (savedResult) setResult(savedResult);
    if (savedAssessmentId) setAssessmentId(savedAssessmentId);
    if (savedSessionId) setSessionId(savedSessionId);
  }, []);

  // Autosave with 2s debounce whenever intake or answers change (after first mount)
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    setIsDirty(true);
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(async () => {
      const hasContent = intake.company_name.trim() || answers.length > 0;
      if (!hasContent) return;
      try {
        const payload = buildPayload(intake, answers);
        const currentId = loadSessionId();
        const session = currentId
          ? await upsertSession(currentId, payload)
          : await createSession(payload);
        setSessionId(session.id);
        storeSessionId(session.id);
        setIsDirty(false);
      } catch {
        // Autosave silently fails — user can manually save
      }
    }, 2000);
    return () => { if (autosaveTimer.current) clearTimeout(autosaveTimer.current); };
  }, [intake, answers]);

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
    } catch { /* continue offline */ }
    setScreen("questionnaire");
    window.scrollTo({ top: 0 });
  }, []);

  const handleQuestionnaireComplete = useCallback(async (completedAnswers: QuestionAnswer[]) => {
    setAnswers(completedAnswers);
    saveQAnswers(completedAnswers);

    const localResult = evaluateLocal(intake, completedAnswers);
    setResult(localResult);
    saveResult(localResult);
    setIsSubmitting(true);

    try {
      let currentId = assessmentId;
      if (!currentId) {
        const created = await api.createAssessment(intake);
        currentId = created.id;
        setAssessmentId(currentId);
        saveAssessmentId(currentId);
      }
      await api.saveAnswers(currentId, completedAnswers);
      const serverResult = await api.evaluateAssessment(currentId);
      setResult(serverResult);
      saveResult(serverResult);
      toast.success("Results saved", {
        description: `Persisted to database · ${currentId.slice(0, 8)}…`,
        duration: 4000,
      });
    } catch (err) {
      toast.warning("Saved locally only", {
        description: "Could not reach the API server. Results shown from local computation.",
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
    storeSessionId(null);
    setIntake({ company_name: "", sector: "", company_size: "", geography: "" });
    setAnswers([]);
    setResult(null);
    setAssessmentId(null);
    setSessionId(null);
    setIsDirty(false);
    setScreen("welcome");
    window.scrollTo({ top: 0 });
  };

  const handleBackToQuestionnaire = () => {
    setScreen("questionnaire");
    window.scrollTo({ top: 0 });
  };

  // Session bar callbacks
  const handleSessionSaved = useCallback((session: CheckerSession) => {
    setSessionId(session.id);
    storeSessionId(session.id);
    setIsDirty(false);
    toast.success("Session saved", { duration: 2500 });
  }, []);

  const handleSessionLoaded = useCallback((session: CheckerSession) => {
    const { company_name, sector, company_size, geography, answers: loadedAnswers } = session.payload;
    const newIntake: IntakeData = { company_name, sector, company_size, geography };
    setIntake(newIntake);
    setAnswers(loadedAnswers);
    saveIntake(newIntake);
    saveQAnswers(loadedAnswers);
    setSessionId(session.id);
    storeSessionId(session.id);
    setIsDirty(false);
    setResult(null);
    if (screen === "welcome") setScreen("intake");
    toast.success(`Session loaded: ${session.payload.company_name || "Unnamed"}`, { duration: 3000 });
  }, [screen]);

  const showSessionBar = screen === "questionnaire" || screen === "results";

  return (
    <>
      {screen === "welcome" && <WelcomeScreen onStart={handleStart} />}
      {screen === "intake" && (
        <IntakeScreen intake={intake} onComplete={handleIntakeComplete} onBack={() => setScreen("welcome")} />
      )}
      {screen === "questionnaire" && (
        <div className="min-h-screen flex flex-col" style={{ background: "#0D1B2A" }}>
          {showSessionBar && (
            <SessionBar
              intake={intake}
              answers={answers}
              sessionId={sessionId}
              isDirty={isDirty}
              onSessionSaved={handleSessionSaved}
              onSessionLoaded={handleSessionLoaded}
              onSessionIdChange={setSessionId}
            />
          )}
          <QuestionnaireScreen
            answers={answers}
            isSubmitting={isSubmitting}
            onComplete={handleQuestionnaireComplete}
            onBack={() => setScreen("intake")}
          />
        </div>
      )}
      {screen === "results" && result && (
        <>
          {showSessionBar && (
            <div style={{ background: "#0D1B2A" }}>
              <SessionBar
                intake={intake}
                answers={answers}
                sessionId={sessionId}
                isDirty={isDirty}
                onSessionSaved={handleSessionSaved}
                onSessionLoaded={handleSessionLoaded}
                onSessionIdChange={setSessionId}
              />
            </div>
          )}
          <ResultsScreen
            result={result}
            onRestart={handleRestart}
            onBackToQuestionnaire={handleBackToQuestionnaire}
          />
        </>
      )}
    </>
  );
}
