import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import type { CompletedSession, SetRecord, WorkoutPlan, WorkoutProgress } from '../types';
import { ActionBar, BottomSheet, Button, Card, IconButton, Label, NumberTile, ProgressBar, SetMarks, Stepper, Timer, TopBar, Values } from '../ui';
import { useShrink } from '../ui/fit';
import { playRestComplete, playSetDone } from '../utils/audio';
import { localDate } from '../utils/date';
import { minimizeApp, useBack } from '../utils/native';
import { buildSession, countCompletedSets } from '../utils/workout';
import { SafetyNotes, EasierNote } from './RoadmapContent';

interface WorkoutPlayerProps {
  plan: WorkoutPlan;
  /** Not there when nobody entered it. */
  bodyweightKg: number | undefined;
  /** Where to go on. */
  progress: WorkoutProgress | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onCancel: () => void;
  /** After every set and every correction, once a set is done. */
  onProgress: (progress: WorkoutProgress) => void;
  /** The last progress could not be saved. */
  progressFailed: boolean;
  /** The history is saved. */
  saved: boolean;
  /** Shown in the summary when the workout could not be saved. */
  saveFailedNotice: ReactNode;
  /** When the last set is done, before the summary: saves the workout. */
  onComplete: (session: CompletedSession) => void;
  /** Every exercise was left out: there is nothing to save. */
  onNothingDone: () => void;
  /** Leaves the summary. */
  onFinish: (session: CompletedSession) => void;
}

/** Over the whole screen. */
const SCREEN = 'app-width fixed inset-0 z-50 flex flex-col bg-page text-text';
const MAIN_BUTTON = 'min-h-16 w-full text-lg';
const REST_BUTTON = 'min-h-14 flex-1 text-lg';

export function WorkoutPlayer({
  plan,
  bodyweightKg,
  progress,
  soundEnabled,
  onToggleSound,
  onCancel,
  onProgress,
  progressFailed,
  saved,
  saveFailedNotice,
  onComplete,
  onNothingDone,
  onFinish,
}: WorkoutPlayerProps) {
  const { t } = useTranslation(['player', 'common']);
  const [exIndex, setExIndex] = useState(progress?.exIndex ?? 0);
  const [setIndex, setSetIndex] = useState(progress?.setIndex ?? 0);
  const [elapsedSec, setElapsedSec] = useState(progress?.elapsedSec ?? 0);
  const [leaving, setLeaving] = useState(false);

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
  const dateRef = useRef(progress?.date ?? localDate(new Date()));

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
    date: dateRef.current,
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

  const withCurrentSet = (change: Partial<SetRecord>) =>
    records.map((exSets, ei) => (ei !== exIndex ? exSets : exSets.map((set, si) => (si !== setIndex ? set : { ...set, ...change }))));

  const changeSet = (change: Partial<SetRecord>) => goTo(withCurrentSet(change), exIndex, setIndex);

  const complete = (nextRecords: SetRecord[][]) => {
    // Also the last set: it stays there until the history is saved.
    goTo(nextRecords, exIndex, setIndex);
    const session = buildSession(progressAt(nextRecords, exIndex, setIndex), bodyweightKg);
    setSummarySession(session);
    onComplete(session);
  };

  const handleCompleteSet = () => {
    playSetDone(soundEnabled);
    setHoldRunning(false);

    const nextRecords = withCurrentSet({ completed: true, doneAt: Date.now() });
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
    if (exIndex < plan.exercises.length - 1) goTo(records, exIndex + 1, 0);
    else if (completedSetsSoFar > 0) complete(records);
    else onNothingDone();
  };

  const totalSetsPlanned = plan.exercises.reduce((acc, ex) => acc + ex.sets, 0);
  const completedSetsSoFar = countCompletedSets(records);
  const progressPct = Math.round((completedSetsSoFar / Math.max(1, totalSetsPlanned)) * 100);

  const isLast = exIndex === plan.exercises.length - 1 && setIndex === currentEx.sets - 1;

  if (summarySession) {
    return (
      <div className={SCREEN}>
        <main className="pt-safe flex-1 overflow-y-auto">
          <div className="space-y-5 px-4 py-6">
            <div>
              {/* While it is being saved, only their place is there. */}
              {!saveFailedNotice && (
                <span className={saved ? '' : 'invisible'}>
                  <Label tone="park">{t('summary.logged')}</Label>
                </span>
              )}
              <h1 className="mt-1 font-display text-5xl leading-[0.95] font-black">{t('summary.title')}</h1>
              {!saveFailedNotice && <p className={`mt-2 text-base text-muted ${saved ? '' : 'invisible'}`}>{t('summary.saved', { title: summarySession.title })}</p>}
            </div>
            {saveFailedNotice}
            <div className="flex flex-wrap gap-3">
              <NumberTile label={t('summary.time')} value={formatTime(summarySession.durationSec)} />
              <NumberTile label={t('summary.sets')} value={summarySession.totalSetsCompleted} />
              <NumberTile label={t('summary.xp')} value={`+${summarySession.xpEarned}`} />
            </div>
            {summarySession.exercises.length > 0 && (
              <Card className="px-4 py-1">
                <Values
                  items={summarySession.exercises.map((ex) => ({
                    name: ex.name,
                    value: (
                      <>
                        <bdi>{t('common:sets', { count: ex.setsCompleted })}</bdi> · <bdi>{t(`common:amount.${ex.unit}`, { count: ex.bestValue })}</bdi>
                      </>
                    ),
                  }))}
                />
              </Card>
            )}
          </div>
        </main>
        <ActionBar>
          <Button kind="main" className={MAIN_BUTTON} onClick={() => onFinish(summarySession)}>
            {t('summary.back')}
          </Button>
        </ActionBar>
      </div>
    );
  }

  return (
    <div className={SCREEN}>
      <TopBar
        start={
          <Button icon={X} className="my-2 px-3" onClick={() => setLeaving(true)}>
            {t('exit')}
          </Button>
        }
        end={
          <>
            <div className="text-center leading-tight">
              <div className="number font-mono text-base font-bold">{formatTime(elapsedSec)}</div>
              <div className="text-sm text-muted">{t('sets', { done: completedSetsSoFar, count: totalSetsPlanned })}</div>
            </div>
            <IconButton icon={soundEnabled ? Volume2 : VolumeX} label={soundEnabled ? t('mute') : t('unmute')} onClick={onToggleSound} className="-me-3" />
          </>
        }
        notice={
          progressFailed && (
            <p role="alert" className="text-sm font-semibold text-danger">
              {t('notSaved')}
            </p>
          )
        }
      />
      <ProgressBar percent={progressPct} />

      {restActive ? (
        <>
          <main className="flex flex-1 flex-col overflow-y-auto px-4 py-2 text-center">
            <div className="my-auto">
              <Timer text={String(restRemaining)} label={t('secondsLeft')} left={restTotal > 0 ? Math.max(0, Math.min(1, restRemaining / restTotal)) : 0} />
              <p className="mt-3">
                <Label tone="signal">{t('next')}</Label>
              </p>
              <Large highest={88} className="mt-1 text-title font-black">
                {currentEx.name}
              </Large>
              <Large highest={44} className="mt-1 text-3xl leading-none font-extrabold text-muted">
                {t('set', { set: setIndex + 1, count: currentEx.sets })}
              </Large>
            </div>
          </main>
          <div className="flex gap-3 px-4 pt-2 pb-3">
            <Button className={REST_BUTTON} onClick={() => setRestRemaining((v) => Math.max(0, v - 15))}>
              {t('less')}
            </Button>
            <Button
              className={REST_BUTTON}
              onClick={() => {
                setRestTotal((total) => Math.max(total, restRemaining + 15));
                setRestRemaining((v) => v + 15);
              }}
            >
              {t('more')}
            </Button>
          </div>
        </>
      ) : (
        // The text scrolls when it does not fit. The set and the numbers stay. On a very low screen, everything scrolls.
        <main className="flex flex-1 flex-col overflow-y-auto">
          <div key={exIndex} className="min-h-36 flex-1 overflow-y-auto px-4 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <span className="text-sm font-medium text-muted">{t('position', { exercise: exIndex + 1, count: plan.exercises.length })}</span>
              <Button kind="quiet" className="-me-2 text-text" onClick={handleSkipExercise}>
                {t('skip')}
                <ChevronRight className="size-5 shrink-0 rtl:-scale-x-100" />
              </Button>
            </div>
            <h1>
              <Large highest={112} className="text-5xl leading-[0.95] font-black">
                {currentEx.name}
              </Large>
            </h1>
            {currentEx.amount && <p className="mt-2 text-base font-semibold">{currentEx.amount}</p>}
            <SafetyNotes items={currentEx.safety} />
            <EasierNote text={currentEx.easier} />
            <p className="mt-2 rounded-xl border border-line bg-card px-3 py-2 text-base leading-snug">
              <strong className="font-semibold">{t('cue')} </strong>
              {currentEx.cue}
            </p>
          </div>

          <div className="shrink-0 space-y-3 border-t border-line px-4 pt-3 pb-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Large highest={44} className="text-3xl leading-none font-extrabold">
                {t('set', { set: setIndex + 1, count: currentEx.sets })}
              </Large>
              <div className="min-w-32 flex-1">
                <SetMarks
                  total={currentEx.sets}
                  done={records[exIndex]!.filter((set) => set.completed).length}
                  current={setIndex}
                  label={t('marks', { done: records[exIndex]!.filter((set) => set.completed).length, count: currentEx.sets })}
                />
              </div>
            </div>
            {currentEx.kind === 'hold' ? (
              <div className="text-center">
                <p className="text-lg leading-tight font-bold">{t('hold', { seconds: currentEx.targetText ?? currentEx.targetValue })}</p>
                <HoldTime>{t('seconds', { count: holdRemaining })}</HoldTime>
                <div className="flex gap-3">
                  <Button icon={holdRunning ? Pause : Play} className="min-h-14 flex-1 text-lg" onClick={() => setHoldRunning((running) => !running)}>
                    {holdRunning ? t('pause') : t('startHold')}
                  </Button>
                  <IconButton
                    outlined
                    icon={RotateCcw}
                    label={t('resetHold')}
                    className="size-14"
                    onClick={() => {
                      setHoldRunning(false);
                      setHoldRemaining(currentEx.targetValue);
                    }}
                  />
                </div>
              </div>
            ) : (
              <>
                <Stepper
                  large
                  label={currentEx.targetText ? t('repsTarget', { target: currentEx.targetText }) : t('reps')}
                  value={currentSet.value}
                  min={1}
                  max={Infinity}
                  decreaseLabel={t('fewerReps')}
                  increaseLabel={t('moreReps')}
                  onChange={(value) => changeSet({ value })}
                />
                {currentEx.kind === 'weighted' && (
                  <Stepper
                    large
                    label={t('load')}
                    value={currentSet.loadKg ?? 0}
                    text={`+${currentSet.loadKg ?? 0}`}
                    step={2.5}
                    min={0}
                    max={Infinity}
                    decreaseLabel={t('lessLoad')}
                    increaseLabel={t('moreLoad')}
                    onChange={(loadKg) => changeSet({ loadKg })}
                  />
                )}
              </>
            )}
          </div>
        </main>
      )}

      <ActionBar>
        {restActive ? (
          <Button className={MAIN_BUTTON} onClick={() => setRestActive(false)}>
            {t('skipRest')}
          </Button>
        ) : (
          <Button kind="main" icon={Check} className={MAIN_BUTTON} onClick={handleCompleteSet}>
            {isLast ? t('finish') : t('complete')}
          </Button>
        )}
      </ActionBar>

      {leaving && (
        <BottomSheet title={t('leave.title')} closeLabel={t('common:close')} onClose={() => setLeaving(false)}>
          <p className="text-base">{completedSetsSoFar > 0 ? t('leave.lost', { count: completedSetsSoFar }) : t('leave.nothing')}</p>
          <div className="mt-5 grid gap-3">
            <Button kind="main" onClick={() => setLeaving(false)}>
              {t('leave.stay')}
            </Button>
            <Button kind="danger" onClick={onCancel}>
              {t('leave.yes')}
            </Button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}

/** Large letters, never higher than `highest` px. `memo`: the clock of the workout must not measure it every second. */
const Large = memo(({ children, className, highest }: { children: string; className: string; highest: number }) => {
  const ref = useShrink(highest);
  return (
    <div className={`font-display ${className}`}>
      <span ref={ref} className="block">
        {children}
      </span>
    </div>
  );
});

function HoldTime({ children }: { children: string }) {
  const ref = useShrink(88);
  return (
    <div role="timer" className="my-2 flex justify-center font-mono text-7xl leading-none font-bold">
      <span ref={ref} className="number shrink-0 whitespace-nowrap">
        {children}
      </span>
    </div>
  );
}
