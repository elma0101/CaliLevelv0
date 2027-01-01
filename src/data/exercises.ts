/**
 * The ids of the exercises that are not in muscleUp.json, by the name that the app shows.
 *
 * They are in saved workouts: never change or reuse one. A new name of the same exercise gets a new line with the same id.
 * Two names have one id only when it is certain that they are one exercise. When it is not, they stay apart.
 */
const IDS: Record<string, string> = {
  // Of the muscle-up roadmap, under another name.
  'Strict Pull-Ups': 'strict-pull-up',
  'Parallel Bar Dips': 'parallel-bar-dip',
  'Chest-to-Bar Pull-Ups': 'chest-to-bar-pull-up',
  'Straight-Bar Dips': 'straight-bar-dip',

  // Maybe one of the roadmap too. The owner decides.
  'Pull-Up': 'pull-up',
  'Parallel Dip': 'parallel-dip',
  'Pull-Ups': 'circuit-pull-up',
  Dips: 'circuit-dip',
  'Bar Muscle-Ups': 'bar-muscle-up',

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

/** A name that is not known is its own id, so it is never counted as another exercise. */
export function exerciseIdOf(name: string): string {
  return IDS[name] ?? name;
}
