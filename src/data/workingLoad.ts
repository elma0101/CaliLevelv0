/** The load of a weighted exercise: it starts at 5 kg and goes up with what was done. */
import type { AppState, LiftId } from '../types';

/** Decided by the owner on 2027-01-01. */
export const FIRST_LOAD_KG = 5;
/** The step of the weight buttons in the workout. */
const LOAD_STEP_KG = 2.5;

const recordTime = ({ id, date }: { id: string; date: string }) => Number(/^pr-(\d{10,})$/.exec(id)?.[1]) || Date.parse(date);

/**
 * The last load for this number of reps, or for more reps. One step more when every rep of every set was done.
 * A record counts when it is newer than the last workout, or when there is nothing else: `share` of its one-rep maximum.
 */
export function getWorkingLoad({ sessions, weightedPrs, profile }: AppState, lift: LiftId, reps: number, share: number): number {
  const done = sessions
    .flatMap(({ timestamp, exercises }) => exercises.map(({ target }) => ({ timestamp, target })))
    .filter(({ target }) => target?.lift === lift)
    .sort((a, b) => a.timestamp - b.timestamp);
  const last = new Map(done.map(({ target }) => [target!.reps, target!]));
  const loads = [...last.values()]
    .filter((target) => target.reps >= reps)
    .map((target) => target.loadKg + (target.reached ? LOAD_STEP_KG : 0));

  const records = weightedPrs.filter((record) => record.lift === lift);
  const lastWorkout = done.at(-1)?.timestamp ?? -Infinity;
  if (records.length > 0 && (loads.length === 0 || records.some((record) => recordTime(record) > lastWorkout))) {
    const best = Math.max(...records.map((record) => record.estimated1RmKg));
    const part = Math.round(((best - profile.bodyweightKg) * share) / LOAD_STEP_KG) * LOAD_STEP_KG;
    // Never more than the record is worth for this number of reps, with the formula of computeEstimated1Rm.
    // The small extra is for its rounding.
    const most = Math.floor((best / (1 + reps / 30) - profile.bodyweightKg) / LOAD_STEP_KG + 0.05) * LOAD_STEP_KG;
    loads.push(Math.max(FIRST_LOAD_KG, Math.min(part, most)));
  }
  return loads.length > 0 ? Math.max(...loads) : FIRST_LOAD_KG;
}
