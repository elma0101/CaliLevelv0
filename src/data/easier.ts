/** Who cannot do a pull-up or a dip yet gets the easier version. Its text is the approved one of the roadmap. */
import { easierVersion } from '../content/muscleUp';
import type { AthleteProfile, LiftId, WorkoutExercise, WorkoutPlan } from '../types';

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

export function withEasier(plan: WorkoutPlan, profile: AthleteProfile): WorkoutPlan {
  const exercises = plan.exercises.map((exercise) => {
    const needs = (NEEDS[exercise.name] ?? []).filter(({ lift }) => cannotDo(profile, lift));
    if (needs.length === 0) return exercise;
    // The name too: the history must not say that it was the full exercise.
    return { ...exercise, name: `${exercise.name} (easier)`, easier: needs.map(({ like }) => easierVersion(like)).join(' ') };
  });
  return { ...plan, exercises };
}
