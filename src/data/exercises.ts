import type { AppState, CompletedSession, DoneSet } from '../types';

/**
 * The ids of the exercises that are not in muscleUp.json, by the name that the app shows.
 *
 * They are in saved workouts: never change or reuse one. A new name of the same exercise gets a new line with the same id.
 * Two names have one id only when it is certain that they are one exercise. When it is not, they stay apart.
 */
const IDS: Record<string, string> = {
  // Of the muscle-up roadmap, under another name. The owner confirmed on 2027-01-01 that they are the same.
  'Strict Pull-Ups': 'strict-pull-up',
  'Parallel Bar Dips': 'parallel-bar-dip',
  'Chest-to-Bar Pull-Ups': 'chest-to-bar-pull-up',
  'Straight-Bar Dips': 'straight-bar-dip',
  'Pull-Up': 'strict-pull-up',
  'Pull-Ups': 'strict-pull-up',
  'Parallel Dip': 'parallel-bar-dip',
  Dips: 'parallel-bar-dip',
  'Bar Muscle-Ups': 'strict-muscle-up',

  // One lift with one record and one load, under two names.
  'Weighted Pull-Up': 'weighted-pull-up',
  'Weighted Dip': 'weighted-dip',
  'Weighted Parallel Dip': 'weighted-dip',

  'Muscle-Up or High Pull': 'muscle-up-or-high-pull',
  'Park Finisher: Pull + Dip Superset': 'pull-dip-superset',
  'Push-Ups': 'push-up',
  'Decline Push-Ups': 'decline-push-up',
  'Diamond Push-Ups': 'diamond-push-up',
  'Plyo Push-Ups': 'plyo-push-up',
  'Air Squats': 'air-squat',
  'Explosive Jump Squats': 'jump-squat',
  'Hanging Knee Raises': 'hanging-knee-raise',

  'Elevated Pike Hold': 'elevated-pike-hold',
  'Wall Walk-Ups': 'wall-walk-up',
  'Chest-to-Wall Line Hold': 'chest-to-wall-hold',
  'Toe & Heel Pulls': 'toe-heel-pull',
  'Freestanding Kick-Up Entries': 'handstand-kick-up',
  '30s Freestanding Handstand': 'freestanding-handstand',

  'Active Hollow Hang': 'active-hollow-hang',
  'Tuck Front Lever Hold': 'tuck-front-lever',
  'Advanced Tuck Front Lever': 'advanced-tuck-front-lever',
  'One-Leg Front Lever': 'one-leg-front-lever',
  'Straddle Front Lever': 'straddle-front-lever',
  'Full Front Lever': 'full-front-lever',
};

/** Ids that were joined with another one. They may be in saved workouts and in backups: never take one away. */
const JOINED: Record<string, string> = {
  'pull-up': 'strict-pull-up',
  'circuit-pull-up': 'strict-pull-up',
  'parallel-dip': 'parallel-bar-dip',
  'circuit-dip': 'parallel-bar-dip',
  'bar-muscle-up': 'strict-muscle-up',
};

export const joinedId = (id: string): string => JOINED[id] ?? id;

/** For everything that is read: the phone, and a backup. The same state when there is nothing to join. */
export function joinExercises(state: AppState): AppState {
  const isOld = (set: DoneSet) => set?.exerciseId in JOINED;
  const hasOld = (session: CompletedSession) => Array.isArray(session?.sets) && session.sets.some(isOld);
  if (!state.sessions.some(hasOld)) return state;
  const join = (set: DoneSet) => (isOld(set) ? { ...set, exerciseId: joinedId(set.exerciseId) } : set);
  return { ...state, sessions: state.sessions.map((session) => (hasOld(session) ? { ...session, sets: session.sets!.map(join) } : session)) };
}

/** A name that is not known is its own id, so it is never counted as another exercise. */
export function exerciseIdOf(name: string): string {
  return IDS[name] ?? name;
}
