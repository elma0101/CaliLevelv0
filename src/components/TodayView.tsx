import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ENDURANCE_CIRCUITS,
  IMAGES,
  SKILL_ROADMAPS,
  amountLabel,
  countMasteredSteps,
  computeLevelFromXp,
  generateTodayWorkout,
  getBestPr,
  getFocus,
  getLevelTitle,
  trainsWithWeights,
} from '../data/calilevelData';
import { AppState, FocusMode, PathKey, TabKey, WorkoutPlan } from '../types';
import { MediaFrame } from './MediaFrame';
import { EasierNote, SafetyNotes } from './RoadmapContent';

interface TodayViewProps {
  state: AppState;
  isMobile?: boolean;
  onSetFocus: (focus: FocusMode) => void;
  onStartWorkout: (plan: WorkoutPlan) => void;
  onOpenCalibration: () => void;
  onJumpToPath: (path: PathKey) => void;
  onNavigateTab: (tab: TabKey) => void;
}

const FOCUS_OPTIONS: { key: FocusMode; label: string }[] = [
  { key: 'balanced', label: 'Balanced' },
  { key: 'skills', label: 'Skills' },
  { key: 'endurance', label: 'Endurance' },
  { key: 'weighted', label: 'Weighted' },
];

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function TodayView({
  state,
  isMobile = false,
  onSetFocus,
  onStartWorkout,
  onOpenCalibration,
  onJumpToPath,
  onNavigateTab,
}: TodayViewProps) {
  const [expandedExId, setExpandedExId] = useState<string | null>(null);

  const levelInfo = computeLevelFromXp(state.profile.xp);
  const focus = getFocus(state);
  const focusOptions = FOCUS_OPTIONS.filter(({ key }) => key !== 'weighted' || trainsWithWeights(state));
  const workout = useMemo(
    () => generateTodayWorkout(state, getFocus(state)),
    [state],
  );

  // Build current Mon-Sun week status from real logged sessions
  const weekDays = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const sessionDates = new Set(state.sessions.map((s) => s.date));

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now);
      d.setDate(now.getDate() + mondayOffset + i);
      const iso = d.toISOString().slice(0, 10);
      const isToday = iso === now.toISOString().slice(0, 10);
      return {
        label: WEEK_LABELS[i],
        dayNum: d.getDate(),
        iso,
        isToday,
        done: sessionDates.has(iso),
      };
    });
  }, [state.sessions]);

  const [selectedDayIso, setSelectedDayIso] = useState<string>(
    () => new Date().toISOString().slice(0, 10),
  );

  const selectedDaySessions = state.sessions.filter((s) => s.date === selectedDayIso);
  const isTodaySelected = selectedDayIso === new Date().toISOString().slice(0, 10);

  const totalSkillSteps = SKILL_ROADMAPS.reduce((acc, r) => acc + r.steps.length, 0);
  const masteredSkillsCount = countMasteredSteps(state.masteredStepIds);
  const bestPull = getBestPr(state.weightedPrs, 'pullup', state.profile.bodyweightKg);
  const bestDip = getBestPr(state.weightedPrs, 'dip', state.profile.bodyweightKg);
  const highestCircuitTier = state.completedCircuitIds.reduce((max, id) => {
    const found = ENDURANCE_CIRCUITS.find((c) => c.id === id);
    return found ? Math.max(max, found.tier) : max;
  }, 0);

  const heroImage =
    focus === 'skills'
      ? IMAGES.muscleUp
      : focus === 'endurance'
        ? IMAGES.endurancePark
        : focus === 'weighted'
          ? IMAGES.weightedDips
          : IMAGES.heroPark;

  const pathLabel = (path: PathKey) =>
    path === 'skills' ? 'Skills' : path === 'endurance' ? 'Endurance' : 'Weighted';

  const pathTextColor = (path: PathKey) =>
    path === 'skills'
      ? 'text-[#E83F0E]'
      : path === 'endurance'
        ? 'text-[#0D6E4C] dark:text-[#34D399]'
        : 'text-[#1B4D9B] dark:text-[#60A5FA]';

  // ---------------- DEDICATED MOBILE LAYOUT ----------------
  if (isMobile) {
    return (
      <div className="animate-view-in space-y-5 pb-6">
        {/* Compact Mobile Title + Recalibrate */}
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Level {levelInfo.level} · {getLevelTitle(levelInfo.level)}
            </p>
            <h1 className="font-display mt-0.5 text-[38px] font-black leading-[0.94] text-neutral-950 dark:text-white">
              Ready to train
            </h1>
          </div>
          <button
            onClick={onOpenCalibration}
            aria-label="Recalibrate level"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-800 active:scale-[0.97] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Level
          </button>
        </div>

        {/* Thumb-Friendly Focus Switcher */}
        <div
          role="tablist"
          aria-label="Training focus"
          className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-neutral-200/80 p-1 dark:bg-neutral-800/90"
        >
          {focusOptions.map((opt) => {
            const active = focus === opt.key;
            return (
              <button
                key={opt.key}
                role="tab"
                aria-selected={active}
                onClick={() => onSetFocus(opt.key)}
                className={`min-h-[40px] rounded-lg px-1.5 text-[12px] font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-950 dark:text-white'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Above-the-Fold Hero Session Card */}
        <MediaFrame
          src={heroImage}
          alt={`${workout.title} outdoor park setup`}
          scrim="strong"
          className="min-h-[256px] rounded-2xl border border-neutral-200 shadow-sm dark:border-neutral-800"
        >
          <div className="relative z-10 flex min-h-[256px] flex-col justify-between p-4">
            <div className="flex items-center justify-between text-[11px] font-medium text-white/90">
              <span>
                {workout.exercises.length} moves · {workout.estimatedMin} min
              </span>
              <span className="font-mono-num font-bold text-white">+{workout.xpReward} XP</span>
            </div>

            <div className="mt-8 space-y-3.5">
              <div>
                <h2 className="font-display text-[36px] font-black leading-[0.94] text-white">
                  {workout.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs leading-snug text-white/85">
                  {workout.subtitle}
                </p>
              </div>

              <button
                onClick={() => onStartWorkout(workout)}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#E83F0E] px-5 text-sm font-bold text-white shadow-lg shadow-black/30 transition-transform active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                Start workout
              </button>
            </div>
          </div>
        </MediaFrame>

        {/* Horizontal Swipe/Tap 3-Path Cards */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
              Your paths
            </h3>
            <button
              onClick={() => onNavigateTab('paths')}
              className="text-xs font-semibold text-neutral-600 dark:text-neutral-400"
            >
              View all
            </button>
          </div>

          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
            <button
              onClick={() => onJumpToPath('skills')}
              className="flex w-[206px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left active:scale-[0.98] dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#E83F0E]">Skills</span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
              </div>
              <div className="mt-3">
                <div className="font-display text-2xl font-black leading-none text-neutral-950 dark:text-white">
                  {masteredSkillsCount} / {totalSkillSteps} steps
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                  <div
                    className="h-full rounded-full bg-[#E83F0E]"
                    style={{
                      width: `${Math.round((masteredSkillsCount / totalSkillSteps) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </button>

            <button
              onClick={() => onJumpToPath('endurance')}
              className="flex w-[206px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left active:scale-[0.98] dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0D6E4C] dark:text-[#34D399]">
                  Endurance
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
              </div>
              <div className="mt-3">
                <div className="font-display text-2xl font-black leading-none text-neutral-950 dark:text-white">
                  Tier {Math.max(1, highestCircuitTier)} / {ENDURANCE_CIRCUITS.length}
                </div>
                <div className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  {state.completedCircuitIds.length} circuits cleared
                </div>
              </div>
            </button>

            <button
              onClick={() => onJumpToPath('weighted')}
              className="flex w-[206px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left active:scale-[0.98] dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1B4D9B] dark:text-[#60A5FA]">
                  Weighted
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
              </div>
              <div className="mt-3">
                <div className="font-display text-2xl font-black leading-none text-neutral-950 dark:text-white">
                  +{bestPull.addedKg} / +{bestDip.addedKg}kg
                </div>
                <div className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  Best Pull / Dip load
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* Session Plan Accordion */}
        <section className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3.5 dark:border-neutral-800">
            <h3 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
              Session plan
            </h3>
            <span className="font-mono-num text-xs text-neutral-500 dark:text-neutral-400">
              {workout.exercises.reduce((acc, ex) => acc + ex.sets, 0)} sets
            </span>
          </div>

          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {workout.exercises.map((ex, idx) => {
              const isOpen = expandedExId === ex.id;
              const prescription = amountLabel(ex);

              return (
                <div key={ex.id}>
                  <button
                    onClick={() => setExpandedExId(isOpen ? null : ex.id)}
                    className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-neutral-50 dark:active:bg-neutral-800/60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono-num w-5 shrink-0 text-xs font-bold text-neutral-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-neutral-950 dark:text-white">
                          {ex.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                          <span className={`font-semibold ${pathTextColor(ex.path)}`}>
                            {pathLabel(ex.path)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{ex.restSec > 0 ? `${ex.restSec}s rest` : 'No rest timer'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono-num text-xs font-bold text-neutral-900 dark:text-neutral-100">
                        {prescription}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-neutral-400 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-neutral-100 bg-neutral-50 px-4 py-3 text-xs leading-relaxed text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950/60 dark:text-neutral-300">
                      <span className="font-semibold text-neutral-950 dark:text-white">
                        Form cue:{' '}
                      </span>
                      {ex.cue}
                      {ex.amount && <p className="mt-1">{ex.amount}</p>}
                      <EasierNote text={ex.easier} />
                      <SafetyNotes items={ex.safety} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Weekly Rhythm */}
        <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
              This week
            </h3>
            <span className="font-mono-num text-xs text-neutral-500 dark:text-neutral-400">
              {weekDays.filter((d) => d.done).length} / 7 days
            </span>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1">
            {weekDays.map((day) => {
              const selected = day.iso === selectedDayIso;
              return (
                <button
                  key={day.iso}
                  onClick={() => setSelectedDayIso(day.iso)}
                  className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-xl border text-xs transition-all ${
                    selected
                      ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                      : day.done
                        ? 'border-neutral-200 bg-neutral-100 text-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white'
                        : 'border-transparent text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  <span className="text-[10px] font-medium opacity-75">{day.label}</span>
                  <span className="font-mono-num text-xs font-bold">{day.dayNum}</span>
                  <span className="flex h-3 items-center justify-center">
                    {day.done ? (
                      <Check
                        className={`h-3 w-3 ${
                          selected ? 'text-[#E83F0E]' : 'text-[#0D6E4C] dark:text-[#34D399]'
                        }`}
                      />
                    ) : day.isToday ? (
                      <span className="text-[8px] font-bold">Now</span>
                    ) : (
                      <span className="text-[9px] opacity-30">—</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 border-t border-neutral-200 pt-3 text-xs dark:border-neutral-800">
            {selectedDaySessions.length > 0 ? (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-neutral-950 dark:text-white">
                  {selectedDaySessions[0].title}
                </span>
                <button
                  onClick={() => onNavigateTab('progress')}
                  className="font-semibold text-[#E83F0E] whitespace-nowrap shrink-0"
                >
                  See log
                </button>
              </div>
            ) : isTodaySelected ? (
              <p className="text-neutral-600 dark:text-neutral-400">
                Ready when you reach the bars. Tap <span className="font-semibold text-neutral-950 dark:text-white">Start workout</span> above.
              </p>
            ) : (
              <p className="text-neutral-500 dark:text-neutral-400">
                Recovery day. Wrist prep or light hangs.
              </p>
            )}
          </div>
        </section>

        {/* Compact XP Progress Card */}
        <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              To Level {Math.min(12, levelInfo.level + 1)}
            </span>
            <span className="font-mono-num text-xs font-bold text-neutral-950 dark:text-white">
              {levelInfo.xpInLevel} / {levelInfo.xpNeeded} XP ({levelInfo.progressPct}%)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
            <div
              className="h-full rounded-full bg-neutral-950 transition-all dark:bg-[#E83F0E]"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
        </section>
      </div>
    );
  }

  // ---------------- DESKTOP LAYOUT ----------------
  return (
    <div className="animate-view-in space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Level {levelInfo.level} · {getLevelTitle(levelInfo.level)} · {state.profile.name}
          </p>
          <h1
            className="font-display mt-0.5 text-[40px] font-black leading-[0.95] text-neutral-950 dark:text-white sm:text-[52px]"
            style={{ textWrap: 'balance' }}
          >
            Ready to train today
          </h1>
        </div>

        <button
          onClick={onOpenCalibration}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-100 active:scale-[0.98] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Recalibrate level
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Training focus"
        className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-neutral-200/80 p-1 dark:bg-neutral-800/90"
      >
        {focusOptions.map((opt) => {
          const active = focus === opt.key;
          return (
            <button
              key={opt.key}
              role="tab"
              aria-selected={active}
              onClick={() => onSetFocus(opt.key)}
              className={`min-h-[42px] rounded-lg px-2 text-xs font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-950 dark:text-white'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <MediaFrame
            src={heroImage}
            alt={`${workout.title} outdoor park setup`}
            scrim="strong"
            className="min-h-[280px] rounded-2xl border border-neutral-200 shadow-sm sm:min-h-[320px] dark:border-neutral-800"
          >
            <div className="relative z-10 flex h-full min-h-[280px] flex-col justify-between p-5 sm:min-h-[320px] sm:p-7">
              <div className="flex items-center justify-between text-xs font-medium text-white/85">
                <span>
                  Today’s Session · {workout.exercises.length} moves · {workout.estimatedMin} min
                </span>
                <span className="font-mono-num text-white">+{workout.xpReward} XP</span>
              </div>

              <div className="mt-10 space-y-4">
                <div>
                  <h2 className="font-display text-[38px] font-black leading-[0.95] text-white sm:text-[50px]">
                    {workout.title}
                  </h2>
                  <p className="mt-1.5 max-w-lg text-sm leading-snug text-white/85">
                    {workout.subtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => onStartWorkout(workout)}
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2.5 rounded-xl bg-[#E83F0E] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/30 transition-all hover:bg-[#CC340A] active:scale-[0.98] sm:flex-initial whitespace-nowrap shrink-0"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Start workout
                  </button>
                  <button
                    onClick={() =>
                      onJumpToPath(
                        focus === 'balanced' ? 'skills' : focus,
                      )
                    }
                    className="inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-xl bg-white/15 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25 whitespace-nowrap shrink-0"
                  >
                    View roadmap
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </MediaFrame>

          <section className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
              <h3 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
                Session plan
              </h3>
              <span className="font-mono-num text-xs text-neutral-500 dark:text-neutral-400">
                {workout.exercises.reduce((acc, ex) => acc + ex.sets, 0)} total sets
              </span>
            </div>

            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {workout.exercises.map((ex, idx) => {
                const isOpen = expandedExId === ex.id;
                const prescription = amountLabel(ex, ' × ');

                return (
                  <div key={ex.id}>
                    <button
                      onClick={() => setExpandedExId(isOpen ? null : ex.id)}
                      className="flex min-h-[64px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <span className="font-mono-num w-6 shrink-0 text-sm font-bold text-neutral-400 dark:text-neutral-500">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-neutral-950 dark:text-white sm:text-base">
                            {ex.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                            <span className={`font-semibold ${pathTextColor(ex.path)}`}>
                              {pathLabel(ex.path)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">{ex.restSec > 0 ? `${ex.restSec}s rest` : 'No rest timer'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span className="font-mono-num text-xs font-bold text-neutral-900 dark:text-neutral-100 sm:text-sm">
                          {prescription}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-neutral-400 transition-transform duration-150 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-neutral-100 bg-neutral-50/80 px-5 py-3.5 pl-15 text-sm text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950/50 dark:text-neutral-300">
                        <span className="font-semibold text-neutral-950 dark:text-white">
                          Form cue:{' '}
                        </span>
                        {ex.cue}
                        {ex.amount && <p className="mt-1">{ex.amount}</p>}
                        <EasierNote text={ex.easier} />
                        <SafetyNotes items={ex.safety} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
                This week
              </h3>
              <span className="font-mono-num text-xs font-medium text-neutral-500 dark:text-neutral-400">
                {weekDays.filter((d) => d.done).length} / 7 trained
              </span>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1.5">
              {weekDays.map((day) => {
                const selected = day.iso === selectedDayIso;
                return (
                  <button
                    key={day.iso}
                    onClick={() => setSelectedDayIso(day.iso)}
                    className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border text-xs transition-all ${
                      selected
                        ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                        : day.done
                          ? 'border-neutral-200 bg-neutral-100 text-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white'
                          : 'border-transparent bg-transparent text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800/60'
                    }`}
                  >
                    <span className="text-[11px] font-medium opacity-75">{day.label}</span>
                    <span className="font-mono-num text-sm font-bold">{day.dayNum}</span>
                    <span className="flex h-3 items-center justify-center">
                      {day.done ? (
                        <Check
                          className={`h-3 w-3 ${
                            selected ? 'text-[#E83F0E]' : 'text-[#0D6E4C] dark:text-[#34D399]'
                          }`}
                        />
                      ) : day.isToday ? (
                        <span className="text-[9px] font-bold">Now</span>
                      ) : (
                        <span className="text-[9px] opacity-30">—</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 border-t border-neutral-200 pt-3.5 text-sm dark:border-neutral-800">
              {selectedDaySessions.length > 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-neutral-950 dark:text-white">
                      {selectedDaySessions[0].title}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      {Math.round(selectedDaySessions[0].durationSec / 60)} min ·{' '}
                      {selectedDaySessions[0].totalSetsCompleted} sets logged
                    </div>
                  </div>
                  <button
                    onClick={() => onNavigateTab('progress')}
                    className="min-h-[38px] text-xs font-semibold text-[#E83F0E] hover:underline whitespace-nowrap shrink-0"
                  >
                    See log
                  </button>
                </div>
              ) : isTodaySelected ? (
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  No session logged yet today. Hit <span className="font-semibold text-neutral-950 dark:text-white">Start workout</span> when you reach the bars.
                </p>
              ) : (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Recovery day. Mobility, wrist prep, or easy dead hangs.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
              <h3 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
                Your three paths
              </h3>
              <button
                onClick={() => onNavigateTab('paths')}
                className="text-xs font-semibold text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white whitespace-nowrap shrink-0"
              >
                Open all
              </button>
            </div>

            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              <button
                onClick={() => onJumpToPath('skills')}
                className="flex min-h-[76px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#E83F0E]">Skills</div>
                  <div className="font-display mt-0.5 text-2xl font-extrabold text-neutral-950 dark:text-white">
                    {masteredSkillsCount} / {totalSkillSteps} steps unlocked
                  </div>
                  <div className="mt-2 h-1.5 w-44 max-w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                    <div
                      className="h-full rounded-full bg-[#E83F0E] transition-all"
                      style={{
                        width: `${Math.round((masteredSkillsCount / totalSkillSteps) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-neutral-400" />
              </button>

              <button
                onClick={() => onJumpToPath('endurance')}
                className="flex min-h-[76px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0D6E4C] dark:text-[#34D399]">
                    Endurance
                  </div>
                  <div className="font-display mt-0.5 text-2xl font-extrabold text-neutral-950 dark:text-white">
                    Tier {Math.max(1, highestCircuitTier)} of {ENDURANCE_CIRCUITS.length}
                  </div>
                  <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {state.completedCircuitIds.length} circuits cleared toward competition heat
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-neutral-400" />
              </button>

              <button
                onClick={() => onJumpToPath('weighted')}
                className="flex min-h-[76px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#1B4D9B] dark:text-[#60A5FA]">
                    Weighted
                  </div>
                  <div className="font-display mt-0.5 text-2xl font-extrabold text-neutral-950 dark:text-white">
                    +{bestPull.addedKg}kg Pull · +{bestDip.addedKg}kg Dip
                  </div>
                  <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    Est. 1RM +{bestPull.est1RmAdded}kg / +{bestDip.est1RmAdded}kg at{' '}
                    {state.profile.bodyweightKg}kg BW
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-neutral-400" />
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Progress to Level {Math.min(12, levelInfo.level + 1)}
                </div>
                <div className="font-display text-3xl font-black text-neutral-950 dark:text-white">
                  {levelInfo.progressPct}%
                </div>
              </div>
              <div className="font-mono-num text-xs font-medium text-neutral-500 dark:text-neutral-400">
                {levelInfo.xpInLevel} / {levelInfo.xpNeeded} XP
              </div>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
              <div
                className="h-full rounded-full bg-neutral-950 transition-all dark:bg-[#E83F0E]"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
