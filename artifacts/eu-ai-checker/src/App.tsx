import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { IntakeScreen } from "./components/IntakeScreen";
import { QuestionnaireScreen } from "./components/QuestionnaireScreen";
import { ResultsScreen } from "./components/ResultsScreen";
import { AdminScreen } from "./components/AdminScreen";
import { SessionBar } from "./components/SessionBar";
import { LoginModal } from "./components/LoginModal";
import { DashboardPage } from "./pages/DashboardPage";
import { InventoryPage } from "./pages/InventoryPage";
import { SystemDetailPage } from "./pages/SystemDetailPage";
import { ReportPage } from "./pages/ReportPage";
import { evaluateAssessment as evaluateLocal } from "@workspace/compliance-engine";
import * as api from "./lib/api";
import { buildPayload, upsertSession, createSession, type CheckerSession } from "./lib/sessions";
import {
  apiSaveAnswers,
  apiLoadAnswers,
  loadUAId,
  storeUAId,
  type SavedAnswersPayload,
} from "./lib/userAnswers";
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

interface PreviousSave {
  companyName: string;
  updatedAt: string;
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

  // user_answers previous-save state (shown on WelcomeScreen)
  const [previousSave, setPreviousSave] = useState<PreviousSave | null>(null);

  // Inventory navigation state
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);

  // Auth state — null means "not yet checked"
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);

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

    // Load previous user_answers record for the resume banner
    const uaId = loadUAId();
    if (uaId) {
      apiLoadAnswers(uaId).then((record) => {
        if (!record) return;
        const payload = record.answers as SavedAnswersPayload;
        if (payload?.intake?.company_name) {
          setPreviousSave({
            companyName: payload.intake.company_name,
            updatedAt: record.updated_at,
          });
        }
      }).catch(() => { /* silently ignore if API unavailable */ });
    }

    // Check auth status on mount (so the Inventory button reacts immediately)
    api.getAuthMe().then(({ authenticated }) => {
      setIsAuthenticated(authenticated);
    });

    // Development-safe DB status check — confirms active DB path and row counts
    api.getDbStatus()
      .then((status) => {
        console.info("[DB] Active database:", status.db_path, "| counts:", status.counts);
      })
      .catch(() => {
        console.warn("[DB] Could not reach /api/debug/db-status — API may be unavailable.");
      });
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
      const hasContent = intake.sector || intake.company_size || intake.geography || answers.length > 0;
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

  // Resume previous user_answers — loads intake + answers and jumps to intake screen
  const handleResume = useCallback(() => {
    const uaId = loadUAId();
    if (!uaId) return;
    apiLoadAnswers(uaId).then((record) => {
      if (!record) return;
      const payload = record.answers as SavedAnswersPayload;
      if (!payload?.intake) return;
      const newIntake: IntakeData = {
        company_name: payload.intake.company_name ?? "",
        sector: payload.intake.sector ?? "",
        company_size: payload.intake.company_size ?? "",
        geography: payload.intake.geography ?? "",
      };
      setIntake(newIntake);
      setAnswers(payload.answers ?? []);
      saveIntake(newIntake);
      saveQAnswers(payload.answers ?? []);
      setPreviousSave(null);
      setScreen("intake");
      window.scrollTo({ top: 0 });
      toast.success(`Resumed: ${newIntake.company_name || "previous assessment"}`, { duration: 3000 });
    }).catch(() => {
      toast.error("Could not load previous answers — the API may be unavailable.");
    });
  }, []);

  const handleIntakeComplete = useCallback(async (data: IntakeData) => {
    setIntake(data);
    saveIntake(data);
    try {
      const created = await api.createAssessment(data);
      setAssessmentId(created.id);
      saveAssessmentId(created.id);
    } catch {
      toast.error("Could not create assessment on server. You can continue, but results may not be saved.");
    }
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

    // Persist to user_answers table (fire-and-forget)
    const uaPayload: SavedAnswersPayload = { intake, answers: completedAnswers };
    const existingUaId = loadUAId();
    if (existingUaId) {
      apiSaveAnswers(existingUaId, uaPayload).then((rec) => {
        setPreviousSave({ companyName: intake.company_name, updatedAt: rec.updated_at });
      }).catch(() => {
        toast.warning("Auto-save to server unavailable. Local progress only.");
      });
    } else {
      api.createUserAnswers(uaPayload)
        .then((rec) => {
          storeUAId(rec.id);
          setPreviousSave({ companyName: intake.company_name, updatedAt: rec.updated_at });
        })
        .catch(() => {
          toast.warning("Auto-save to server unavailable. Local progress only.");
        });
    }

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
    } catch {
      toast.error("Could not save to server. Local result shown only.");
    } finally {
      setIsSubmitting(false);
      setScreen("results");
      window.scrollTo({ top: 0 });
    }
  }, [intake, assessmentId]);

  const handleRestart = () => {
    clearAll();
    storeSessionId(null);
    storeUAId(null);
    setIntake({ company_name: "", sector: "", company_size: "", geography: "" });
    setAnswers([]);
    setResult(null);
    setAssessmentId(null);
    setSessionId(null);
    setIsDirty(false);
    setPreviousSave(null);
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

  // Auth handlers
  const handleLoginSuccess = useCallback(() => {
    setIsAuthenticated(true);
    setShowLoginModal(false);
    setSelectedSystemId(null);
    setScreen("dashboard");
    window.scrollTo({ top: 0 });
  }, []);

  const handleLogout = useCallback(async () => {
    await api.logout();
    setIsAuthenticated(false);
    setScreen("welcome");
    setShowLoginModal(false);
    window.scrollTo({ top: 0 });
  }, []);

  // Called by Inventory/Detail pages when a 401 is received mid-session
  const handleRequireReauth = useCallback(() => {
    setIsAuthenticated(false);
    setShowLoginModal(true);
  }, []);

  // Workspace navigation — check auth first, then go to dashboard
  const handleGoToDashboard = useCallback(async () => {
    const { authenticated } = await api.getAuthMe();
    setIsAuthenticated(authenticated);
    if (authenticated) {
      setSelectedSystemId(null);
      setScreen("dashboard");
      window.scrollTo({ top: 0 });
    } else {
      setShowLoginModal(true);
    }
  }, []);

  // Inventory navigation — check auth first
  const handleGoToInventory = useCallback(async () => {
    const { authenticated } = await api.getAuthMe();
    setIsAuthenticated(authenticated);
    if (authenticated) {
      setSelectedSystemId(null);
      setScreen("inventory");
      window.scrollTo({ top: 0 });
    } else {
      setShowLoginModal(true);
    }
  }, []);

  const handleViewSystem = useCallback((id: string) => {
    setSelectedSystemId(id);
    setScreen("system_detail");
    window.scrollTo({ top: 0 });
  }, []);

  const handleBackFromDetail = useCallback(() => {
    setScreen("inventory");
    window.scrollTo({ top: 0 });
  }, []);

  const handleViewReport = useCallback(() => {
    setScreen("report");
    window.scrollTo({ top: 0 });
  }, []);

  const handleBackFromReport = useCallback(() => {
    setScreen("system_detail");
    window.scrollTo({ top: 0 });
  }, []);

  const showSessionBar = screen === "questionnaire" || screen === "results";

  return (
    <>
      {showLoginModal && (
        <LoginModal
          onSuccess={handleLoginSuccess}
          onClose={() => setShowLoginModal(false)}
        />
      )}
      {screen === "welcome" && (
        <WelcomeScreen
          onStart={handleStart}
          previousSave={previousSave}
          onResume={handleResume}
          onAdmin={() => setScreen("admin")}
        />
      )}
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
      {screen === "admin" && (
        <AdminScreen onBack={() => setScreen("welcome")} />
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
            assessmentId={assessmentId}
            onRestart={handleRestart}
            onBackToQuestionnaire={handleBackToQuestionnaire}
            onGoToInventory={handleGoToInventory}
          />
        </>
      )}
      {screen === "dashboard" && (
        <DashboardPage
          onInventory={() => { setSelectedSystemId(null); setScreen("inventory"); window.scrollTo({ top: 0 }); }}
          onNewAssessment={() => { setScreen("welcome"); window.scrollTo({ top: 0 }); }}
          onViewSystem={handleViewSystem}
          onLogout={handleLogout}
          onRequireReauth={handleRequireReauth}
        />
      )}
      {screen === "inventory" && (
        <InventoryPage
          onBack={() => { setScreen("welcome"); window.scrollTo({ top: 0 }); }}
          onDashboard={() => { setScreen("dashboard"); window.scrollTo({ top: 0 }); }}
          onViewSystem={handleViewSystem}
          onLogout={handleLogout}
          onRequireReauth={handleRequireReauth}
        />
      )}
      {screen === "system_detail" && selectedSystemId && (
        <SystemDetailPage
          systemId={selectedSystemId}
          onBack={handleBackFromDetail}
          onLogout={handleLogout}
          onRequireReauth={handleRequireReauth}
          onViewReport={handleViewReport}
        />
      )}
      {screen === "report" && selectedSystemId && (
        <ReportPage
          systemId={selectedSystemId}
          onBack={handleBackFromReport}
        />
      )}
    </>
  );
}
