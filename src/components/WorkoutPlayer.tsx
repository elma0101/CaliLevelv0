import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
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
import { CompletedSession, SetRecord, WorkoutPlan, WorkoutProgress } from '../types';
import { playRestComplete, playSetDone } from '../utils/audio';
import { minimizeApp, useBack } from '../utils/native';
import { buildSession, countCompletedSets } from '../utils/workout';
import { SafetyNotes, EasierNote } from './RoadmapContent';

interface WorkoutPlayerProps {
  plan: WorkoutPlan;
  /** Where to go on. */
  progress: WorkoutProgress | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onCancel: () => void;
  /** After every set and every correction, once a set is done. */
  onProgress: (progress: WorkoutProgress) => void;
  /** The last progress could not be saved. */
  progressFailed: boolean;
  /** Shown in the summary when the workout could not be saved. */
  saveFailedNotice: ReactNode;
  /** When the last set is done, before the summary: saves the workout. */
  onComplete: (session: CompletedSession) => void;
  /** Leaves the summary. */
  onFinish: (session: CompletedSession) => void;
}

export function WorkoutPlayer({
  plan,
  progress,
  soundEnabled,
  onToggleSound,
  onCancel,
  onProgress,
  progressFailed,
  saveFailedNotice,
  onComplete,
  onFinish,
}: WorkoutPlayerProps) {
  const { t } = useTranslation(['player', 'common']);
  const [exIndex, setExIndex] = useState(progress?.exIndex ?? 0);
  const [setIndex, setSetIndex] = useState(progress?.setIndex ?? 0);
  const [elapsedSec, setElapsedSec] = useState(progress?.elapsedSec ?? 0);
  const [confirmExit, setConfirmExit] = useState(false);

  // Per-exercise set logs
  const [records, setRecords] = useState<SetRecord[][]>(() =>
    progress?.records ??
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
  // As if it started now, without the time that the app was closed.
  const startTimeRef = useRef<number>(Date.now() - (progress?.elapsedSec ?? 0) * 1000);
  const idRef = useRef(progress?.id ?? `sess-${Date.now()}`);

  // Never ends the workout by accident: that is what "Exit" is for.
  useBack(true, () => (summarySession ? onFinish(summarySession) : minimizeApp()));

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

  const progressAt = (nextRecords: SetRecord[][], nextEx: number, nextSet: number): WorkoutProgress => ({
    id: idRef.current,
    plan,
    records: nextRecords,
    exIndex: nextEx,
    setIndex: nextSet,
    elapsedSec: Math.max(elapsedSec, Math.round((Date.now() - startTimeRef.current) / 1000)),
    savedAt: Date.now(),
  });

  /** Goes to this set, and saves the workout when there is something to lose. */
  const goTo = (nextRecords: SetRecord[][], nextEx: number, nextSet: number) => {
    setRecords(nextRecords);
    setExIndex(nextEx);
    setSetIndex(nextSet);
    if (countCompletedSets(nextRecords) > 0) onProgress(progressAt(nextRecords, nextEx, nextSet));
  };

  const withCurrentSet = (change: (set: SetRecord) => Partial<SetRecord>) =>
    records.map((exSets, ei) =>
      ei !== exIndex ? exSets : exSets.map((s, si) => (si !== setIndex ? s : { ...s, ...change(s) })),
    );

  const adjustValue = (delta: number) =>
    goTo(withCurrentSet((s) => ({ value: Math.max(1, s.value + delta) })), exIndex, setIndex);

  const adjustLoad = (delta: number) =>
    goTo(
      withCurrentSet((s) => ({ loadKg: Math.max(0, Math.round(((s.loadKg ?? 0) + delta) * 10) / 10) })),
      exIndex,
      setIndex,
    );

  const complete = (nextRecords: SetRecord[][]) => {
    // Also the last set: it stays there until the history is saved.
    goTo(nextRecords, exIndex, setIndex);
    const session = buildSession(progressAt(nextRecords, exIndex, setIndex));
    setSummarySession(session);
    onComplete(session);
  };

  const handleCompleteSet = () => {
    playSetDone(soundEnabled);
    setHoldRunning(false);

    const nextRecords = withCurrentSet(() => ({ completed: true }));
    const isLastSetOfEx = setIndex >= currentEx.sets - 1;
    const isLastEx = exIndex >= plan.exercises.length - 1;

    if (isLastSetOfEx && isLastEx) {
      complete(nextRecords);
      return;
    }

    // Advance pointer & launch automatic rest timer
    if (isLastSetOfEx) goTo(nextRecords, exIndex + 1, 0);
    else goTo(nextRecords, exIndex, setIndex + 1);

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
      goTo(records, exIndex + 1, 0);
    }
  };

  const totalSetsPlanned = plan.exercises.reduce((acc, ex) => acc + ex.sets, 0);
  const completedSetsSoFar = countCompletedSets(records);
  const progressPct = Math.round((completedSetsSoFar / Math.max(1, totalSetsPlanned)) * 100);

  const overlayPos = 'app-width fixed inset-0 z-50';

  // ---------------- SUMMARY SCREEN ----------------
  if (summarySession) {
    return (
      <div className={`${overlayPos} flex flex-col justify-between overflow-y-auto bg-page pt-safe pb-safe px-5`}>
        <div className="mx-auto flex h-full w-full flex-col justify-between py-4">
          <div>
            {!saveFailedNotice && (
              <div className="text-xs font-semibold text-park">
                {t('summary.logged')}
              </div>
            )}
            <h1 className="font-display mt-1 text-6xl font-black leading-[0.9] text-text">
              {t('summary.title')}
            </h1>
            {saveFailedNotice ? (
              <div className="mt-4">{saveFailedNotice}</div>
            ) : (
              <p className="mt-2 text-sm text-muted">
                {t('summary.saved', { title: summarySession.title })}
              </p>
            )}

            <div className="mt-8 grid grid-cols-3 gap-3 border-y border-line py-6">
              <div>
                <div className="text-xs text-muted">{t('summary.time')}</div>
                <div className="font-display font-mono-num mt-1 text-4xl font-black text-text">
                  {formatTime(summarySession.durationSec)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('summary.sets')}</div>
                <div className="font-display font-mono-num mt-1 text-4xl font-black text-text">
                  {summarySession.totalSetsCompleted}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('summary.xp')}</div>
                <div className="font-display font-mono-num mt-1 text-4xl font-black text-signal-text">
                  +{summarySession.xpEarned}
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              {summarySession.exercises.map((ex, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3 text-sm"
                >
                  <span className="font-semibold text-text">{ex.name}</span>
                  <span className="font-mono-num text-xs text-muted">
                    {t('common:sets', { count: ex.setsCompleted })} · {t(`common:amount.${ex.unit}`, { count: ex.bestValue })}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => onFinish(summarySession)}
            className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-signal-fill px-6 text-base font-bold text-on-fill transition-transform active:scale-[0.98]"
          >
            {t('summary.back')}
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
    <div className={`${overlayPos} flex flex-col bg-page text-text`}>
      {/* Compact Outdoor Top Bar */}
      <div className="pt-safe border-b border-line bg-card px-4 py-3">
        <div className="mx-auto flex items-center justify-between gap-3">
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
                ? 'bg-danger text-on-danger'
                : 'bg-control text-text hover:bg-control'
            }`}
          >
            <X className="h-4 w-4" />
            {confirmExit ? t('exitSure') : t('exit')}
          </button>

          <div className="text-center">
            <div className="font-mono-num text-sm font-bold text-text">
              {formatTime(elapsedSec)}
            </div>
            <div className="text-[11px] text-muted">
              {t('sets', { done: completedSetsSoFar, count: totalSetsPlanned })}
            </div>
          </div>

          <button
            aria-label={soundEnabled ? t('mute') : t('unmute')}
            onClick={onToggleSound}
            className="flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-control text-text hover:bg-control"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>

        {progressFailed && (
          <p role="alert" className="mx-auto mt-2 text-sm font-semibold text-danger">
            {t('notSaved')}
          </p>
        )}

        {/* Hairline workout progress bar */}
        <div className="mx-auto mt-3 h-1.5 overflow-hidden rounded-full bg-control">
          <div
            className="h-full rounded-full bg-signal transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Outdoor Focus Area */}
      <main className="mx-auto flex w-full flex-1 flex-col justify-between overflow-y-auto px-5 py-6">
        {restActive ? (
          <div className="flex flex-1 flex-col items-center justify-center py-4 text-center">
            <div className="text-xs font-semibold text-signal-text">
              {t('next', { name: currentEx.name })}
            </div>
            <div className="text-xs text-muted mt-1">
              {t('set', { set: setIndex + 1, count: currentEx.sets })}
            </div>

            <div className="relative my-8 flex h-[228px] w-[228px] items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 220 220">
                <circle
                  cx="110"
                  cy="110"
                  r={ringRadius}
                  fill="none"
                  className="stroke-control"
                  strokeWidth="12"
                />
                <circle
                  cx="110"
                  cy="110"
                  r={ringRadius}
                  fill="none"
                                    strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="stroke-signal transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num text-6xl font-bold text-text">
                  {restRemaining}
                </span>
                <span className="text-xs font-medium text-muted">
                  {t('secondsLeft')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setRestRemaining((v) => Math.max(0, v - 15))}
                className="min-h-[50px] min-w-[82px] rounded-xl border border-line-strong bg-card px-4 text-sm font-bold text-text active:scale-95"
              >
                {t('less')}
              </button>
              <button
                onClick={() => {
                  setRestTotal((t) => Math.max(t, restRemaining + 15));
                  setRestRemaining((v) => v + 15);
                }}
                className="min-h-[50px] min-w-[82px] rounded-xl border border-line-strong bg-card px-4 text-sm font-bold text-text active:scale-95"
              >
                {t('more')}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-muted">
                <span>
                  {t('position', { exercise: exIndex + 1, exercises: plan.exercises.length, set: setIndex + 1, count: currentEx.sets })}
                </span>
                <button
                  onClick={handleSkipExercise}
                  className="inline-flex min-h-[36px] items-center gap-0.5 font-semibold text-text hover:text-text"
                >
                  {t('skip')}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <h2 className="font-display mt-2 text-5xl font-black leading-[0.95] text-text">
                {currentEx.name}
              </h2>
              {currentEx.amount && (
                <p className="mt-2 text-sm font-semibold text-text">{currentEx.amount}</p>
              )}

              <EasierNote text={currentEx.easier} />
              <p className="mt-3 rounded-xl border border-line bg-card px-4 py-3 text-sm leading-snug text-text">
                <strong className="font-semibold text-text">{t('cue')} </strong>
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
                          ? 'bg-park'
                          : active
                            ? 'bg-signal'
                            : 'bg-control'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Huge Outdoor Controls */}
            {currentEx.kind === 'hold' ? (
              <div className="rounded-2xl border border-line bg-card p-6 text-center">
                <div className="text-xs font-medium text-muted">
                  {t('hold', { seconds: currentEx.targetText ?? currentEx.targetValue })}
                </div>
                <div className="font-mono-num my-4 text-7xl font-bold text-text">
                  {t('seconds', { count: holdRemaining })}
                </div>
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={() => setHoldRunning((v) => !v)}
                    className="inline-flex min-h-[54px] min-w-[140px] items-center justify-center gap-2 rounded-xl bg-strong px-5 text-sm font-bold text-on-strong active:scale-95"
                  >
                    {holdRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                    {holdRunning ? t('pause') : t('startHold')}
                  </button>
                  <button
                    aria-label={t('resetHold')}
                    onClick={() => {
                      setHoldRunning(false);
                      setHoldRemaining(currentEx.targetValue);
                    }}
                    className="flex h-[54px] w-[54px] items-center justify-center rounded-xl border border-line-strong bg-page text-text active:scale-95"
                  >
                    <RotateCcw className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Reps Stepper */}
                <div className="flex items-center justify-between rounded-2xl border border-line bg-card p-4">
                  <button
                    aria-label={t('fewerReps')}
                    onClick={() => adjustValue(-1)}
                    className="flex h-14 w-14 items-center justify-center rounded-xl border border-line-strong bg-page text-text active:scale-95"
                  >
                    <Minus className="h-6 w-6" />
                  </button>
                  <div className="text-center">
                    <div className="font-mono-num text-5xl font-bold text-text">
                      {currentSet.value}
                    </div>
                    <div className="text-xs font-medium text-muted">
                      {currentEx.targetText ? t('repsTarget', { target: currentEx.targetText }) : t('reps')}
                    </div>
                  </div>
                  <button
                    aria-label={t('moreReps')}
                    onClick={() => adjustValue(1)}
                    className="flex h-14 w-14 items-center justify-center rounded-xl border border-line-strong bg-page text-text active:scale-95"
                  >
                    <Plus className="h-6 w-6" />
                  </button>
                </div>

                {/* Optional Load Stepper for weighted exercises */}
                {currentEx.kind === 'weighted' && (
                  <div className="flex items-center justify-between rounded-2xl border border-line bg-card p-4">
                    <button
                      aria-label={t('lessLoad')}
                      onClick={() => adjustLoad(-2.5)}
                      className="flex h-14 w-14 items-center justify-center rounded-xl border border-line-strong bg-page text-text active:scale-95"
                    >
                      <Minus className="h-6 w-6" />
                    </button>
                    <div className="text-center">
                      <div className="font-mono-num text-4xl font-bold text-iron">
                        +{currentSet.loadKg ?? 0}
                      </div>
                      <div className="text-xs font-medium text-muted">
                        {t('load')}
                      </div>
                    </div>
                    <button
                      aria-label={t('moreLoad')}
                      onClick={() => adjustLoad(2.5)}
                      className="flex h-14 w-14 items-center justify-center rounded-xl border border-line-strong bg-page text-text active:scale-95"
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
      <div className="pb-safe border-t border-line bg-card px-5 py-4">
        <div className="mx-auto">
          {restActive ? (
            <button
              onClick={() => setRestActive(false)}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-strong px-6 text-base font-bold text-on-strong transition-transform active:scale-[0.98]"
            >
              {t('skipRest')}
            </button>
          ) : (
            <button
              onClick={handleCompleteSet}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-signal-fill px-6 text-base font-bold text-on-fill shadow-lg transition-transform active:scale-[0.98]"
            >
              <Check className="h-5 w-5 stroke-[3]" />
              {exIndex === plan.exercises.length - 1 && setIndex === currentEx.sets - 1
                ? t('finish')
                : t('complete')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
