/** How long a workout took. The app may lie open for hours: only the first minutes after a set belong to the workout. */
import type { WorkoutProgress } from '../types';

/** Decided by the owner on 2027-01-02: at most this long after the last set, or after the end of its rest. */
export const COUNTED_AFTER_MS = 15 * 60 * 1000;

export interface WorkoutTime {
  /** As if it started then, without the time that does not count. */
  from: number;
  /** The last set, or the end of its rest. It may be in the future. Before the first set: the start. */
  active: number;
}

export const startTime = (now: number): WorkoutTime => ({ from: now, active: now });

export const workoutSeconds = ({ from, active }: WorkoutTime, now: number): number => Math.max(0, Math.floor((Math.min(now, active + COUNTED_AFTER_MS) - from) / 1000));

/** A set is done, or its rest is changed or skipped. What was too long before it stays out. */
export function activeAt({ from, active }: WorkoutTime, now: number, restEndsAt?: number): WorkoutTime {
  return { from: from + Math.max(0, now - (active + COUNTED_AFTER_MS)), active: restEndsAt ?? now };
}

/** A workout that goes on. The time that the app was closed does not count. A rest went on. */
export function timeOf({ elapsedSec, savedAt, rest, records }: WorkoutProgress, now: number): WorkoutTime {
  const restWent = rest ? Math.max(0, Math.min(now, rest.endsAt) - savedAt) : 0;
  const from = now - elapsedSec * 1000 - restWent;
  if (rest) return { from, active: Math.max(now, rest.endsAt) };
  const lastSet = Math.max(0, ...records.flat().map((set) => (set.completed ? (set.doneAt ?? 0) : 0)));
  // What counted after the last set before the app was closed is not given again.
  const used = lastSet > 0 ? Math.min(COUNTED_AFTER_MS, Math.max(0, savedAt - lastSet)) : 0;
  return { from, active: now - used };
}
