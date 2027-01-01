export type PathKey = 'skills' | 'endurance' | 'weighted';
export type FocusMode = 'balanced' | PathKey;
export type TabKey = 'today' | 'paths' | 'progress' | 'crew';
export type ThemeMode = 'daylight' | 'night';

export type SkillId = 'muscle_up' | 'handstand' | 'front_lever';
export type LiftId = 'pullup' | 'dip';

export interface SkillStep {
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

export interface SkillRoadmap {
  id: SkillId;
  name: string;
  shortName: string;
  subtitle: string;
  imageUrl: string;
  equipment: string;
  steps: SkillStep[];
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
  targetLoadKg?: number;
  restSec: number;
  cue: string;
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
}
