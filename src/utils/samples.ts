/** Takes out the sample data that every new app had until January 2027: "Alex", with six workouts. */
import { calculateCalibration, computeLevelFromXp, createInitialState, earnedXp } from '../data/calilevelData';
import type { AppState, LocalChallenge } from '../types';

const PROFILE = { name: 'Alex', bodyweightKg: 74, maxPullUps: 10, maxDips: 16, handstandBaseline: 'wall' } as const;
/** `mu-…` are from before the approved roadmap. */
const STEPS = ['mu-1', 'mu-2', 'mu-4', 'hs-1', 'hs-2', 'fl-1'];
const CIRCUITS = ['end-1'];
const PRS = ['pr-1', 'pr-2', 'pr-3', 'pr-4', 'pr-5', 'pr-6'];
const CHALLENGES: Record<string, number[]> = { 'ch-1': [0, 3], 'ch-2': [48], 'ch-3': [37.9] };

const isSampleSession = (session: { id: string } | null) => String(session?.id).startsWith('s-init-');
/** One that somebody counted on is theirs. */
const isSampleChallenge = (challenge: LocalChallenge | null) => CHALLENGES[String(challenge?.id)]?.includes(challenge!.currentValue) ?? false;

/** The samples were first in the list. A mark that was taken away and set again is at the end: it stays. */
function withoutFirst(marks: string[], samples: string[]): string[] {
  let start = 0;
  for (const id of samples) if (marks[start] === id) start += 1;
  return marks.slice(start);
}

/**
 * Everything somebody did stays. The sample workouts could not be deleted in the app: without them
 * there is nothing to do, so this never touches marks that were set later.
 */
export function removeSamples(state: AppState): AppState {
  if (!state.sessions.some(isSampleSession)) return state;
  const done = {
    sessions: state.sessions.filter((session) => !isSampleSession(session)),
    weightedPrs: state.weightedPrs.filter((pr) => !PRS.includes(pr?.id)),
    masteredStepIds: withoutFirst(state.masteredStepIds, STEPS),
    completedCircuitIds: withoutFirst(state.completedCircuitIds, CIRCUITS),
  };

  const { profile } = state;
  const isAlex = (Object.keys(PROFILE) as (keyof typeof PROFILE)[]).every((key) => profile[key] === PROFILE[key]);
  const start: { xp: number; starterMastered: string[] } = isAlex
    ? { xp: 0, starterMastered: [] }
    : calculateCalibration(profile.maxPullUps, profile.maxDips, profile.handstandBaseline);
  const own = done.masteredStepIds.filter((id) => !start.starterMastered.includes(id));
  // Never more than before.
  const xp = Math.min(Number(profile.xp) || 0, start.xp + earnedXp({ ...done, masteredStepIds: own }));
  return {
    ...state,
    ...done,
    masteredStepIds: [...start.starterMastered, ...own],
    challenges: state.challenges.filter((challenge) => !isSampleChallenge(challenge)),
    profile: { ...(isAlex ? { ...createInitialState().profile, focus: profile.focus } : profile), xp, level: computeLevelFromXp(xp).level },
  };
}
