import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Compass,
  Moon,
  Sun,
  Users,
} from 'lucide-react';
import { CalibrationSheet, type Calibration } from './components/CalibrationSheet';
import { CrewView } from './components/CrewView';
import { PathsView } from './components/PathsView';
import { ProgressView } from './components/ProgressView';
import { DamagedDataNotice, SaveFailedNotice, UnreadDataScreen } from './components/StorageNotices';
import { TodayView } from './components/TodayView';
import { UnfinishedWorkoutScreen } from './components/UnfinishedWorkoutScreen';
import { WorkoutPlayer } from './components/WorkoutPlayer';
import {
  calculateCalibration,
  computeEstimated1Rm,
  computeLevelFromXp,
  createInitialState,
} from './data/calilevelData';
import {
  AppState,
  CompletedSession,
  FocusMode,
  LiftId,
  LocalChallenge,
  PathKey,
  TabKey,
  WorkoutPlan,
  WorkoutProgress,
} from './types';
import { mergeBackup } from './utils/backup';
import { clearWorkout, loadAppState, saveAppState, saveWorkout } from './utils/storage';
import { minimizeApp, setStatusBar, useBackButton } from './utils/native';
import { buildSession } from './utils/workout';

const NAV_ITEMS: { key: TabKey; label: string; icon: typeof Activity }[] = [
  { key: 'today', label: 'Today', icon: Activity },
  { key: 'paths', label: 'Paths', icon: Compass },
  { key: 'progress', label: 'Progress', icon: BarChart3 },
  { key: 'crew', label: 'Crew', icon: Users },
];

export default function App() {
  const [loaded, setLoaded] = useState(loadAppState);
  const [retried, setRetried] = useState(false);

  if (loaded.status === 'unread') {
    return (
      <UnreadDataScreen
        retried={retried}
        onRetry={() => {
          setRetried(true);
          setLoaded(loadAppState());
        }}
      />
    );
  }
  return <LoadedApp initialState={loaded.state} damaged={loaded.damaged} initialUnfinished={loaded.unfinished} />;
}

interface LoadedAppProps {
  initialState: AppState;
  damaged: boolean;
  initialUnfinished: WorkoutProgress | null;
}

function LoadedApp({ initialState, damaged, initialUnfinished }: LoadedAppProps) {
  const [state, setState] = useState<AppState>(initialState);
  const [showDamaged, setShowDamaged] = useState(damaged);
  const [saveFailed, setSaveFailed] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [activePath, setActivePath] = useState<PathKey>('skills');
  const [activeWorkout, setActiveWorkout] = useState<WorkoutPlan | null>(null);
  const [unfinished, setUnfinished] = useState(initialUnfinished);
  // The running workout. Not null: it is not in the history yet, so its saved copy must stay.
  const progressRef = useRef(initialUnfinished);
  const [progressFailed, setProgressFailed] = useState(false);
  const [showCalibration, setShowCalibration] = useState(!initialState.profile.calibrated);
  const [toast, setToast] = useState<string | null>(null);

  // Sync theme class on <html> for Tailwind v4 @custom-variant dark
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.theme === 'night';
    root.classList.toggle('dark', isDark);
    setStatusBar(isDark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0E1012' : '#F2F3F5');
    }
  }, [state.theme]);

  const persist = (next: AppState): boolean => {
    const saved = saveAppState(next);
    setSaveFailed(!saved);
    if (saved && !progressRef.current) clearWorkout();
    return saved;
  };

  // Opening the app saves nothing: only a change does.
  // A layout effect, so that a message of success is never seen when the save failed.
  useLayoutEffect(() => {
    if (state !== initialState) persist(state);
  }, [state, initialState]);

  useBackButton(() => (activeTab === 'today' ? minimizeApp() : setActiveTab('today')));

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2400);
  };

  const handleRetrySave = () => {
    if (persist(state)) showToast('Everything is saved');
  };

  const levelInfo = computeLevelFromXp(state.profile.xp);

  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'daylight' ? 'night' : 'daylight',
    }));
  };

  const handleSetFocus = (focus: FocusMode) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, focus },
    }));
  };

  const handleJumpToPath = (path: PathKey) => {
    setActivePath(path);
    setActiveTab('paths');
  };

  const handleToggleSkillStep = (stepId: string) => {
    setState((prev) => {
      const already = prev.masteredStepIds.includes(stepId);
      const nextMastered = already
        ? prev.masteredStepIds.filter((id) => id !== stepId)
        : [...prev.masteredStepIds, stepId];
      const nextXp = Math.max(0, prev.profile.xp + (already ? -80 : 80));
      const nextLevel = computeLevelFromXp(nextXp).level;
      return {
        ...prev,
        masteredStepIds: nextMastered,
        profile: { ...prev.profile, xp: nextXp, level: nextLevel },
      };
    });
    showToast(
      state.masteredStepIds.includes(stepId)
        ? 'Step unmarked'
        : 'Step mastered · +80 XP',
    );
  };

  const handleToggleCircuitComplete = (circuitId: string) => {
    setState((prev) => {
      const already = prev.completedCircuitIds.includes(circuitId);
      const nextIds = already
        ? prev.completedCircuitIds.filter((id) => id !== circuitId)
        : [...prev.completedCircuitIds, circuitId];
      const nextXp = Math.max(0, prev.profile.xp + (already ? -60 : 60));
      const nextLevel = computeLevelFromXp(nextXp).level;
      return {
        ...prev,
        completedCircuitIds: nextIds,
        profile: { ...prev.profile, xp: nextXp, level: nextLevel },
      };
    });
    showToast(
      state.completedCircuitIds.includes(circuitId)
        ? 'Circuit unmarked'
        : 'Circuit cleared · +60 XP',
    );
  };

  const handleLogWeightedPr = (lift: LiftId, addedKg: number, reps: number) => {
    setState((prev) => {
      const est1Rm = computeEstimated1Rm(addedKg, reps, prev.profile.bodyweightKg);
      const entry = {
        id: `pr-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        lift,
        addedKg,
        reps,
        bodyweightKg: prev.profile.bodyweightKg,
        estimated1RmKg: est1Rm,
      };
      const nextXp = prev.profile.xp + 40;
      const nextLevel = computeLevelFromXp(nextXp).level;
      return {
        ...prev,
        weightedPrs: [...prev.weightedPrs, entry],
        profile: { ...prev.profile, xp: nextXp, level: nextLevel },
      };
    });
    showToast(`PR logged · +${addedKg}kg × ${reps}`);
  };

  const handleStartWorkout = (plan: WorkoutPlan) => {
    progressRef.current = null;
    setProgressFailed(false);
    setActiveWorkout(plan);
  };

  const handleProgress = (progress: WorkoutProgress) => {
    progressRef.current = progress;
    setProgressFailed(!saveWorkout(progress));
  };

  const handleCancelWorkout = () => {
    progressRef.current = null;
    clearWorkout();
    setActiveWorkout(null);
  };

  /** At the last set, before the summary: closing the app there must not lose the workout. */
  const handleCompleteWorkout = (session: CompletedSession) => {
    progressRef.current = null;
    setState((prev) => {
      const nextXp = prev.profile.xp + session.xpEarned;
      const nextLevel = computeLevelFromXp(nextXp).level;
      return {
        ...prev,
        sessions: [session, ...prev.sessions],
        profile: { ...prev.profile, xp: nextXp, level: nextLevel },
      };
    });
  };

  const handleFinishWorkout = (session: CompletedSession) => {
    setActiveWorkout(null);
    setActiveTab('today');
    showToast(`Workout saved · +${session.xpEarned} XP`);
  };

  const handleSaveCalibration = (answers: Calibration) => {
    const calc = calculateCalibration(answers.maxPullUps, answers.maxDips, answers.handstandBaseline);
    setState((prev) => {
      const mergedMastered = Array.from(
        new Set([...prev.masteredStepIds, ...calc.starterMastered]),
      );
      return {
        ...prev,
        masteredStepIds: mergedMastered,
        profile: {
          ...prev.profile,
          ...answers,
          level: calc.level,
          xp: Math.max(prev.profile.xp, calc.xp),
          calibrated: true,
        },
      };
    });
    showToast(`Plan updated for Level ${calc.level}`);
  };

  const handleAddChallenge = (challenge: Omit<LocalChallenge, 'id'>) => {
    setState((prev) => ({
      ...prev,
      challenges: [{ ...challenge, id: `ch-${Date.now()}` }, ...prev.challenges],
    }));
    showToast('Challenge added');
  };

  const handleIncrementChallenge = (id: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.map((ch) =>
        ch.id !== id
          ? ch
          : {
              ...ch,
              currentValue: Math.max(
                0,
                Math.min(ch.targetValue, Math.round((ch.currentValue + delta) * 10) / 10),
              ),
            },
      ),
    }));
  };

  const handleDeleteChallenge = (id: string) => {
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.filter((ch) => ch.id !== id),
    }));
  };

  const handleResetProgress = () => {
    const fresh = createInitialState();
    setState({ ...fresh, theme: state.theme });
    setShowCalibration(true);
    showToast('All data deleted');
  };

  const handleImport = (backup: AppState) => {
    setState((prev) => mergeBackup(prev, backup));
    showToast('Backup imported');
  };

  const renderActiveContent = () => {
    if (activeTab === 'today') {
      return (
        <TodayView
          state={state}
          onSetFocus={handleSetFocus}
          onStartWorkout={handleStartWorkout}
          onOpenCalibration={() => setShowCalibration(true)}
          onJumpToPath={handleJumpToPath}
          onNavigateTab={setActiveTab}
        />
      );
    }
    if (activeTab === 'paths') {
      return (
        <PathsView
          state={state}
          activePath={activePath}
          onChangePath={setActivePath}
          onToggleSkillStep={handleToggleSkillStep}
          onToggleCircuitComplete={handleToggleCircuitComplete}
          onLogWeightedPr={handleLogWeightedPr}
          saveFailed={saveFailed}
          onStartWorkout={handleStartWorkout}
        />
      );
    }
    if (activeTab === 'progress') {
      return (
        <ProgressView
          state={state}
          onResetProgress={handleResetProgress}
          onExported={(lastBackup) => setState((prev) => ({ ...prev, lastBackup }))}
          onImport={handleImport}
        />
      );
    }
    return (
      <CrewView
        state={state}
        onAddChallenge={handleAddChallenge}
        onIncrementChallenge={handleIncrementChallenge}
        onDeleteChallenge={handleDeleteChallenge}
      />
    );
  };

  if (unfinished) {
    return (
      <UnfinishedWorkoutScreen
        workout={unfinished}
        onContinue={() => {
          setActiveWorkout(unfinished.plan);
          setUnfinished(null);
        }}
        onSave={() => {
          const session = buildSession(unfinished);
          handleCompleteWorkout(session);
          handleFinishWorkout(session);
          setUnfinished(null);
        }}
        onDelete={() => {
          handleCancelWorkout();
          setUnfinished(null);
        }}
      />
    );
  }

  const damagedNotice = showDamaged ? (
    <DamagedDataNotice onClose={() => setShowDamaged(false)} />
  ) : null;

  const saveFailedNotice = saveFailed ? <SaveFailedNotice onRetry={handleRetrySave} /> : null;

  return (
    <div
      className="relative flex flex-col bg-[#F2F3F5] text-neutral-950 dark:bg-[#0E1012] dark:text-white app-width min-h-dvh"
    >
      {/* Top App Bar */}
      <header
        className="pt-safe sticky top-0 z-30 border-b border-neutral-200/90 bg-[#F2F3F5]/95 backdrop-blur-md dark:border-neutral-800 dark:bg-[#0E1012]/95"
      >
        <div className="flex h-[50px] items-center justify-between px-4">
          <button
            onClick={() => setActiveTab('today')}
            className="font-display text-2xl font-black leading-none text-neutral-950 whitespace-nowrap shrink-0 dark:text-white"
          >
            CaliLevel
          </button>

          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
              LVL {levelInfo.level}
            </span>
            <button
              aria-label={
                state.theme === 'daylight'
                  ? 'Switch to night park mode'
                  : 'Switch to daylight mode'
              }
              onClick={handleToggleTheme}
              className="flex h-[40px] w-[40px] items-center justify-center rounded-xl text-neutral-700 transition-colors hover:bg-neutral-200/70 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              {state.theme === 'daylight' ? (
                <Moon className="h-[18px] w-[18px]" />
              ) : (
                <Sun className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>
        </div>
        {saveFailedNotice && <div className="px-4 pb-3">{saveFailedNotice}</div>}
      </header>

      {/* Scrollable Content Region */}
      <main
        className="flex-1 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))]"
      >
        {damagedNotice}
        {renderActiveContent()}
      </main>

      {/* Fixed Bottom Thumb Tab Bar */}
      <nav
        aria-label="Main"
        className="pb-safe app-width fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-950/95"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'text-[#E83F0E]'
                    : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                <Icon
                  className={`h-[21px] w-[21px] ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
                />
                <span className="text-[11px] font-semibold leading-none tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Focused Outdoor Workout Player */}
      {activeWorkout && (
        <WorkoutPlayer
          plan={activeWorkout}
          progress={progressRef.current}
          onProgress={handleProgress}
          progressFailed={progressFailed}
          soundEnabled={state.soundEnabled}
          onToggleSound={() =>
            setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
          }
          onCancel={handleCancelWorkout}
          saveFailedNotice={saveFailedNotice}
          onComplete={handleCompleteWorkout}
          onFinish={handleFinishWorkout}
        />
      )}

      {/* Level Calibration Bottom Sheet */}
      {showCalibration && (
        <CalibrationSheet
          profile={state.profile}
          onClose={() => setShowCalibration(false)}
          onSave={handleSaveCalibration}
        />
      )}

      {/* Action Toast */}
      {toast && !saveFailed && (
        <div
          role="status"
          className="pointer-events-none left-1/2 z-50 -translate-x-1/2 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-bold text-white shadow-lg whitespace-nowrap dark:bg-white dark:text-neutral-950 fixed top-[calc(4rem+env(safe-area-inset-top))]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
