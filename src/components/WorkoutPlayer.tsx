import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Check,
  ChevronRight,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CompletedSession, SetRecord, WorkoutPlan } from '../types';
import { playRestComplete, playSetDone } from '../utils/audio';
import { SafetyNotes } from './RoadmapContent';

interface WorkoutPlayerProps {
  plan: WorkoutPlan;
  contained?: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onCancel: () => void;
  /** Shown in the summary when the workout could not be saved. */
  saveFailedNotice: ReactNode;
  /** When the last set is done, before the summary: saves the workout. */
  onComplete: (session: CompletedSession) => void;
  /** Leaves the summary. */
  onFinish: (session: CompletedSession) => void;
}

export function WorkoutPlayer({
  plan,
  contained = false,
  soundEnabled,
  onToggleSound,
  onCancel,
  saveFailedNotice,
  onComplete,
  onFinish,
}: WorkoutPlayerProps) {
  const [exIndex, setExIndex] = useState(0);
  const [setIndex, setSetIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [confirmExit, setConfirmExit] = useState(false);

  // Per-exercise set logs
  const [records, setRecords] = useState<SetRecord[][]>(() =>
    plan.exercises.map((ex) =>
      Array.from({ length: ex.sets }, () => ({
        completed: false,
        value: ex.targetValue,
        loadKg: ex.targetLoadKg,
      })),
    ),
  );

  // Rest timer state
  const [restActive, setRestActive] = useState(false);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restTotal, setRestTotal] = useState(60);

  // Hold timer state (for isometric skills like Handstand / Front Lever)
  const [holdRunning, setHoldRunning] = useState(false);
  const [holdRemaining, setHoldRemaining] = useState(plan.exercises[0]?.targetValue ?? 30);

  // Finished state
  const [summarySession, setSummarySession] = useState<CompletedSession | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const currentEx = plan.exercises[exIndex];
  const currentSet = records[exIndex]?.[setIndex] ?? {
    completed: false,
    value: currentEx.targetValue,
    loadKg: currentEx.targetLoadKg,
  };

  // Sync hold countdown when moving to a new exercise/set
  useEffect(() => {
    setHoldRunning(false);
    setHoldRemaining(currentEx.targetValue);
  }, [exIndex, setIndex, currentEx.targetValue]);

  // Global workout elapsed timer
  useEffect(() => {
    if (summarySession) return;
    const id = window.setInterval(() => setElapsedSec((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, [summarySession]);

  // Rest timer countdown
  useEffect(() => {
    if (!restActive) return;
    if (restRemaining <= 0) {
      setRestActive(false);
      playRestComplete(soundEnabled);
      return;
    }
    const id = window.setTimeout(() => {
      setRestRemaining((v) => v - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [restActive, restRemaining, soundEnabled]);

  // Isometric Hold timer countdown
  useEffect(() => {
    if (!holdRunning) return;
    if (holdRemaining <= 0) {
      setHoldRunning(false);
      playRestComplete(soundEnabled);
      return;
    }
    const id = window.setTimeout(() => {
      setHoldRemaining((v) => v - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [holdRunning, holdRemaining, soundEnabled]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const adjustValue = (delta: number) => {
    setRecords((prev) =>
      prev.map((exSets, ei) =>
        ei !== exIndex
          ? exSets
          : exSets.map((s, si) =>
              si !== setIndex ? s : { ...s, value: Math.max(1, s.value + delta) },
            ),
      ),
    );
  };

  const adjustLoad = (delta: number) => {
    setRecords((prev) =>
      prev.map((exSets, ei) =>
        ei !== exIndex
          ? exSets
          : exSets.map((s, si) =>
              si !== setIndex
                ? s
                : { ...s, loadKg: Math.max(0, Math.round(((s.loadKg ?? 0) + delta) * 10) / 10) },
            ),
      ),
    );
  };

  const buildCompletedSession = (nextRecords: SetRecord[][]): CompletedSession => {
    const durationSec = Math.max(elapsedSec, Math.round((Date.now() - startTimeRef.current) / 1000));
    let totalSetsCompleted = 0;
    let totalReps = 0;
    const exercisesSummary = plan.exercises.map((ex, i) => {
      const doneSets = nextRecords[i].filter((s) => s.completed);
      totalSetsCompleted += doneSets.length;
      if (ex.kind !== 'hold') {
        totalReps += doneSets.reduce((sum, s) => sum + s.value, 0);
      }
      const bestValue =
        doneSets.length === 0
          ? 0
          : ex.kind === 'weighted'
            ? Math.max(...doneSets.map((s) => s.loadKg ?? 0))
            : Math.max(...doneSets.map((s) => s.value));
      return {
        name: ex.name,
        path: ex.path,
        setsCompleted: doneSets.length,
        bestValue,
        unit: (ex.kind === 'weighted' ? 'kg' : ex.kind === 'hold' ? 'sec' : 'reps') as
          | 'kg'
          | 'sec'
          | 'reps',
      };
    });

    const highlights: string[] = [];
    if (totalSetsCompleted > 0) {
      highlights.push(`Completed ${totalSetsCompleted} sets in ${Math.max(1, Math.round(durationSec / 60))} min`);
    }

    return {
      id: `sess-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      timestamp: Date.now(),
      title: plan.title,
      focus: plan.focus,
      durationSec,
      xpEarned: Math.max(30, Math.round(plan.xpReward * (totalSetsCompleted / Math.max(1, plan.exercises.reduce((a, e) => a + e.sets, 0))))),
      totalSetsCompleted,
      totalReps,
      highlights,
      exercises: exercisesSummary.filter((e) => e.setsCompleted > 0),
    };
  };

  const complete = (nextRecords: SetRecord[][]) => {
    const session = buildCompletedSession(nextRecords);
    setSummarySession(session);
    onComplete(session);
  };

  const handleCompleteSet = () => {
    playSetDone(soundEnabled);
    setHoldRunning(false);

    const nextRecords = records.map((exSets, ei) =>
      ei !== exIndex
        ? exSets
        : exSets.map((s, si) => (si !== setIndex ? s : { ...s, completed: true })),
    );
    setRecords(nextRecords);

    const isLastSetOfEx = setIndex >= currentEx.sets - 1;
    const isLastEx = exIndex >= plan.exercises.length - 1;

    if (isLastSetOfEx && isLastEx) {
      complete(nextRecords);
      return;
    }

    // Advance pointer & launch automatic rest timer
    if (isLastSetOfEx) {
      setExIndex((v) => v + 1);
      setSetIndex(0);
    } else {
      setSetIndex((v) => v + 1);
    }

    if (currentEx.restSec === 0) return;
    setRestTotal(currentEx.restSec);
    setRestRemaining(currentEx.restSec);
    setRestActive(true);
  };

  const handleSkipExercise = () => {
    setRestActive(false);
    setHoldRunning(false);
    if (exIndex >= plan.exercises.length - 1) {
      complete(records);
    } else {
      setExIndex((v) => v + 1);
      setSetIndex(0);
    }
  };

  const totalSetsPlanned = plan.exercises.reduce((acc, ex) => acc + ex.sets, 0);
  const completedSetsSoFar = records.reduce(
    (acc, exSets) => acc + exSets.filter((s) => s.completed).length,
    0,
  );
  const progressPct = Math.round((completedSetsSoFar / Math.max(1, totalSetsPlanned)) * 100);

  const overlayPos = contained ? 'absolute inset-0 z-50' : 'fixed inset-0 z-50';

  // ---------------- SUMMARY SCREEN ----------------
  if (summarySession) {
    return (
      <div className={`${overlayPos} flex flex-col justify-between overflow-y-auto bg-[#F2F3F5] p-5 dark:bg-[#0E1012]`}>
        <div className="mx-auto flex h-full w-full max-w-lg flex-col justify-between py-4">
          <div>
            {!saveFailedNotice && (
              <div className="text-xs font-semibold text-[#0D6E4C] dark:text-[#34D399]">
                Session logged
              </div>
            )}
            <h1 className="font-display mt-1 text-6xl font-black leading-[0.9] text-neutral-950 dark:text-white">
              Work done.
            </h1>
            {saveFailedNotice ? (
              <div className="mt-4">{saveFailedNotice}</div>
            ) : (
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                {summarySession.title} saved to your history. Keep building momentum.
              </p>
            )}

            <div className="mt-8 grid grid-cols-3 gap-3 border-y border-neutral-300 py-6 dark:border-neutral-800">
              <div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">Time</div>
                <div className="font-display font-mono-num mt-1 text-4xl font-black text-neutral-950 dark:text-white">
                  {formatTime(summarySession.durationSec)}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">Sets</div>
                <div className="font-display font-mono-num mt-1 text-4xl font-black text-neutral-950 dark:text-white">
                  {summarySession.totalSetsCompleted}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">XP earned</div>
                <div className="font-display font-mono-num mt-1 text-4xl font-black text-[#E83F0E]">
                  +{summarySession.xpEarned}
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              {summarySession.exercises.map((ex, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <span className="font-semibold text-neutral-950 dark:text-white">{ex.name}</span>
                  <span className="font-mono-num text-xs text-neutral-500 dark:text-neutral-400">
                    {ex.setsCompleted} sets ·{' '}
                    {ex.unit === 'kg' ? `+${ex.bestValue}kg` : `${ex.bestValue} ${ex.unit}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => onFinish(summarySession)}
            className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-neutral-950 px-6 text-base font-bold text-white transition-transform active:scale-[0.98] dark:bg-[#E83F0E]"
          >
            Back to Today
          </button>
        </div>
      </div>
    );
  }

  // ---------------- REST TIMER RING ----------------
  const restPct = restTotal > 0 ? Math.max(0, Math.min(1, restRemaining / restTotal)) : 0;
  const ringRadius = 96;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - restPct);

  return (
    <div className={`${overlayPos} flex flex-col bg-[#F2F3F5] text-neutral-950 dark:bg-[#0E1012] dark:text-white`}>
      {/* Compact Outdoor Top Bar */}
      <div className="pt-safe border-b border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <button
            onClick={() => {
              if (confirmExit) {
                onCancel();
              } else {
                setConfirmExit(true);
                setTimeout(() => setConfirmExit(false), 3000);
              }
            }}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              confirmExit
                ? 'bg-[#E83F0E] text-white'
                : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-200'
            }`}
          >
            <X className="h-4 w-4" />
            {confirmExit ? 'Tap to exit' : 'Exit'}
          </button>

          <div className="text-center">
            <div className="font-mono-num text-sm font-bold text-neutral-950 dark:text-white">
              {formatTime(elapsedSec)}
            </div>
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
              {completedSetsSoFar} / {totalSetsPlanned} sets
            </div>
          </div>

          <button
            aria-label={soundEnabled ? 'Mute timer sound' : 'Enable timer sound'}
            onClick={onToggleSound}
            className="flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-neutral-100 text-neutral-800 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-200"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>

        {/* Hairline session progress bar */}
        <div className="mx-auto mt-3 h-1.5 max-w-2xl overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
          <div
            className="h-full rounded-full bg-[#E83F0E] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Outdoor Focus Area */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between overflow-y-auto px-5 py-6">
        {restActive ? (
          <div className="flex flex-1 flex-col items-center justify-center py-4 text-center">
            <div className="text-xs font-semibold text-[#E83F0E]">
              Rest · Next up: {currentEx.name}
            </div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Set {setIndex + 1} of {currentEx.sets}
            </div>

            <div className="relative my-8 flex h-[228px] w-[228px] items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 220 220">
                <circle
                  cx="110"
                  cy="110"
                  r={ringRadius}
                  fill="none"
                  className="stroke-neutral-200 dark:stroke-neutral-800"
                  strokeWidth="12"
                />
                <circle
                  cx="110"
                  cy="110"
                  r={ringRadius}
                  fill="none"
                  stroke="#E83F0E"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num text-6xl font-bold text-neutral-950 dark:text-white">
                  {restRemaining}
                </span>
                <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  seconds left
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setRestRemaining((v) => Math.max(0, v - 15))}
                className="min-h-[50px] min-w-[82px] rounded-xl border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-900 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              >
                −15s
              </button>
              <button
                onClick={() => {
                  setRestTotal((t) => Math.max(t, restRemaining + 15));
                  setRestRemaining((v) => v + 15);
                }}
                className="min-h-[50px] min-w-[82px] rounded-xl border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-900 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              >
                +15s
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500 dark:text-neutral-400">
                <span>
                  Move {exIndex + 1} of {plan.exercises.length} · Set {setIndex + 1} of{' '}
                  {currentEx.sets}
                </span>
                <button
                  onClick={handleSkipExercise}
                  className="inline-flex min-h-[36px] items-center gap-0.5 font-semibold text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white"
                >
                  Skip move
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <h2 className="font-display mt-2 text-5xl font-black leading-[0.95] text-neutral-950 dark:text-white sm:text-6xl">
                {currentEx.name}
              </h2>
              {currentEx.amount && (
                <p className="mt-2 text-sm font-semibold text-neutral-700 dark:text-neutral-300">{currentEx.amount}</p>
              )}

              <p className="mt-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm leading-snug text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
                <strong className="font-semibold text-neutral-950 dark:text-white">Cue: </strong>
                {currentEx.cue}
              </p>
              <SafetyNotes items={currentEx.safety} />

              {/* Set indicator ticks */}
              <div className="mt-4 flex gap-2">
                {Array.from({ length: currentEx.sets }).map((_, i) => {
                  const done = records[exIndex]?.[i]?.completed;
                  const active = i === setIndex;
                  return (
                    <div
                      key={i}
                      className={`h-2 flex-1 rounded-full transition-colors ${
                        done
                          ? 'bg-[#0D6E4C]'
                          : active
                            ? 'bg-[#E83F0E]'
                            : 'bg-neutral-300 dark:bg-neutral-800'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Huge Outdoor Controls */}
            {currentEx.kind === 'hold' ? (
              <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center dark:border-neutral-800 dark:bg-neutral-900">
                <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Target hold: {currentEx.targetText ?? currentEx.targetValue}s
                </div>
                <div className="font-mono-num my-4 text-7xl font-bold text-neutral-950 dark:text-white">
                  {holdRemaining}s
                </div>
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={() => setHoldRunning((v) => !v)}
                    className="inline-flex min-h-[54px] min-w-[140px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 text-sm font-bold text-white active:scale-95 dark:bg-white dark:text-neutral-950"
                  >
                    {holdRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                    {holdRunning ? 'Pause' : 'Start hold'}
                  </button>
                  <button
                    aria-label="Reset hold timer"
                    onClick={() => {
                      setHoldRunning(false);
                      setHoldRemaining(currentEx.targetValue);
                    }}
                    className="flex h-[54px] w-[54px] items-center justify-center rounded-xl border border-neutral-300 bg-neutral-50 text-neutral-800 active:scale-95 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
                  >
                    <RotateCcw className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Reps Stepper */}
                <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <button
                    aria-label="Decrease reps"
                    onClick={() => adjustValue(-1)}
                    className="flex h-14 w-14 items-center justify-center rounded-xl border border-neutral-300 bg-neutral-50 text-neutral-950 active:scale-95 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
                  >
                    <Minus className="h-6 w-6" />
                  </button>
                  <div className="text-center">
                    <div className="font-mono-num text-5xl font-bold text-neutral-950 dark:text-white">
                      {currentSet.value}
                    </div>
                    <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      {currentEx.targetText ? `reps logged · target ${currentEx.targetText}` : 'reps logged'}
                    </div>
                  </div>
                  <button
                    aria-label="Increase reps"
                    onClick={() => adjustValue(1)}
                    className="flex h-14 w-14 items-center justify-center rounded-xl border border-neutral-300 bg-neutral-50 text-neutral-950 active:scale-95 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
                  >
                    <Plus className="h-6 w-6" />
                  </button>
                </div>

                {/* Optional Load Stepper for Weighted Moves */}
                {currentEx.kind === 'weighted' && (
                  <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
                    <button
                      aria-label="Decrease weight"
                      onClick={() => adjustLoad(-2.5)}
                      className="flex h-14 w-14 items-center justify-center rounded-xl border border-neutral-300 bg-neutral-50 text-neutral-950 active:scale-95 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
                    >
                      <Minus className="h-6 w-6" />
                    </button>
                    <div className="text-center">
                      <div className="font-mono-num text-4xl font-bold text-[#1B4D9B] dark:text-[#60A5FA]">
                        +{currentSet.loadKg ?? 0}
                      </div>
                      <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                        added kg on belt
                      </div>
                    </div>
                    <button
                      aria-label="Increase weight"
                      onClick={() => adjustLoad(2.5)}
                      className="flex h-14 w-14 items-center justify-center rounded-xl border border-neutral-300 bg-neutral-50 text-neutral-950 active:scale-95 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
                    >
                      <Plus className="h-6 w-6" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Pinned Thumb-Zone Primary Action */}
      <div className="pb-safe border-t border-neutral-200 bg-white px-5 py-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mx-auto max-w-2xl">
          {restActive ? (
            <button
              onClick={() => setRestActive(false)}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-neutral-950 px-6 text-base font-bold text-white transition-transform active:scale-[0.98] dark:bg-white dark:text-neutral-950"
            >
              Skip rest · Start next set
            </button>
          ) : (
            <button
              onClick={handleCompleteSet}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#E83F0E] px-6 text-base font-bold text-white shadow-lg shadow-[#E83F0E]/20 transition-transform hover:bg-[#CC340A] active:scale-[0.98]"
            >
              <Check className="h-5 w-5 stroke-[3]" />
              {exIndex === plan.exercises.length - 1 && setIndex === currentEx.sets - 1
                ? 'Finish workout'
                : 'Complete set'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
