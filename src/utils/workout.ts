import type { CompletedSession, SetRecord, WorkoutPlan, WorkoutProgress } from '../types';

export function countCompletedSets(records: SetRecord[][]): number {
  return records.reduce((sum, sets) => sum + sets.filter((set) => set.completed).length, 0);
}

/** What goes to the history. The id belongs to the workout, so it can never be there twice. */
export function buildSession({ id, plan, records, elapsedSec, savedAt }: Omit<WorkoutProgress, 'exIndex' | 'setIndex'>): CompletedSession {
  const exercises = plan.exercises.map((ex, i) => {
    const done = records[i].filter((set) => set.completed);
    const values = done.map((set) => (ex.kind === 'weighted' ? (set.loadKg ?? 0) : set.value));
    return {
      name: ex.name,
      path: ex.path,
      setsCompleted: done.length,
      bestValue: Math.max(0, ...values),
      unit: ex.kind === 'weighted' ? ('kg' as const) : ex.kind === 'hold' ? ('sec' as const) : ('reps' as const),
      ...(ex.lift && done.length > 0
        ? {
            target: {
              lift: ex.lift,
              reps: ex.targetValue,
              loadKg: Math.min(...values),
              reached: done.length === ex.sets && done.every((set) => set.value >= ex.targetValue),
            },
          }
        : {}),
      reps: ex.kind === 'hold' ? 0 : done.reduce((sum, set) => sum + set.value, 0),
    };
  });
  const totalSetsCompleted = countCompletedSets(records);
  const plannedSets = plan.exercises.reduce((sum, ex) => sum + ex.sets, 0);
  return {
    id,
    date: new Date(savedAt).toISOString().slice(0, 10),
    timestamp: savedAt,
    title: plan.title,
    focus: plan.focus,
    durationSec: elapsedSec,
    xpEarned: Math.max(30, Math.round(plan.xpReward * (totalSetsCompleted / Math.max(1, plannedSets)))),
    totalSetsCompleted,
    totalReps: exercises.reduce((sum, ex) => sum + ex.reps, 0),
    highlights:
      totalSetsCompleted > 0
        ? [`Completed ${totalSetsCompleted} sets in ${Math.max(1, Math.round(elapsedSec / 60))} min`]
        : [],
    exercises: exercises.filter((ex) => ex.setsCompleted > 0).map(({ reps: _, ...ex }) => ex),
  };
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
  return fits && countCompletedSets(records) > 0 ? progress : null;
}
