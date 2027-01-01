/** Three people for the tests of a screen: with nothing, with a little, and with very much. */
import { exerciseIdOf } from '../src/data/exercises';
import type { AppState, AthleteProfile, CompletedSession, DoneSet, FocusMode, LiftId, WeightedPrEntry } from '../src/types';
import { PROFILE } from './helpers';

export type User = Partial<Omit<AppState, 'profile'>> & { profile: AthleteProfile };

const DAY = 86_400_000;
/** Noon: the same day in UTC and here. */
const noon = (daysAgo: number) => new Date().setUTCHours(12, 0, 0, 0) - daysAgo * DAY;
const day = (daysAgo: number) => new Date(noon(daysAgo)).toISOString().slice(0, 10);

const KINDS: { title: string; focus: FocusMode; exercises: CompletedSession['exercises'] }[] = [
  {
    title: 'Full Park Session',
    focus: 'balanced',
    exercises: [
      { name: 'Strict pull-up', path: 'skills', setsCompleted: 4, bestValue: 8, unit: 'reps' },
      { name: 'Weighted Parallel Dip', path: 'weighted', setsCompleted: 4, bestValue: 32.5, unit: 'kg' },
    ],
  },
  {
    title: 'Heavy Iron & Steel',
    focus: 'weighted',
    exercises: [{ name: 'Weighted Pull-Up', path: 'weighted', setsCompleted: 5, bestValue: 20, unit: 'kg' }],
  },
  {
    title: 'Skill Mastery Block',
    focus: 'skills',
    exercises: [{ name: 'Chest-to-Wall Line Hold', path: 'skills', setsCompleted: 1, bestValue: 32, unit: 'sec' }],
  },
];

/** Every second workout has its sets, as the app saves them. The others are older. */
const setsOf = (exercises: CompletedSession['exercises'], doneAt: number): DoneSet[] =>
  exercises.flatMap(({ name, setsCompleted, bestValue, unit }) =>
    Array.from({ length: setsCompleted }, (_, n) => ({
      exerciseId: exerciseIdOf(name),
      name,
      ...(unit === 'sec' ? { seconds: bestValue } : { reps: unit === 'kg' ? 5 : bestValue - n }),
      ...(unit === 'kg' && { addedKg: n === 0 ? bestValue : bestValue - 2.5 }),
      bodyweightKg: 80,
      planned: { sets: setsCompleted, ...(unit === 'sec' ? { seconds: bestValue } : { reps: 5 }) },
      doneAt: doneAt + n,
    })),
  );

const workout = (daysAgo: number, index: number, title?: string): CompletedSession => {
  const kind = KINDS[index % KINDS.length]!;
  return {
    id: `sess-${noon(daysAgo)}-${index}`,
    date: day(daysAgo),
    timestamp: noon(daysAgo) + index,
    title: title ?? kind.title,
    focus: kind.focus,
    durationSec: 2400,
    xpEarned: 120,
    totalSetsCompleted: kind.exercises.reduce((sum, exercise) => sum + exercise.setsCompleted, 0),
    totalReps: 60,
    highlights: ['Completed 13 sets in 40 min'],
    exercises: kind.exercises,
    ...(index % 2 === 0 && { sets: setsOf(kind.exercises, noon(daysAgo)) }),
  };
};

const record = (daysAgo: number, lift: LiftId, addedKg: number, bodyweightKg: number): WeightedPrEntry => ({
  id: `pr-${noon(daysAgo)}-${lift}`,
  date: day(daysAgo),
  lift,
  addedKg,
  reps: 5,
  bodyweightKg,
  estimated1RmKg: Math.round((bodyweightKg + addedKg) * (1 + 5 / 30) * 10) / 10,
});

export const USERS: Record<'new' | 'normal' | 'heavy', User> = {
  new: {
    profile: { ...PROFILE, maxPullUps: 0, maxDips: 0, handstandBaseline: 'none', level: 1, xp: 120, experience: 'new', training: 'bodyweight' },
  },
  normal: {
    profile: PROFILE,
    masteredStepIds: ['hs-1', 'hs-2', 'fl-1'],
    completedCircuitIds: ['end-1'],
    sessions: [1, 3, 3, 6, 9, 14].map((daysAgo, index) => workout(daysAgo, index)),
    weightedPrs: [record(20, 'pullup', 10, 80), record(9, 'pullup', 15, 80), record(3, 'pullup', 22.5, 80), record(8, 'dip', 30, 80)],
    challenges: [
      { id: 'ch-2', title: '100 pull-ups this week', targetValue: 100, currentValue: 45, unit: 'reps', deadlineLabel: 'Personal target', path: 'endurance' },
      { id: 'ch-1', title: 'First muscle-up', targetValue: 6, currentValue: 6, unit: 'steps', deadlineLabel: 'Personal target', path: 'skills' },
    ],
  },
  heavy: {
    profile: { ...PROFILE, name: 'Maximiliane-Alexandra von Hohenstein', bodyweightKg: 102.5, maxPullUps: 40, maxDips: 60, level: 12, xp: 45_000 },
    masteredStepIds: ['hs-1', 'hs-2', 'hs-3', 'hs-4', 'hs-5', 'hs-6', 'fl-1', 'fl-2', 'fl-3', 'fl-4', 'fl-5', 'fl-6'],
    completedCircuitIds: ['end-1', 'end-2', 'end-3', 'end-4', 'end-5'],
    sessions: Array.from({ length: 300 }, (_, index) =>
      workout(Math.floor(index * 1.3), index, index === 0 ? 'First Strict Muscle-Up: Chest-to-bar pull-ups and straight-bar dips' : undefined),
    ),
    weightedPrs: Array.from({ length: 60 }, (_, index) =>
      record(3 * (59 - index), index % 2 ? 'dip' : 'pullup', index % 2 ? 62.5 + index : Math.min(102.5, 45 + index), 102.5),
    ),
    challenges: Array.from({ length: 6 }, (_, index) => ({
      id: `ch-${6 - index}`,
      title: index === 0 ? 'Hundred and twenty chest-to-bar pull-ups with a full stop at the bottom' : `Goal number ${index}`,
      targetValue: index === 0 ? 12_500 : 40,
      currentValue: index === 0 ? 10_250 : index * 8,
      unit: index === 0 ? 'repetitions' : 'reps',
      deadlineLabel: 'Personal target',
      path: (['skills', 'endurance', 'weighted'] as const)[index % 3]!,
    })),
  },
};
