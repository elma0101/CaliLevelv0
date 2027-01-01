import { createInitialState } from '../data/calilevelData';
import { AppState } from '../types';

export const STORAGE_KEY = 'calilevel_state_v1';
/** With a number behind it: saved data that was damaged. A copy is never replaced. */
export const COPY_KEY = `${STORAGE_KEY}_damaged`;

/**
 * - `unread`: there may be saved data, but it is not known. Nothing may be saved over it.
 * - `ready`: with `damaged`, a part or all of the saved data could not be used. A copy is kept.
 */
export type LoadResult =
  | { status: 'unread' }
  | { status: 'ready'; state: AppState; damaged: boolean };

const LISTS = ['masteredStepIds', 'completedCircuitIds', 'weightedPrs', 'sessions', 'challenges'] as const;

export function loadAppState(): LoadResult {
  if (typeof window === 'undefined') {
    return { status: 'ready', state: createInitialState(), damaged: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { status: 'ready', state: createInitialState(), damaged: false };
    const { state, damaged } = parseState(raw);
    if (damaged) keepCopy(raw);
    return { status: 'ready', state, damaged };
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

/** Keeps every part that is usable. A part that is missing gets its default and is not damage. */
function parseState(raw: string): { state: AppState; damaged: boolean } {
  const base = createInitialState();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { state: base, damaged: true };
  }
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
