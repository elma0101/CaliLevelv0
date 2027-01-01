export type PathKey = 'skills' | 'endurance' | 'weighted';
export type FocusMode = 'balanced' | PathKey;
export type TabKey = 'today' | 'paths' | 'progress' | 'crew';
export type ThemeMode = 'daylight' | 'night';

export type SkillId = 'muscle_up' | 'handstand' | 'front_lever';
export type LiftId = 'pullup' | 'dip';

/** A step of one exercise. */
export interface SimpleStep {
  id: string;
  order: number;
  title: string;
  target: string;
  kind: 'reps' | 'hold';
  targetValue: number;
  sets: number;
  restSec: number;
  unlockCriteria: string;
  cue: string;
  equipment: string;
}

/** An exercise of a roadmap with coaching content (src/content). */
export interface StepExercise {
  name: string;
  /** "4 sets of 5–8 reps" */
  amount: string;
  how: string;
  cues: string[];
  mistakes: string[];
  easier: string;
  harder: string;
  safety: string[];
  equipment: string[];
  joints: string[];
  notOnConsecutiveDays: boolean;
  workout: WorkoutExercise;
}

/** A step of several exercises, complete when its standard is met. */
export interface ContentStep {
  id: string;
  order: number;
  title: string;
  target: string;
  note: string | null;
  /** "8 strict pull-ups and 10 parallel-bar dips" */
  standard: string;
  exercises: StepExercise[];
}

export type SkillStep = SimpleStep | ContentStep;

/** What belongs to every session of a roadmap, and its rules. */
export interface RoadmapGuide {
  warmUp: StepExercise[];
  jointWork: StepExercise[];
  stepRule: string;
  setRule: string;
  painRule: string;
}

export interface SkillRoadmap {
  id: SkillId;
  name: string;
  shortName: string;
  subtitle: string;
  imageUrl: string;
  steps: SkillStep[];
  guide?: RoadmapGuide;
}

export interface CircuitExercise {
  name: string;
  amount: number;
  unit: 'reps' | 'sec';
  cue: string;
}

export interface EnduranceCircuit {
  id: string;
  tier: number;
  tierLabel: string;
  name: string;
  format: string;
  rounds: number;
  timeCapMin: number;
  restBetweenRoundsSec: number;
  unlockRequirement: string;
  description: string;
  exercises: CircuitExercise[];
}

export interface WeightedPrEntry {
  id: string;
  date: string; // YYYY-MM-DD
  lift: LiftId;
  addedKg: number;
  reps: number;
  bodyweightKg: number;
  estimated1RmKg: number;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  path: PathKey;
  kind: 'reps' | 'hold' | 'weighted';
  sets: number;
  targetValue: number; // reps or seconds
  /** Instead of `targetValue` on the screen: "5–8" */
  targetText?: string;
  /** "4 sets of 5–8 reps" */
  amount?: string;
  targetLoadKg?: number;
  /** Of a weighted exercise. */
  lift?: LiftId;
  /** "Band-assisted pull-up." For who cannot do the full exercise yet. */
  easier?: string;
  restSec: number; // 0: no rest timer
  cue: string;
  safety?: string[];
  skillStepId?: string;
}

export interface WorkoutPlan {
  id: string;
  title: string;
  subtitle: string;
  focus: FocusMode;
  estimatedMin: number;
  xpReward: number;
  exercises: WorkoutExercise[];
}

export interface SetRecord {
  completed: boolean;
  value: number; // reps or seconds
  loadKg?: number;
}

/** A workout that is not finished. It is saved after every set. */
export interface WorkoutProgress {
  id: string;
  plan: WorkoutPlan;
  records: SetRecord[][];
  /** The next set. */
  exIndex: number;
  setIndex: number;
  elapsedSec: number;
  savedAt: number;
}

export interface CompletedSession {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  title: string;
  focus: FocusMode;
  durationSec: number;
  xpEarned: number;
  totalSetsCompleted: number;
  totalReps: number;
  highlights: string[];
  exercises: {
    name: string;
    path: PathKey;
    setsCompleted: number;
    bestValue: number;
    unit: 'reps' | 'sec' | 'kg';
    /** Of a weighted exercise: the lightest set, and if every rep of every set was done. */
    target?: { lift: LiftId; reps: number; loadKg: number; reached: boolean };
  }[];
}

export interface LocalChallenge {
  id: string;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  deadlineLabel: string;
  path: PathKey;
}

export interface AthleteProfile {
  name: string;
  bodyweightKg: number;
  maxPullUps: number;
  maxDips: number;
  handstandBaseline: 'none' | 'wall' | 'freestanding';
  /** Not there when the app did not ask yet. */
  experience?: 'new' | 'trained';
  training?: 'bodyweight' | 'weighted';
  level: number;
  xp: number;
  focus: FocusMode;
  calibrated: boolean;
}

export interface AppState {
  profile: AthleteProfile;
  theme: ThemeMode;
  soundEnabled: boolean;
  masteredStepIds: string[];
  completedCircuitIds: string[];
  weightedPrs: WeightedPrEntry[];
  sessions: CompletedSession[];
  challenges: LocalChallenge[];
  /** YYYY-MM-DD, on this device. */
  lastBackup?: string;
}
