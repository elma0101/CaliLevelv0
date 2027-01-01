import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Compass,
  Moon,
  Play,
  Sun,
  Users,
} from 'lucide-react';
import { CalibrationSheet } from './components/CalibrationSheet';
import { CrewView } from './components/CrewView';
import { PathsView } from './components/PathsView';
import { ProgressView } from './components/ProgressView';
import { TodayView } from './components/TodayView';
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
} from './types';
import { loadAppState, saveAppState } from './utils/storage';

const NAV_ITEMS: { key: TabKey; label: string; icon: typeof Activity }[] = [
  { key: 'today', label: 'Today', icon: Activity },
  { key: 'paths', label: 'Paths', icon: Compass },
  { key: 'progress', label: 'Progress', icon: BarChart3 },
  { key: 'crew', label: 'Crew', icon: Users },
];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [activePath, setActivePath] = useState<PathKey>('skills');
  const [activeWorkout, setActiveWorkout] = useState<WorkoutPlan | null>(null);
  const [showCalibration, setShowCalibration] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Sync theme class on <html> for Tailwind v4 @custom-variant dark
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.theme === 'night';
    root.classList.toggle('dark', isDark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0E1012' : '#F2F3F5');
    }
  }, [state.theme]);

  // Persist every update locally
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2400);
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

  const handleFinishWorkout = (session: CompletedSession) => {
    setState((prev) => {
      const nextXp = prev.profile.xp + session.xpEarned;
      const nextLevel = computeLevelFromXp(nextXp).level;
      return {
        ...prev,
        sessions: [session, ...prev.sessions],
        profile: { ...prev.profile, xp: nextXp, level: nextLevel },
      };
    });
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
      challenges: [
        { ...challenge, id: `ch-${Date.now()}` },
        ...prev.challenges,
      ],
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
              currentValue: Math.max(0, Math.min(ch.targetValue, Math.round((ch.currentValue + delta) * 10) / 10)),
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
    showToast('Sample data restored');
  };

  const quickStartWorkout = () => {
    const plan = generateTodayWorkout(state, state.profile.focus);
    setActiveWorkout(plan);
  };

  return (
    <div className="min-h-dvh bg-[#F2F3F5] text-neutral-950 transition-colors dark:bg-[#0E1012] dark:text-white">
      {/* Desktop Left Navigation Rail */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col justify-between border-r border-neutral-200 bg-white px-5 py-6 lg:flex dark:border-neutral-800 dark:bg-neutral-950">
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

        {/* Bottom Athlete Rank & Theme Switch */}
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

      {/* Mobile Compact Sticky Top App Bar (52px) */}
      <header className="pt-safe sticky top-0 z-30 border-b border-neutral-200/90 bg-[#F2F3F5]/90 backdrop-blur-md lg:hidden dark:border-neutral-800 dark:bg-[#0E1012]/90">
        <div className="flex h-[52px] items-center justify-between px-4">
          <button
            onClick={() => setActiveTab('today')}
            className="font-display text-2xl font-black leading-none text-neutral-950 whitespace-nowrap shrink-0 dark:text-white"
          >
            CaliLevel
          </button>

          <button
            aria-label={
              state.theme === 'daylight' ? 'Switch to night park mode' : 'Switch to daylight mode'
            }
            onClick={handleToggleTheme}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-xl text-neutral-700 transition-colors hover:bg-neutral-200/70 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            {state.theme === 'daylight' ? (
              <Moon className="h-5 w-5" />
            ) : (
              <Sun className="h-5 w-5" />
            )}
          </button>
        </div>
      </header>

      {/* Main Scrollable Canvas */}
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          {activeTab === 'today' && (
            <TodayView
              state={state}
              onSetFocus={handleSetFocus}
              onStartWorkout={(plan) => setActiveWorkout(plan)}
              onOpenCalibration={() => setShowCalibration(true)}
              onJumpToPath={handleJumpToPath}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'paths' && (
            <PathsView
              state={state}
              activePath={activePath}
              onChangePath={setActivePath}
              onToggleSkillStep={handleToggleSkillStep}
              onToggleCircuitComplete={handleToggleCircuitComplete}
              onLogWeightedPr={handleLogWeightedPr}
              onStartWorkout={(plan) => setActiveWorkout(plan)}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressView state={state} onResetProgress={handleResetProgress} />
          )}

          {activeTab === 'crew' && (
            <CrewView
              state={state}
              onAddChallenge={handleAddChallenge}
              onIncrementChallenge={handleIncrementChallenge}
              onDeleteChallenge={handleDeleteChallenge}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (64px + safe area; combined sticky <= 15% viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur-md lg:hidden dark:border-neutral-800 dark:bg-neutral-950/95"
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
                <Icon className={`h-[21px] w-[21px] ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] font-semibold leading-none tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Focused Full-Screen Outdoor Workout Player */}
      {activeWorkout && (
        <WorkoutPlayer
          plan={activeWorkout}
          soundEnabled={state.soundEnabled}
          onToggleSound={() =>
            setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
          }
          onCancel={() => setActiveWorkout(null)}
          onFinish={handleFinishWorkout}
        />
      )}

      {/* Interactive Level Calibration Sheet */}
      {showCalibration && (
        <CalibrationSheet
          profile={state.profile}
          onClose={() => setShowCalibration(false)}
          onSave={handleSaveCalibration}
        />
      )}

      {/* Subtle Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-xl bg-neutral-950 px-4 py-2.5 text-xs font-bold text-white shadow-lg lg:top-6 dark:bg-white dark:text-neutral-950"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
