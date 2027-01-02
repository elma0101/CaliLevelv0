import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight, Play, Square, Volume2, VolumeX, X } from 'lucide-react';
import { easierVersionOf, MUSCLE_UP } from '../content/muscleUp';
import type { CompletedSession, Joint, PainCheck, Rest, SetRecord, WorkoutPlan, WorkoutProgress } from '../types';
import { ActionBar, BottomSheet, Button, Card, IconButton, Label, NumberTile, ProgressBar, SetMarks, Timer, TopBar, Values } from '../ui';
import { useShrink } from '../ui/fit';
import { versionOf } from '../data/easier';
import { atLeast, JOINTS, NO_PAIN, planAfterHurt, type CheckedPlan } from '../data/pain';
import { activeAt, startTime, timeOf, workoutSeconds, type WorkoutTime } from '../data/workoutTime';
import { playRestComplete, playSetDone } from '../utils/audio';
import { secondsSince, secondsUntil, useClock, useJustAppeared } from '../utils/clock';
import { localDate } from '../utils/date';
import { keepScreenOn, minimizeApp, useBack, vibrate } from '../utils/native';
import { askForNotices, canAskForNotices, cancelRestNotice, scheduleRestNotice } from '../utils/restNotice';
import { buildSession, countCompletedSets, countPlannedSets } from '../utils/workout';
import { ChangeSetSheet, SetSteppers } from './ChangeSetSheet';
import { HurtScreen } from './PainCheckScreen';
import { SafetyNotes, EasierNote } from './RoadmapContent';

interface WorkoutPlayerProps {
  plan: WorkoutPlan;
  /** The answers before the start. A workout that goes on has its own. */
  painAnswers: PainCheck | undefined;
  /** Not there when nobody entered it. */
  bodyweightKg: number | undefined;
  /** Where to go on. */
  progress: WorkoutProgress | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  /** The app did not ask yet if it may send notifications. */
  mayAskForNotices: boolean;
  onAskedForNotices: () => void;
  /** It hurts there, in this exercise, for the rest of the day. Null: somewhere else. */
  onHurt: (joint: Joint | null, exerciseId: string) => void;
  /** For the next workouts too. */
  onChooseVersion: (exerciseId: string, easier: boolean) => void;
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

/** Where the workout is. Everything that is saved after a set. */
type Place = Pick<WorkoutProgress, 'plan' | 'records' | 'exIndex' | 'setIndex' | 'pain'> & { rest: Rest | null };

/** Over the whole screen. */
const SCREEN = 'app-width fixed inset-0 z-50 flex flex-col bg-page text-text';
const MAIN_BUTTON = 'min-h-16 w-full text-lg';
const REST_BUTTON = 'min-h-14 flex-1 text-lg';
const GET_READY_SEC = 5;
/** Later than this, the end of a rest or the target of a hold passed while the phone slept: a sound would only confuse. */
const STILL_NEW = 2000;

export function WorkoutPlayer({
  plan: firstPlan,
  painAnswers,
  bodyweightKg,
  progress,
  soundEnabled,
  onToggleSound,
  mayAskForNotices,
  onAskedForNotices,
  onHurt,
  onChooseVersion,
  onCancel,
  onProgress,
  progressFailed,
  saved,
  saveFailedNotice,
  onComplete,
  onNothingDone,
  onFinish,
}: WorkoutPlayerProps) {
  const { t } = useTranslation(['player', 'common', 'pain']);
  const [place, setPlace] = useState<Place>(() => ({
    plan: firstPlan,
    records:
      progress?.records ??
      firstPlan.exercises.map((ex) =>
        Array.from({ length: ex.sets }, () => ({
          completed: false,
          value: ex.targetValue,
          loadKg: ex.targetLoadKg,
        })),
      ),
    exIndex: progress?.exIndex ?? 0,
    setIndex: progress?.setIndex ?? 0,
    rest: progress?.rest && progress.rest.endsAt > Date.now() ? progress.rest : null,
    pain: progress ? progress.pain : painAnswers,
  }));
  const { plan, records, exIndex, setIndex, rest, pain } = place;
  const [leaving, setLeaving] = useState(false);

  /** When the hold begins, after the time to get ready. */
  const [holdFrom, setHoldFrom] = useState<number | null>(null);
  /** A set that is done, and open to be changed. */
  const [changing, setChanging] = useState<{ ex: number; set: number } | null>(null);
  const [asking, setAsking] = useState(false);
  /** "Skip exercise" is open, and after "It hurts" its second question. */
  const [skipping, setSkipping] = useState<'ask' | 'where' | null>(null);
  /** After "It hurts": what is left. Null in it: it hurt somewhere else, and the workout ended. */
  const [hurt, setHurt] = useState<{ joint: Joint; checked: CheckedPlan } | { joint: null } | null>(null);

  // Finished state
  const [summarySession, setSummarySession] = useState<CompletedSession | null>(null);
  const timeRef = useRef<WorkoutTime | null>(null);
  timeRef.current ??= progress ? timeOf(progress, Date.now()) : startTime(Date.now());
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

  /** As the next set will be done. */
  const shownEx = versionOf(currentEx, currentSet);

  const elapsedSec = workoutSeconds(timeRef.current, useClock(summarySession ? null : timeRef.current.from));
  const restNow = useClock(rest && rest.endsAt);
  // Never more than the whole rest: somebody may set the clock of the phone back.
  const restLeft = rest && Math.min(rest.totalSec, secondsUntil(rest.endsAt, restNow));
  const holdNow = useClock(holdFrom);
  const readyIn = holdFrom === null ? 0 : Math.min(GET_READY_SEC, secondsUntil(holdFrom, holdNow));
  const held = holdFrom === null ? 0 : secondsSince(holdFrom, holdNow);

  const signal = () => {
    playRestComplete(soundEnabled);
    vibrate();
  };

  useEffect(() => {
    if (!rest || restLeft! > 0) return;
    setPlace((now) => ({ ...now, rest: null }));
    if (Date.now() - rest.endsAt < STILL_NEW) signal();
  }, [rest, restLeft]);

  // Once, and the time goes on.
  const reached = holdFrom !== null && held >= currentEx.targetValue;
  useEffect(() => {
    if (reached && Date.now() - holdFrom! - currentEx.targetValue * 1000 < STILL_NEW) signal();
  }, [reached]);

  const training = summarySession === null;
  useEffect(() => {
    if (!training) return;
    keepScreenOn(true);
    return () => keepScreenOn(false);
  }, [training]);

  // While the app is not in front, the phone says that the rest is over.
  const noticeRef = useRef<() => void>(() => undefined);
  noticeRef.current = () => {
    if (!document.hidden || !rest) return cancelRestNotice();
    scheduleRestNotice({
      at: rest.endsAt,
      title: t('notice.over'),
      body: t('notice.next', { exercise: shownEx.name, set: setIndex + 1, count: currentEx.sets }),
      channel: { withSound: t('notice.channel'), quiet: t('notice.channelQuiet') },
      sound: soundEnabled,
    });
  };
  useEffect(() => {
    if (!rest) return;
    const update = () => noticeRef.current();
    document.addEventListener('visibilitychange', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      cancelRestNotice();
    };
  }, [rest]);

  // At the first rest. Not under the finger that just completed the set.
  const askNow = rest !== null && mayAskForNotices;
  useEffect(() => {
    if (!askNow) return;
    let open = true;
    const id = window.setTimeout(() => {
      void canAskForNotices().then((can) => open && setAsking(can));
    }, 800);
    return () => {
      open = false;
      window.clearTimeout(id);
    };
  }, [askNow]);
  const answer = (yes: boolean) => {
    setAsking(false);
    onAskedForNotices();
    if (yes) askForNotices();
  };

  const justAppeared = useJustAppeared([exIndex, setIndex, rest !== null, holdFrom !== null, training, leaving, changing !== null, asking, skipping, hurt !== null].join());

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const progressAt = ({ rest: nextRest, pain: nextPain, ...next }: Place): WorkoutProgress => ({
    id: idRef.current,
    date: dateRef.current,
    ...next,
    elapsedSec: workoutSeconds(timeRef.current!, Date.now()),
    savedAt: Date.now(),
    ...(nextRest && { rest: nextRest }),
    ...(nextPain && { pain: nextPain }),
  });

  /** Changes this, and saves the workout when there is something to lose. A rest ends, unless it is in `change`. */
  const goTo = (change: Partial<Place>): Place => {
    const next = { ...place, rest: null, ...change };
    setHoldFrom(null);
    setPlace(next);
    if (countCompletedSets(next.records) > 0) onProgress(progressAt(next));
    return next;
  };

  const withSet = (ex: number, set: number, change: Partial<SetRecord>) =>
    records.map((exSets, ei) => (ei !== ex ? exSets : exSets.map((each, si) => (si !== set ? each : { ...each, ...change }))));

  const changeSet = (change: Partial<SetRecord>) => goTo({ records: withSet(exIndex, setIndex, change) });

  /** From this set on, also when the exercise comes again. */
  const chooseVersion = (easier: boolean) => {
    const { exerciseId } = currentEx;
    goTo({ records: records.map((exSets, ei) => (plan.exercises[ei]!.exerciseId === exerciseId ? exSets.map((set) => (set.completed ? set : { ...set, easier })) : exSets)) });
    onChooseVersion(exerciseId, easier);
  };

  const changeDoneSet = (change: Partial<SetRecord>) => {
    const { ex, set } = changing!;
    setChanging(null);
    // The seconds of an older version are the target, until somebody says what it was.
    const confirmed = plan.exercises[ex]!.kind === 'hold' && change.value !== undefined ? { confirmed: true as const } : {};
    goTo({ records: withSet(ex, set, { ...change, ...confirmed }), rest });
  };

  /** The next exercise that did not end because it hurts. -1: there is none. */
  const exerciseAfter = () => plan.exercises.findIndex((ex, index) => index > exIndex && !pain?.ended?.includes(ex.exerciseId));

  const complete = (change: Partial<Place>) => {
    // Also the last set: it stays there until the history is saved.
    const session = buildSession(progressAt(goTo(change)), bodyweightKg);
    setSummarySession(session);
    onComplete(session);
  };

  const handleCompleteSet = () => {
    if (justAppeared) return;
    playSetDone(soundEnabled);

    const nextRecords = withSet(exIndex, setIndex, { completed: true, doneAt: Date.now(), ...(currentEx.kind === 'hold' && { confirmed: true }) });
    const isLastSetOfEx = setIndex >= currentEx.sets - 1;
    const nextEx = exerciseAfter();

    if (isLastSetOfEx && nextEx === -1) {
      timeRef.current = activeAt(timeRef.current!, Date.now());
      complete({ records: nextRecords });
      return;
    }

    // Advance pointer & launch automatic rest timer
    const nextRest = currentEx.restSec > 0 ? { endsAt: Date.now() + currentEx.restSec * 1000, totalSec: currentEx.restSec } : null;
    timeRef.current = activeAt(timeRef.current!, Date.now(), nextRest?.endsAt);
    goTo({ records: nextRecords, rest: nextRest, ...(isLastSetOfEx ? { exIndex: nextEx, setIndex: 0 } : { setIndex: setIndex + 1 }) });
  };

  const changeRest = (bySec: number) => {
    const endsAt = rest!.endsAt + bySec * 1000;
    timeRef.current = activeAt(timeRef.current!, Date.now(), endsAt);
    goTo({ rest: { endsAt, totalSec: Math.max(rest!.totalSec, secondsUntil(endsAt, Date.now())) } });
  };

  const handleSkipRest = () => {
    if (justAppeared) return;
    timeRef.current = activeAt(timeRef.current!, Date.now());
    goTo({});
  };

  const handleStopHold = () => {
    const seconds = secondsSince(holdFrom!, Date.now());
    // Stopped before it began: nothing was held.
    if (Date.now() < holdFrom!) setHoldFrom(null);
    else changeSet({ value: seconds });
  };

  const handleSkipExercise = () => {
    setSkipping(null);
    const nextEx = exerciseAfter();
    if (nextEx !== -1) goTo({ exIndex: nextEx, setIndex: 0 });
    else if (completedSetsSoFar > 0) complete({});
    else onNothingDone();
  };

  /** It ends this exercise for the day, and counts for the joint. The sets that were done are kept. It is saved before the screen says what changes. */
  const handleHurt = (joint: Joint | null) => {
    if (justAppeared) return;
    setSkipping(null);
    onHurt(joint, currentEx.exerciseId);
    const before: PainCheck = { ...NO_PAIN, ...pain, ended: [...(pain?.ended ?? []), currentEx.exerciseId] };
    if (joint === null) {
      if (completedSetsSoFar > 0) complete({ pain: { ...before, elsewhere: true } });
      setHurt({ joint });
      return;
    }
    const nextPain = atLeast(before, [joint]);
    const checked = planAfterHurt(plan, exIndex, nextPain);
    const stays = (index: number) => index <= exIndex || checked.plan.exercises.some(({ id }) => id === plan.exercises[index]!.id);
    const next = { plan: { ...plan, exercises: plan.exercises.filter((_, index) => stays(index)) }, records: records.filter((_, index) => stays(index)), pain: nextPain };
    if (checked.plan.exercises.length > 0) goTo({ ...next, exIndex: exIndex + 1, setIndex: 0 });
    else if (completedSetsSoFar > 0) complete(next);
    if (exIndex < plan.exercises.length - 1) setHurt({ joint, checked });
    else if (completedSetsSoFar === 0) onNothingDone();
  };

  const totalSetsPlanned = countPlannedSets(plan, records, pain?.ended);
  const completedSetsSoFar = countCompletedSets(records);
  const progressPct = Math.round((completedSetsSoFar / Math.max(1, totalSetsPlanned)) * 100);

  // During a rest: the set before the next one.
  const exBefore = setIndex > 0 ? exIndex : records.slice(0, exIndex).map((exSets) => exSets.at(-1)!.completed).lastIndexOf(true);
  const last = { ex: exBefore, set: setIndex > 0 ? setIndex - 1 : (plan.exercises[exBefore]?.sets ?? 0) - 1 };
  const lastEx = plan.exercises[last.ex];
  const lastSet = records[last.ex]?.[last.set];

  const isLast = exerciseAfter() === -1 && setIndex === currentEx.sets - 1;

  if (hurt) {
    const goesOn = hurt.joint !== null && hurt.checked.plan.exercises.length > 0;
    return (
      <HurtScreen
        hurt={hurt}
        pain={pain ?? NO_PAIN}
        waiting={justAppeared}
        onContinue={() => {
          setHurt(null);
          if (!goesOn && !summarySession) onNothingDone();
        }}
      />
    );
  }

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
          <Button kind="main" className={MAIN_BUTTON} aria-disabled={justAppeared} onClick={() => !justAppeared && onFinish(summarySession)}>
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

      {rest ? (
        <>
          <main className="flex flex-1 flex-col overflow-y-auto px-4 py-2 text-center">
            <div className="my-auto">
              <Timer text={String(restLeft)} label={t('secondsLeft')} left={restLeft! / rest.totalSec} />
              <p className="mt-3">
                <Label tone="signal">{t('next')}</Label>
              </p>
              <Large highest={88} className="mt-1 text-title font-black">
                {shownEx.name}
              </Large>
              <Large highest={44} className="mt-1 text-3xl leading-none font-extrabold text-muted">
                {t('set', { set: setIndex + 1, count: currentEx.sets })}
              </Large>
              {lastEx && lastSet?.completed && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3">
                  <p className="text-base">
                    <span className="text-muted">{t('lastSet')}</span>{' '}
                    <span className="number font-semibold">{t(lastEx.kind === 'hold' ? 'common:amount.sec' : 'common:amount.reps', { count: lastSet.value })}</span>
                    {lastEx.kind === 'weighted' && (
                      <>
                        {' '}
                        <span className="number font-semibold whitespace-nowrap">({t('common:load', { kg: lastSet.loadKg ?? 0 })})</span>
                      </>
                    )}
                  </p>
                  <Button onClick={() => setChanging(last)}>{t('change.button')}</Button>
                </div>
              )}
            </div>
          </main>
          <div className="flex gap-3 px-4 pt-2 pb-3">
            <Button className={REST_BUTTON} onClick={() => changeRest(-15)}>
              {t('less')}
            </Button>
            <Button className={REST_BUTTON} onClick={() => changeRest(15)}>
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
              <Button kind="quiet" className="-me-2 text-text" onClick={() => setSkipping('ask')}>
                {t('skip')}
                <ChevronRight className="size-5 shrink-0 rtl:-scale-x-100" />
              </Button>
            </div>
            <h1>
              <Large highest={112} className="text-5xl leading-[0.95] font-black">
                {shownEx.name}
              </Large>
            </h1>
            {currentEx.amount && <p className="mt-2 text-base font-semibold">{currentEx.amount}</p>}
            {currentEx.normalSets !== undefined && <p className="mt-1 text-base font-semibold text-park">{t('oneFewer')}</p>}
            <SafetyNotes items={currentEx.safety} />
            <EasierNote text={shownEx.easier} />
            {easierVersionOf(currentEx.exerciseId) !== null && holdFrom === null && (
              <Button className="mt-2" onClick={() => chooseVersion(shownEx.easier === undefined)}>
                {shownEx.easier === undefined ? t('toEasier') : t('toFull')}
              </Button>
            )}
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
              {/* 48 px for each set, on a line of its own when they do not fit next to the words. */}
              <div className="flex-1" style={{ minWidth: `min(100%, ${currentEx.sets * 48}px)` }}>
                <SetMarks
                  total={currentEx.sets}
                  done={records[exIndex]!.filter((set) => set.completed).length}
                  current={setIndex}
                  failed={(set) => records[exIndex]![set]!.value === 0}
                  label={t('marks', { done: records[exIndex]!.filter((set) => set.completed).length, count: currentEx.sets })}
                  onOpen={(set) => setChanging({ ex: exIndex, set })}
                  openLabel={(set) => t(records[exIndex]![set]!.value === 0 ? 'change.markNotDone' : 'change.mark', { set: set + 1 })}
                />
              </div>
            </div>
            {currentEx.kind === 'hold' && <p className="text-center text-lg leading-tight font-bold">{t('hold', { seconds: currentEx.targetText ?? currentEx.targetValue })}</p>}
            {holdFrom !== null ? (
              <div className="text-center">
                <p className="text-base text-muted">{readyIn > 0 ? t('getReady') : t('held')}</p>
                <HoldTime>{readyIn > 0 ? String(readyIn) : t('seconds', { count: held })}</HoldTime>
              </div>
            ) : (
              <SetSteppers ex={currentEx} set={currentSet} onChange={changeSet} />
            )}
            {currentEx.kind === 'hold' && holdFrom === null && (
              <Button icon={Play} className="min-h-14 w-full text-lg" onClick={() => setHoldFrom(Date.now() + GET_READY_SEC * 1000)}>
                {t('startHold')}
              </Button>
            )}
          </div>
        </main>
      )}

      <ActionBar>
        {/* `aria-disabled`: in the first moment, a tap was meant for what was there before. */}
        {rest ? (
          <Button className={MAIN_BUTTON} aria-disabled={justAppeared} onClick={handleSkipRest}>
            {t('skipRest')}
          </Button>
        ) : holdFrom !== null ? (
          <Button kind="main" icon={Square} className={MAIN_BUTTON} onClick={handleStopHold}>
            {t('stopHold')}
          </Button>
        ) : (
          <Button kind="main" icon={currentSet.value === 0 ? undefined : Check} className={MAIN_BUTTON} aria-disabled={justAppeared} onClick={handleCompleteSet}>
            {currentSet.value === 0 ? t('notDone') : isLast ? t('finish') : t('complete')}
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
            {completedSetsSoFar > 0 && (
              <Button
                onClick={() => {
                  setLeaving(false);
                  complete({});
                }}
              >
                {t('leave.save')}
              </Button>
            )}
            <Button kind="danger" onClick={onCancel}>
              {t('leave.yes')}
            </Button>
          </div>
        </BottomSheet>
      )}

      {skipping === 'ask' && (
        <BottomSheet title={t('skipping.title')} closeLabel={t('common:close')} onClose={() => setSkipping(null)}>
          <p className="text-base">
            {MUSCLE_UP.guide!.painRule}
            {completedSetsSoFar > 0 && ` ${t('skipping.kept')}`}
          </p>
          <div className="mt-5 grid gap-3">
            <Button kind="main" onClick={handleSkipExercise}>
              {t('skipping.skip')}
            </Button>
            <Button onClick={() => setSkipping('where')}>{t('skipping.hurts')}</Button>
          </div>
        </BottomSheet>
      )}

      {skipping === 'where' && (
        <BottomSheet title={t('skipping.where')} closeLabel={t('common:close')} onClose={() => setSkipping(null)}>
          <div className="grid gap-3">
            {JOINTS.map((joint) => (
              <Button key={joint} className="min-h-14" aria-disabled={justAppeared} onClick={() => handleHurt(joint)}>
                {t(`pain:joint.${joint}`)}
              </Button>
            ))}
            <Button className="min-h-14" aria-disabled={justAppeared} onClick={() => handleHurt(null)}>
              {t('skipping.elsewhere')}
            </Button>
          </div>
        </BottomSheet>
      )}

      {changing && <ChangeSetSheet ex={versionOf(plan.exercises[changing.ex]!, records[changing.ex]![changing.set]!)} index={changing.set} set={records[changing.ex]![changing.set]!} onSave={changeDoneSet} onClose={() => setChanging(null)} />}

      {asking && (
        <BottomSheet title={t('notice.title')} closeLabel={t('common:close')} onClose={() => answer(false)}>
          <p className="text-base">{t('notice.why')}</p>
          <div className="mt-5 grid gap-3">
            <Button kind="main" onClick={() => answer(true)}>
              {t('notice.yes')}
            </Button>
            <Button onClick={() => answer(false)}>{t('notice.no')}</Button>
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
