/** The backup file: what is in it, how it is checked, and how it comes back. */
import { calculateCalibration, computeLevelFromXp, earnedXp } from '../data/calilevelData';
import type { AppState } from '../types';
import { removeSamples } from './samples';

/** Never change it: old files must stay readable. */
const BACKUP_APP = 'calilevel';
const BACKUP_FORMAT = 1;
/** More does not fit in the storage of the app. */
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export type BackupProblem = 'not_backup' | 'newer' | 'too_large' | 'damaged';
export type ParsedBackup = { ok: true; state: AppState } | { ok: false; problem: BackupProblem };

export const PROBLEMS: Record<BackupProblem, string> = {
  not_backup: 'This is not a backup file of this app. Nothing was changed.',
  newer: 'This file comes from a newer version of the app. Update the app, then import it again. Nothing was changed.',
  too_large: 'This file is larger than 5 MB, so it cannot be imported. Nothing was changed.',
  damaged: 'This file is damaged, so it cannot be imported. Nothing was changed.',
};

export function localDate(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function makeBackup(state: AppState, now: Date): { name: string; text: string } {
  const { lastBackup: _, ...rest } = state;
  const content = { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: now.toISOString(), state: rest };
  return { name: `calilevel-backup-${localDate(now)}.json`, text: JSON.stringify(content) };
}

type Check = (value: unknown) => boolean;
const text: Check = (value) => typeof value === 'string';
const number: Check = (value) => Number.isFinite(value);
const flag: Check = (value) => typeof value === 'boolean';
const day: Check = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const oneOf = (...values: string[]): Check => (value) => values.includes(value as string);
const optional = (check: Check): Check => (value) => value === undefined || check(value);
const list = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
const shape = (fields: Record<string, Check>): Check => (value) =>
  typeof value === 'object' && value !== null && Object.entries(fields).every(([key, check]) => check((value as Record<string, unknown>)[key]));

const target = shape({ lift: oneOf('pullup', 'dip'), reps: number, loadKg: number, reached: flag });
const path = oneOf('skills', 'endurance', 'weighted');
const focus = oneOf('balanced', 'skills', 'endurance', 'weighted');

const isState = shape({
  profile: shape({
    name: text,
    bodyweightKg: number,
    maxPullUps: number,
    maxDips: number,
    handstandBaseline: oneOf('none', 'wall', 'freestanding'),
    experience: optional(oneOf('new', 'trained')),
    training: optional(oneOf('bodyweight', 'weighted')),
    level: number,
    xp: number,
    focus,
    calibrated: flag,
  }),
  theme: oneOf('daylight', 'night'),
  soundEnabled: flag,
  masteredStepIds: list(text),
  completedCircuitIds: list(text),
  weightedPrs: list(
    shape({ id: text, date: day, lift: oneOf('pullup', 'dip'), addedKg: number, reps: number, bodyweightKg: number, estimated1RmKg: number }),
  ),
  sessions: list(
    shape({
      id: text,
      date: day,
      timestamp: number,
      title: text,
      focus,
      durationSec: number,
      xpEarned: number,
      totalSetsCompleted: number,
      totalReps: number,
      highlights: list(text),
      exercises: list(shape({ name: text, path, setsCompleted: number, bestValue: number, unit: oneOf('reps', 'sec', 'kg'), target: optional(target) })),
    }),
  ),
  challenges: list(shape({ id: text, title: text, targetValue: number, currentValue: number, unit: text, deadlineLabel: text, path })),
});

/** Checks the whole file. One damaged entry refuses all of it. Older files have the sample data: it is left out. */
export function parseBackup(fileText: string): ParsedBackup {
  const refuse = (problem: BackupProblem): ParsedBackup => ({ ok: false, problem });
  let file: Record<string, unknown> | null;
  try {
    // Some programs put an invisible mark at the start of a text file.
    file = JSON.parse(fileText.replace(/^\uFEFF/, '')) as Record<string, unknown> | null;
  } catch {
    return refuse('not_backup');
  }
  if (file?.app !== BACKUP_APP || !Number.isInteger(file.format) || (file.format as number) < 1) return refuse('not_backup');
  if ((file.format as number) > BACKUP_FORMAT) return refuse('newer');
  return isState(file.state) ? { ok: true, state: removeSamples(file.state as AppState) } : refuse('damaged');
}

const onlyHere = <T>(here: T[], backup: T[], id: (item: T) => string): T[] => {
  const known = backup.map(id);
  return here.filter((item) => !known.includes(id(item)));
};
const byId = (item: { id: string }) => item.id;
const itself = (id: string) => id;

/**
 * The backup, and everything that was done only on this phone. Nothing that was done is deleted.
 * The profile comes from the backup, with the XP of what is added to it.
 */
export function mergeBackup(here: AppState, backup: AppState): AppState {
  const added = {
    sessions: onlyHere(here.sessions, backup.sessions, byId),
    weightedPrs: onlyHere(here.weightedPrs, backup.weightedPrs, byId),
    masteredStepIds: onlyHere(here.masteredStepIds, backup.masteredStepIds, itself),
    completedCircuitIds: onlyHere(here.completedCircuitIds, backup.completedCircuitIds, itself),
  };
  // Steps that came with the level of this phone gave no XP.
  const { maxPullUps, maxDips, handstandBaseline } = here.profile;
  const { starterMastered } = calculateCalibration(maxPullUps, maxDips, handstandBaseline);
  const xp = backup.profile.xp + earnedXp({ ...added, masteredStepIds: added.masteredStepIds.filter((id) => !starterMastered.includes(id)) });
  return {
    ...backup,
    profile: { ...backup.profile, xp, level: computeLevelFromXp(xp).level },
    masteredStepIds: [...backup.masteredStepIds, ...added.masteredStepIds],
    completedCircuitIds: [...backup.completedCircuitIds, ...added.completedCircuitIds],
    weightedPrs: [...backup.weightedPrs, ...added.weightedPrs],
    sessions: [...backup.sessions, ...added.sessions].sort((a, b) => b.timestamp - a.timestamp),
    challenges: [...onlyHere(here.challenges, backup.challenges, byId), ...backup.challenges],
    lastBackup: here.lastBackup,
  };
}
