/**
 * What a workout becomes when something hurts. The rules are the owner's, and fixed:
 * 1, one set fewer, at least one. 2, left out today. 3, left out, and the app says to see a doctor or physiotherapist.
 * For each exercise, the highest answer of the joints that it loads counts.
 */
import { jointsOf } from '../content/muscleUp';
import type { AppState, HurtToday, Joint, PainAnswers, PainCheck, WorkoutExercise, WorkoutPlan } from '../types';
import { localDate } from '../utils/date';

export const JOINTS: readonly Joint[] = ['elbow', 'shoulder', 'wrist'];
export const NO_PAIN: PainAnswers = { elbow: 0, shoulder: 0, wrist: 0 };
/** What "It hurts" during a workout counts as, for its joint and for the rest of the day. */
export const HURT_LEVEL = 2;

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

/** What hurt in a workout of this day. Also from workouts that only say which exercise ended: the version before saved nothing else. */
export function hurtOn({ sessions, hurtToday }: Pick<AppState, 'sessions' | 'hurtToday'>, now: Date): HurtToday {
  const date = localDate(now);
  const workouts = sessions.filter((session) => session.date === date || localDate(new Date(session.timestamp)) === date);
  const hurt = isHurtToday(hurtToday) && hurtToday.date === date ? hurtToday : undefined;
  return {
    date,
    joints: hurt?.joints ?? [],
    ended: [...new Set([...workouts.flatMap(({ pain }) => pain?.ended ?? []), ...(hurt?.ended ?? [])])],
    ...((hurt?.elsewhere || workouts.some(({ pain }) => pain?.elsewhere)) && { elsewhere: true }),
  };
}

/** Both, when they are of the same day. If not, the newer one. */
export function joinHurt(a: HurtToday | undefined, b: HurtToday | undefined): HurtToday | undefined {
  if (!a || !b) return a ?? b;
  if (a.date !== b.date) return a.date > b.date ? a : b;
  return {
    date: a.date,
    joints: JOINTS.filter((joint) => a.joints.includes(joint) || b.joints.includes(joint)),
    ended: [...new Set([...a.ended, ...b.ended])],
    ...((a.elsewhere || b.elsewhere) && { elsewhere: true }),
  };
}

/** A joint that hurt earlier on this day counts as 2, or as more when the answer is more. */
export function atLeast<T extends PainAnswers>(pain: T, joints: Joint[]): T {
  const raised = { ...pain };
  for (const joint of joints) raised[joint] = pain[joint] > HURT_LEVEL ? pain[joint] : HURT_LEVEL;
  return raised;
}

/** "It hurts" in a workout: this exercise ends, and what comes after it follows the rules again. */
export function planAfterHurt(plan: WorkoutPlan, exIndex: number, pain: PainCheck): CheckedPlan {
  // The rules count from the whole number of sets.
  const rest = plan.exercises.slice(exIndex + 1).map(({ normalSets, ...exercise }) => ({ ...exercise, sets: normalSets ?? exercise.sets }));
  return checkPlan({ ...plan, exercises: rest }, pain, pain.ended ?? []);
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

const isTexts = (value: unknown) => Array.isArray(value) && value.every((each) => typeof each === 'string');
const isLevel = (value: unknown) => value === 0 || value === 1 || value === 2 || value === 3;

export function isPainCheck(value: unknown): value is PainCheck {
  const pain = value as PainCheck | null | undefined;
  return (
    typeof pain === 'object' &&
    pain !== null &&
    JOINTS.every((joint) => isLevel(pain[joint])) &&
    (pain.elsewhere === undefined || pain.elsewhere === true) &&
    (pain.ended === undefined || isTexts(pain.ended))
  );
}

export function isHurtToday(value: unknown): value is HurtToday {
  const hurt = value as HurtToday | null | undefined;
  return (
    typeof hurt === 'object' &&
    hurt !== null &&
    typeof hurt.date === 'string' &&
    isTexts(hurt.joints) &&
    hurt.joints.every((joint) => JOINTS.includes(joint)) &&
    isTexts(hurt.ended) &&
    (hurt.elsewhere === undefined || hurt.elsewhere === true)
  );
}
