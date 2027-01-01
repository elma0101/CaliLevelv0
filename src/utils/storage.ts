import { createInitialState } from '../data/calilevelData';
import { AppState } from '../types';

const STORAGE_KEY = 'calilevel_state_v1';

export function loadAppState(): AppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      profile: {
        ...base.profile,
        ...(parsed.profile ?? {}),
      },
      masteredStepIds: Array.isArray(parsed.masteredStepIds)
        ? parsed.masteredStepIds
        : base.masteredStepIds,
      completedCircuitIds: Array.isArray(parsed.completedCircuitIds)
        ? parsed.completedCircuitIds
        : base.completedCircuitIds,
      weightedPrs: Array.isArray(parsed.weightedPrs) ? parsed.weightedPrs : base.weightedPrs,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : base.sessions,
      challenges: Array.isArray(parsed.challenges) ? parsed.challenges : base.challenges,
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}
