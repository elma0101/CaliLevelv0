import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Compass,
  Monitor,
  Moon,
  Play,
  Smartphone,
  Sun,
  Users,
} from 'lucide-react';
import { CalibrationSheet } from './components/CalibrationSheet';
import { CrewView } from './components/CrewView';
import { MOBILE_APP_ID, PathsView } from './components/PathsView';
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
  generateTodayWorkout,
  getLevelTitle,
} from './data/calilevelData';
import {
  AppState,
  AthleteProfile,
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

  // Default to the dedicated mobile version so users on desktop immediately see it,
  // with a clean toggle to expand to the full desktop layout anytime.
  const [previewMode, setPreviewMode] = useState<'mobile' | 'desktop'>('mobile');
  const [isNarrowScreen, setIsNarrowScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : true,
  );

  useEffect(() => {
    const onResize = () => setIsNarrowScreen(window.innerWidth < 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showMobileFrame = !isNarrowScreen && previewMode === 'mobile';
  const useMobileLayout = isNarrowScreen || previewMode === 'mobile';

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

  const handleSaveCalibration = (
    name: string,
    bodyweightKg: number,
    maxPullUps: number,
    maxDips: number,
    handstandBaseline: AthleteProfile['handstandBaseline'],
  ) => {
    const calc = calculateCalibration(maxPullUps, maxDips, handstandBaseline);
    setState((prev) => {
      const mergedMastered = Array.from(
        new Set([...prev.masteredStepIds, ...calc.starterMastered]),
      );
      return {
        ...prev,
        masteredStepIds: mergedMastered,
        profile: {
          ...prev.profile,
          name,
          bodyweightKg,
          maxPullUps,
          maxDips,
          handstandBaseline,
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

  const quickStartWorkout = () => {
    const plan = generateTodayWorkout(state, state.profile.focus);
    handleStartWorkout(plan);
  };

  const renderActiveContent = (mobile: boolean) => {
    if (activeTab === 'today') {
      return (
        <TodayView
          state={state}
          isMobile={mobile}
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
          isMobile={mobile}
          activePath={activePath}
          onChangePath={setActivePath}
          onToggleSkillStep={handleToggleSkillStep}
          onToggleCircuitComplete={handleToggleCircuitComplete}
          contained={showMobileFrame}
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
          isMobile={mobile}
          onResetProgress={handleResetProgress}
          onExported={(lastBackup) => setState((prev) => ({ ...prev, lastBackup }))}
          onImport={handleImport}
        />
      );
    }
    return (
      <CrewView
        state={state}
        isMobile={mobile}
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

  // Quiet top-right switch for desktop screens to toggle Mobile vs Desktop view
  const modeToggle = !isNarrowScreen ? (
    <div className="fixed right-5 top-5 z-40 flex items-center gap-1 rounded-xl border border-neutral-300 bg-white/90 p-1 shadow-sm backdrop-blur-md dark:border-neutral-700 dark:bg-neutral-900/90">
      <button
        onClick={() => setPreviewMode('mobile')}
        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
          previewMode === 'mobile'
            ? 'bg-neutral-950 text-white dark:bg-[#E83F0E] dark:text-white'
            : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
        }`}
      >
        <Smartphone className="h-3.5 w-3.5" />
        Mobile
      </button>
      <button
        onClick={() => setPreviewMode('desktop')}
        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
          previewMode === 'desktop'
            ? 'bg-neutral-950 text-white dark:bg-[#E83F0E] dark:text-white'
            : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
        }`}
      >
        <Monitor className="h-3.5 w-3.5" />
        Desktop
      </button>
    </div>
  ) : null;

  // ---------------- DEDICATED MOBILE APP SHELL ----------------
  if (useMobileLayout) {
    const mobileAppInner = (
      <div
        id={MOBILE_APP_ID}
        className={`relative flex flex-col bg-[#F2F3F5] text-neutral-950 dark:bg-[#0E1012] dark:text-white ${
          showMobileFrame
            ? 'h-[844px] max-h-[calc(100dvh-2.5rem)] w-[402px] overflow-hidden rounded-[40px] mobile-device-shadow'
            : 'min-h-dvh w-full'
        }`}
      >
        {/* Compact Mobile Top App Bar */}
        <header
          className={`${
            showMobileFrame ? 'shrink-0' : 'pt-safe sticky top-0 z-30'
          } border-b border-neutral-200/90 bg-[#F2F3F5]/95 backdrop-blur-md dark:border-neutral-800 dark:bg-[#0E1012]/95`}
        >
          {showMobileFrame && (
            <div className="flex h-7 items-center justify-center">
              <div className="h-1.5 w-16 rounded-full bg-neutral-300/80 dark:bg-neutral-800" />
            </div>
          )}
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
          className={`flex-1 px-4 pt-4 ${
            showMobileFrame
              ? 'no-scrollbar overflow-y-auto pb-5'
              : 'pb-[calc(6rem+env(safe-area-inset-bottom))]'
          }`}
        >
          {damagedNotice}
          {renderActiveContent(true)}
        </main>

        {/* Fixed Bottom Thumb Tab Bar */}
        <nav
          aria-label="Mobile navigation"
          className={`${
            showMobileFrame
              ? 'shrink-0 pb-2'
              : 'pb-safe fixed inset-x-0 bottom-0 z-30'
          } border-t border-neutral-200 bg-white/95 backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-950/95`}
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
          {showMobileFrame && (
            <div className="mx-auto mt-1 h-1 w-28 rounded-full bg-neutral-900/15 dark:bg-white/20" />
          )}
        </nav>

        {/* Focused Outdoor Workout Player (contained inside frame on desktop) */}
        {activeWorkout && (
          <WorkoutPlayer
            plan={activeWorkout}
            progress={progressRef.current}
            onProgress={handleProgress}
            progressFailed={progressFailed}
            contained={showMobileFrame}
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
            contained={showMobileFrame}
            onClose={() => setShowCalibration(false)}
            onSave={handleSaveCalibration}
          />
        )}

        {/* Action Toast */}
        {toast && !saveFailed && (
          <div
            role="status"
            className={`pointer-events-none left-1/2 z-50 -translate-x-1/2 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-bold text-white shadow-lg whitespace-nowrap dark:bg-white dark:text-neutral-950 ${
              showMobileFrame ? 'absolute top-20' : 'fixed top-[calc(4rem+env(safe-area-inset-top))]'
            }`}
          >
            {toast}
          </div>
        )}
      </div>
    );

    if (showMobileFrame) {
      return (
        <div className="concrete-grid flex min-h-dvh w-full items-center justify-center bg-[#E7E8EC] p-5 transition-colors dark:bg-[#070809]">
          {modeToggle}
          {mobileAppInner}
        </div>
      );
    }

    return mobileAppInner;
  }

  // ---------------- FULL DESKTOP WORKSPACE ----------------
  return (
    <div className="min-h-dvh bg-[#F2F3F5] text-neutral-950 transition-colors dark:bg-[#0E1012] dark:text-white">
      {modeToggle}

      {/* Desktop Left Navigation Rail */}
      <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col justify-between border-r border-neutral-200 bg-white px-5 py-6 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setActiveTab('today')}
              className="font-display text-3xl font-black leading-none tracking-tight text-neutral-950 whitespace-nowrap shrink-0 dark:text-white"
            >
              CaliLevel
            </button>
          </div>

          <nav className="space-y-1.5" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-neutral-950 text-white dark:bg-[#E83F0E] dark:text-white'
                      : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={quickStartWorkout}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#E83F0E] px-4 text-sm font-bold text-white transition-colors hover:bg-[#CC340A] active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-current" />
            Start workout
          </button>
        </div>

        <div className="space-y-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-neutral-950 dark:text-white">
              Level {levelInfo.level} · {getLevelTitle(levelInfo.level)}
            </span>
            <span className="font-mono-num text-neutral-500 dark:text-neutral-400">
              {levelInfo.progressPct}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
            <div
              className="h-full rounded-full bg-[#E83F0E]"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>

          <button
            onClick={handleToggleTheme}
            className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-neutral-200 px-3.5 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-900"
          >
            <span>{state.theme === 'daylight' ? 'Daylight mode' : 'Night park mode'}</span>
            {state.theme === 'daylight' ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>
        </div>
      </aside>

      <main className="pl-64">
        <div className="mx-auto max-w-6xl px-8 pb-12 pt-16">
          {saveFailedNotice && <div className="sticky top-20 z-20 mb-4">{saveFailedNotice}</div>}
          {damagedNotice}
          {renderActiveContent(false)}
        </div>
      </main>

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

      {showCalibration && (
        <CalibrationSheet
          profile={state.profile}
          onClose={() => setShowCalibration(false)}
          onSave={handleSaveCalibration}
        />
      )}

      {toast && !saveFailed && (
        <div
          role="status"
          className="pointer-events-none fixed left-1/2 top-6 z-50 -translate-x-1/2 rounded-xl bg-neutral-950 px-4 py-2.5 text-xs font-bold text-white shadow-lg dark:bg-white dark:text-neutral-950"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
