import { WORKOUT_ID } from '../content/muscleUp';
import { versionOf } from '../data/easier';
import { exerciseIdOf, joinedId } from '../data/exercises';
import { isPainCheck } from '../data/pain';
import type { CompletedSession, DoneSet, SetRecord, WorkoutExercise, WorkoutPlan, WorkoutProgress } from '../types';
import { localDate } from './date';

export function countCompletedSets(records: SetRecord[][]): number {
  return records.reduce((sum, sets) => sum + sets.filter((set) => set.completed).length, 0);
}

/** The sets that worked. One with 0 was tried: it counts as a set, and for nothing else. */
const worked = (sets: SetRecord[]) => sets.filter((set) => set.value > 0);

/** An exercise that ended because it hurts is complete with the sets that were done: nothing is missing. */
export function countPlannedSets(plan: WorkoutPlan, records: SetRecord[][], ended: string[] = []): number {
  return plan.exercises.reduce((sum, ex, i) => sum + (ended.includes(ex.exerciseId) ? records[i]!.filter((set) => set.completed).length : ex.sets), 0);
}

/** Older versions saved a workout when every exercise was skipped. It stays in the history, and does not count. */
export const notEmpty = (sessions: CompletedSession[]): CompletedSession[] => sessions.filter((session) => session.totalSetsCompleted > 0);

function doneSet(planned: WorkoutExercise, set: SetRecord, bodyweightKg?: number): DoneSet {
  const { value, loadKg, doneAt, confirmed } = set;
  const ex = versionOf(planned, set);
  const unit = ex.kind === 'hold' ? 'seconds' : 'reps';
  const weighted = ex.kind === 'weighted';
  return {
    exerciseId: ex.exerciseId,
    name: ex.name,
    ...(ex.easier !== undefined && { easier: true }),
    [unit]: value,
    ...(ex.kind === 'hold' && !confirmed && { assumed: true }),
    ...(weighted && { addedKg: loadKg ?? 0 }),
    ...(bodyweightKg !== undefined && { bodyweightKg }),
    planned: {
      sets: ex.normalSets ?? ex.sets,
      [unit]: ex.targetValue,
      ...(weighted && ex.targetLoadKg !== undefined && { addedKg: ex.targetLoadKg }),
      ...(ex.amount !== undefined && { text: ex.amount }),
    },
    ...(doneAt !== undefined && { doneAt }),
  };
}

/** What goes to the history. The id belongs to the workout, so it can never be there twice. No `bodyweightKg` when nobody entered it. */
export function buildSession({ id, date, plan, records, elapsedSec, savedAt, pain }: Omit<WorkoutProgress, 'exIndex' | 'setIndex' | 'rest'>, bodyweightKg?: number): CompletedSession {
  // The easier version and the full exercise apart: one never counts as the other.
  const versions = plan.exercises.flatMap((ex, i) => {
    const done = records[i].filter((set) => set.completed);
    const names = [...new Set(done.map((set) => versionOf(ex, set).name))];
    return names.map((name) => ({ ex: { ...ex, name }, done: done.filter((set) => versionOf(ex, set).name === name) }));
  });
  const exercises = versions.map(({ ex, done }) => {
    const values = worked(done).map((set) => (ex.kind === 'weighted' ? (set.loadKg ?? 0) : set.value));
    return {
      name: ex.name,
      path: ex.path,
      setsCompleted: done.length,
      bestValue: Math.max(0, ...values),
      unit: ex.kind === 'weighted' ? ('kg' as const) : ex.kind === 'hold' ? ('sec' as const) : ('reps' as const),
      // The load of a set that did not work is not a load that was lifted.
      ...(ex.lift && values.length > 0
        ? {
            target: {
              lift: ex.lift,
              reps: ex.targetValue,
              loadKg: Math.min(...values),
              // With one set fewer because something hurts, the load does not go up.
              reached: done.length === (ex.normalSets ?? ex.sets) && done.every((set) => set.value >= ex.targetValue),
            },
          }
        : {}),
      reps: ex.kind === 'hold' ? 0 : done.reduce((sum, set) => sum + set.value, 0),
    };
  });
  const totalSetsCompleted = countCompletedSets(records);
  const setsThatWorked = worked(records.flat().filter((set) => set.completed)).length;
  const plannedSets = countPlannedSets(plan, records, pain?.ended);
  return {
    id,
    date,
    timestamp: savedAt,
    title: plan.title,
    focus: plan.focus,
    durationSec: elapsedSec,
    xpEarned: Math.max(30, Math.round(plan.xpReward * (totalSetsCompleted / Math.max(1, plannedSets)))),
    totalSetsCompleted,
    totalReps: exercises.reduce((sum, ex) => sum + ex.reps, 0),
    highlights:
      setsThatWorked > 0
        ? [`Completed ${setsThatWorked} sets in ${Math.max(1, Math.round(elapsedSec / 60))} min`]
        : [],
    exercises: exercises.map(({ reps: _, ...ex }) => ex),
    sets: plan.exercises.flatMap((ex, i) => records[i].filter((set) => set.completed).map((set) => doneSet(ex, set, bodyweightKg))),
    ...(pain && { pain }),
  };
}

export interface SetGroup {
  name: string;
  /** A new line for each load. */
  lines: { unit: 'reps' | 'sec'; values: number[]; addedKg?: number }[];
}

/** The sets of a workout as the history shows them: for each exercise, "5 · 4 · 3 · 2 reps". */
export function groupSets(sets: DoneSet[]): SetGroup[] {
  const groups: SetGroup[] = [];
  for (const { name, reps, seconds, addedKg } of sets) {
    if (groups.at(-1)?.name !== name) groups.push({ name, lines: [] });
    const { lines } = groups.at(-1)!;
    const unit = seconds === undefined ? 'reps' : 'sec';
    const last = lines.at(-1);
    const value = seconds ?? reps ?? 0;
    if (last && last.unit === unit && last.addedKg === addedKg) last.values.push(value);
    else lines.push({ unit, values: [value], ...(addedKg !== undefined && { addedKg }) });
  }
  return groups;
}

/** Null when the player could not go on from it. */
export function parseProgress(value: unknown): WorkoutProgress | null {
  const progress = value as WorkoutProgress | null;
  const plan: WorkoutPlan | undefined = progress?.plan;
  if (!progress || !Array.isArray(plan?.exercises) || !Array.isArray(progress.records)) return null;
  const { id, records, exIndex, setIndex, elapsedSec, savedAt } = progress;
  const fits =
    typeof id === 'string' &&
    records.length === plan.exercises.length &&
    plan.exercises.every((ex, i) => Array.isArray(records[i]) && records[i].length === ex.sets && records[i].every((set) => typeof set?.value === 'number')) &&
    records[exIndex]?.[setIndex] !== undefined &&
    Number.isFinite(elapsedSec) &&
    Number.isFinite(savedAt);
  return fits && countCompletedSets(records) > 0 ? upToDate(progress) : null;
}

/** A workout that an older version saved has no ids and no day. Its own id says when it started. */
function upToDate(progress: WorkoutProgress): WorkoutProgress {
  const started = Number(/^sess-(\d{13})$/.exec(progress.id)?.[1]) || progress.savedAt;
  const exerciseId = ({ id, name }: WorkoutExercise) => (id.startsWith(WORKOUT_ID) ? id.slice(WORKOUT_ID.length) : exerciseIdOf(name.replace(/ \(easier\)$/, '')));
  const { rest, pain, ...others } = progress;
  return {
    ...others,
    ...(Number.isFinite(rest?.endsAt) && Number.isFinite(rest?.totalSec) && { rest }),
    ...(isPainCheck(pain) && { pain }),
    date: progress.date ?? localDate(new Date(started)),
    plan: { ...progress.plan, exercises: progress.plan.exercises.map((ex) => ({ ...ex, exerciseId: joinedId(ex.exerciseId ?? exerciseId(ex)) })) },
  };
}
