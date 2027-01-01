/** What the app needs from the place where its data is: SQLite on the phone, `localStorage` in a browser. */
import type { AppState, WorkoutProgress } from '../types';
import { clearWorkout, deleteCopies, loadAppState, saveAppState, saveWorkout, type LoadResult } from '../utils/storage';

export interface SaveOptions {
  /** No workout is running: its row goes away together with this save. */
  endWorkout: boolean;
  /** "Delete everything": also the copies of damaged data, and the data from before the move. */
  deleteCopies: boolean;
}

/** Calls run one after the other. `false`: it was not saved, what was saved before stays, and the app must say so. */
export interface AppStorage {
  load(): Promise<LoadResult>;
  save(state: AppState, options: SaveOptions): Promise<boolean>;
  saveWorkout(progress: WorkoutProgress): Promise<boolean>;
  clearWorkout(): Promise<void>;
}

export const browserStorage: AppStorage = {
  load: async () => loadAppState(),
  save: async (state, options) => {
    if (!saveAppState(state)) return false;
    if (options.endWorkout) clearWorkout();
    if (options.deleteCopies) deleteCopies();
    return true;
  },
  saveWorkout: async (progress) => saveWorkout(progress),
  clearWorkout: async () => clearWorkout(),
};
