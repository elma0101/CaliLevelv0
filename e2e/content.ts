/** The words that are not in the language files: coaching content, and what people wrote or what was saved. */
import { ENDURANCE_CIRCUITS, LEVEL_TITLES, SKILL_ROADMAPS, WEIGHTED_PROGRAMS, createInitialState, generateTodayWorkout } from '../src/data/calilevelData';
import type { AppState, FocusMode } from '../src/types';

const textsIn = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : typeof value === 'object' && value !== null ? Object.values(value).flatMap(textsIn) : [];

export function contentOf(saved: Partial<AppState>): string[] {
  const state = { ...createInitialState(), ...saved };
  const plans = (['balanced', 'skills', 'endurance', 'weighted'] as FocusMode[]).map((focus) => generateTodayWorkout(state, focus));
  return [...new Set(textsIn([ENDURANCE_CIRCUITS, LEVEL_TITLES, SKILL_ROADMAPS, WEIGHTED_PROGRAMS, plans, state]))].filter((text) => /\p{L}/u.test(text));
}
