import { createInitialState } from '../data/calilevelData';
import { joinExercises } from '../data/exercises';
import { AppState, WorkoutProgress } from '../types';
import { removeSamples } from './samples';
import { STORAGE_KEY, WORKOUT_KEY } from './storageKeys';
import { parseProgress } from './workout';

export { STORAGE_KEY, WORKOUT_KEY };
/** With a number behind it: saved data that was damaged. A copy is never replaced, and goes away only with "Delete everything". */
export const COPY_KEY = `${STORAGE_KEY}_damaged`;

/**
 * - `unread`: there may be saved data, but it is not known. Nothing may be saved over it.
 * - `ready`: with `damaged`, a part or all of the saved data could not be used. A copy is kept.
 */
export type LoadResult =
  | { status: 'unread' }
  | { status: 'ready'; state: AppState; damaged: boolean; unfinished: WorkoutProgress | null };

const LISTS = ['masteredStepIds', 'completedCircuitIds', 'weightedPrs', 'sessions', 'challenges'] as const;

export function loadAppState(): LoadResult {
  if (typeof window === 'undefined') {
    return { status: 'ready', state: createInitialState(), damaged: false, unfinished: null };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const { state: found, damaged } = raw === null ? { state: createInitialState(), damaged: false } : parseState(raw);
    const state = joinExercises(removeSamples(found));
    if (raw !== null && damaged) keepCopy(raw);
    const unfinished = loadWorkout();
    // It is in the history already, when the app was closed just before it was removed.
    const finished = state.sessions.some((session) => session?.id === unfinished?.id);
    return { status: 'ready', state, damaged, unfinished: finished ? null : unfinished };
  } catch (error) {
    // Reading failed, or the copy could not be saved.
    console.error(error);
    return { status: 'unread' };
  }
}

/** False when it was not saved, for example because the storage is full. What was saved before stays. */
export function saveAppState(state: AppState): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

/** Null when there is none, or when it cannot be used. Fails when it cannot be read. */
function loadWorkout(): WorkoutProgress | null {
  const raw = window.localStorage.getItem(WORKOUT_KEY);
  if (raw === null) return null;
  try {
    return parseProgress(JSON.parse(raw));
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** False when it was not saved. */
export function saveWorkout(progress: WorkoutProgress): boolean {
  try {
    window.localStorage.setItem(WORKOUT_KEY, JSON.stringify(progress));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

export function clearWorkout(): void {
  try {
    window.localStorage.removeItem(WORKOUT_KEY);
  } catch (error) {
    console.error(error);
  }
}

function parseState(raw: string): { state: AppState; damaged: boolean } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { state: createInitialState(), damaged: true };
  }
  return usableState(parsed);
}

/** Keeps every part that is usable. A part that is missing gets its default and is not damage. */
export function usableState(parsed: unknown): { state: AppState; damaged: boolean } {
  const base = createInitialState();
  if (!isRecord(parsed)) return { state: base, damaged: true };

  const saved: Record<string, unknown> = { ...parsed };
  let damaged = false;
  for (const key of LISTS) {
    if (Array.isArray(saved[key])) continue;
    if (key in saved) damaged = true;
    delete saved[key];
  }
  if (!isRecord(saved.profile)) {
    if ('profile' in saved) damaged = true;
    delete saved.profile;
  }
  const usable = saved as Partial<AppState>;
  return {
    state: { ...base, ...usable, profile: { ...base.profile, ...usable.profile } },
    damaged,
  };
}

/** Instead of data that cannot be read. A copy of that data is kept. Fails when one of the two cannot be saved. */
export function startAgainInBrowser(state: AppState): void {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== null) keepCopy(raw);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** Fails when the copy cannot be saved. */
function keepCopy(raw: string): void {
  for (let n = 1; ; n++) {
    const key = `${COPY_KEY}_${n}`;
    const kept = window.localStorage.getItem(key);
    if (kept === raw) return;
    if (kept === null) {
      window.localStorage.setItem(key, raw);
      return;
    }
  }
}

/** For "Delete everything" on the phone, when the data is somewhere else. Fails when it cannot be deleted. */
export function deleteAppState(): void {
  for (const key of Object.keys(window.localStorage)) {
    if (key === STORAGE_KEY || key === WORKOUT_KEY || key.startsWith(COPY_KEY)) window.localStorage.removeItem(key);
  }
}

/** For "Delete everything". */
export function deleteCopies(): void {
  try {
    for (let n = 1; window.localStorage.getItem(`${COPY_KEY}_${n}`) !== null; n++) window.localStorage.removeItem(`${COPY_KEY}_${n}`);
  } catch (error) {
    console.error(error);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
