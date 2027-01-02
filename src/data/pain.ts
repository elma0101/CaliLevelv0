/**
 * What a workout becomes when something hurts. The rules are the owner's, and fixed:
 * 1, one set fewer, at least one. 2, left out today. 3, left out, and the app says to see a doctor or physiotherapist.
 * For each exercise, the highest answer of the joints that it loads counts.
 */
import { jointsOf } from '../content/muscleUp';
import type { CompletedSession, Joint, PainAnswers, PainCheck, WorkoutExercise, WorkoutPlan } from '../types';
import { localDate } from '../utils/date';

export const JOINTS: readonly Joint[] = ['elbow', 'shoulder', 'wrist'];
export const NO_PAIN: PainAnswers = { elbow: 0, shoulder: 0, wrist: 0 };

export interface PlanChange {
  exercise: WorkoutExercise;
  /** `ended`: it hurt in a workout earlier today. */
  kind: 'fewer' | 'leftOut' | 'ended';
  /** Why: the joints with the highest answer. */
  joints: Joint[];
}

export interface CheckedPlan {
  plan: WorkoutPlan;
  changes: PlanChange[];
  /** One of the changed exercises has no approved list of joints: it counts as if it loads every joint. */
  unlisted: boolean;
}

/** "Any sharp pain ends the exercise for that day": also for the next workout of the day. */
export function endedToday(sessions: CompletedSession[], now = new Date()): string[] {
  const today = localDate(now);
  return sessions.filter(({ date, timestamp }) => date === today || localDate(new Date(timestamp)) === today).flatMap(({ pain }) => pain?.ended ?? []);
}

export function checkPlan(plan: WorkoutPlan, pain: PainAnswers, ended: string[]): CheckedPlan {
  const changes: PlanChange[] = [];
  let unlisted = false;
  const exercises = plan.exercises.flatMap((exercise): WorkoutExercise[] => {
    if (ended.includes(exercise.exerciseId)) {
      changes.push({ exercise, kind: 'ended', joints: [] });
      return [];
    }
    const listed = jointsOf(exercise.exerciseId);
    const loaded = listed ?? JOINTS;
    const level = Math.max(0, ...loaded.map((joint) => pain[joint]));
    const sets = level === 1 ? Math.max(1, exercise.sets - 1) : exercise.sets;
    if (level < 2 && sets === exercise.sets) return [exercise];
    changes.push({ exercise, kind: level === 1 ? 'fewer' : 'leftOut', joints: loaded.filter((joint) => pain[joint] === level) });
    unlisted ||= listed === null;
    return level === 1 ? [{ ...exercise, sets, normalSets: exercise.sets }] : [];
  });
  return { plan: { ...plan, exercises }, changes, unlisted };
}

const isLevel = (value: unknown) => value === 0 || value === 1 || value === 2 || value === 3;

export function isPainCheck(value: unknown): value is PainCheck {
  const pain = value as PainCheck | null | undefined;
  return (
    typeof pain === 'object' &&
    pain !== null &&
    JOINTS.every((joint) => isLevel(pain[joint])) &&
    (pain.ended === undefined || (Array.isArray(pain.ended) && pain.ended.every((id) => typeof id === 'string')))
  );
}
