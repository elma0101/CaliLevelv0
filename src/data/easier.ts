/** Who cannot do a pull-up or a dip yet, or chose it in a workout, gets the easier version. Its text is the approved one of the roadmap. */
import { easierVersion, easierVersionOf } from '../content/muscleUp';
import type { AppState, AthleteProfile, LiftId, SetRecord, WorkoutExercise, WorkoutPlan } from '../types';

const PULL_UP = { lift: 'pullup', like: 'strict-pull-up' } as const;
const DIP = { lift: 'dip', like: 'parallel-bar-dip' } as const;

/** What an exercise needs, by its name, and the exercise of the roadmap that it is like. */
const NEEDS: Record<string, readonly { lift: LiftId; like: string }[]> = {
  'Strict pull-up': [PULL_UP],
  'Explosive pull-up': [{ lift: 'pullup', like: 'explosive-pull-up' }],
  'Chest-to-bar pull-up': [{ lift: 'pullup', like: 'chest-to-bar-pull-up' }],
  'Parallel-bar dip': [DIP],
  'Straight-bar dip': [{ lift: 'dip', like: 'straight-bar-dip' }],
  'Pull-Up': [PULL_UP],
  'Parallel Dip': [DIP],
  'Park Finisher: Pull + Dip Superset': [PULL_UP, DIP],
  'Strict Pull-Ups': [PULL_UP],
  'Pull-Ups': [PULL_UP],
  'Chest-to-Bar Pull-Ups': [{ lift: 'pullup', like: 'chest-to-bar-pull-up' }],
  'Parallel Bar Dips': [DIP],
  Dips: [DIP],
  'Straight-Bar Dips': [{ lift: 'dip', like: 'straight-bar-dip' }],
  'Muscle-Up or High Pull': [{ lift: 'pullup', like: 'strict-muscle-up' }],
  'Bar Muscle-Ups': [{ lift: 'pullup', like: 'strict-muscle-up' }],
};

export function isPullUp(exercise: WorkoutExercise | undefined): boolean {
  return NEEDS[exercise?.name ?? '']?.[0].lift === 'pullup';
}

/** Only when they said so: before the level form, it is not known. */
export function cannotDo(profile: AthleteProfile, lift: LiftId): boolean {
  return profile.calibrated && (lift === 'pullup' ? profile.maxPullUps : profile.maxDips) === 0;
}

/** The name too: the history must not say that it was the full exercise. */
const MARK = ' (easier)';

/** The easier version, or the full exercise. The same when there is no approved easier version. */
export function asVersion(exercise: WorkoutExercise, easier: boolean): WorkoutExercise {
  const text = easierVersionOf(exercise.exerciseId);
  if (text === null || easier === (exercise.easier !== undefined)) return exercise;
  if (easier) return { ...exercise, name: exercise.name + MARK, easier: text };
  const { easier: _, ...full } = exercise;
  return { ...full, name: exercise.name.endsWith(MARK) ? exercise.name.slice(0, -MARK.length) : exercise.name };
}

/** The exercise as it was or will be done in this set. */
export const versionOf = (exercise: WorkoutExercise, set: Pick<SetRecord, 'easier'>): WorkoutExercise => (set.easier === undefined ? exercise : asVersion(exercise, set.easier));

/** The level form has a new answer. Who chose the full exercise, and now cannot do one, gets the easier version again. */
export const choicesAfterLevelForm = (choices: AppState['easierChoices']): AppState['easierChoices'] => choices && Object.fromEntries(Object.entries(choices).filter(([, easier]) => easier));

export function withEasier(plan: WorkoutPlan, { profile, easierChoices }: Pick<AppState, 'profile' | 'easierChoices'>): WorkoutPlan {
  const exercises = plan.exercises.map((exercise) => {
    const choice = easierChoices?.[exercise.exerciseId];
    if (typeof choice === 'boolean' && easierVersionOf(exercise.exerciseId) !== null) return asVersion(exercise, choice);
    const needs = (NEEDS[exercise.name] ?? []).filter(({ lift }) => cannotDo(profile, lift));
    if (needs.length === 0) return exercise;
    return { ...exercise, name: exercise.name + MARK, easier: needs.map(({ like }) => easierVersion(like)).join(' ') };
  });
  return { ...plan, exercises };
}
