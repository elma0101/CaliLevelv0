export type PathKey = 'skills' | 'endurance' | 'weighted';
export type FocusMode = 'balanced' | PathKey;
export type TabKey = 'today' | 'paths' | 'progress';
export type ThemeMode = 'daylight' | 'night';

export type SkillId = 'muscle_up' | 'handstand' | 'front_lever';
export type LiftId = 'pullup' | 'dip';
export type Joint = 'elbow' | 'shoulder' | 'wrist';
/** None, a little, clearly, strongly. */
export type PainLevel = 0 | 1 | 2 | 3;
export type PainAnswers = Record<Joint, PainLevel>;

/** What hurt. It is saved with the workout and in a backup, and goes nowhere else. */
export interface PainCheck extends PainAnswers {
  /** The ids of the exercises that ended because they hurt. */
  ended?: string[];
  /** It hurt somewhere else than in these joints, and the workout ended. */
  elsewhere?: true;
}

/** "It hurts" during a workout counts for the rest of the day, also when nothing of that workout was saved. */
export interface HurtToday {
  /** YYYY-MM-DD, on this phone. On another day, it does not count. */
  date: string;
  /** They count as 2. */
  joints: Joint[];
  /** The ids of the exercises that ended. */
  ended: string[];
  /** Somewhere else: no more training on this day. */
  elsewhere?: true;
}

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
  /** Of its place in the workout. */
  id: string;
  /** The same in every workout, also for the easier version. It never changes: src/data/exercises.ts. */
  exerciseId: string;
  name: string;
  path: PathKey;
  kind: 'reps' | 'hold' | 'weighted';
  sets: number;
  /** Something hurts, and `sets` is one fewer than this. */
  normalSets?: number;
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
  /** Done or tried. */
  completed: boolean;
  value: number; // reps or seconds. 0: tried, and it did not work
  loadKg?: number;
  /** Chosen during the workout: the easier version, or the full exercise. Not there: as the plan says. */
  easier?: boolean;
  /** Not there when the set was done before January 2027. */
  doneAt?: number;
  /** Of a hold: the seconds were measured or written by hand. Older versions always saved the target. */
  confirmed?: true;
}

/** The rest after a set. It ends at a time of the clock, also while the phone sleeps or the app is closed. */
export interface Rest {
  endsAt: number;
  /** The whole rest, for the ring. */
  totalSec: number;
}

/** A set as it was done, in the history for ever. A part that is not known is not there: never guess one. */
export interface DoneSet {
  exerciseId: string;
  /** As it was shown. */
  name: string;
  /** It was the easier version: never count it as the full exercise. */
  easier?: true;
  /** One of the two. 0: tried, and it did not work. It never counts for a standard, a record or a higher load. */
  reps?: number;
  seconds?: number;
  /** The seconds are the target: an older version did not ask how long it was held. */
  assumed?: true;
  addedKg?: number;
  bodyweightKg?: number;
  /** The lowest number that counts, and for how many sets, also when something hurt and it was one fewer. `text`: "4 sets of 5–8 reps" */
  planned: { sets: number; reps?: number; seconds?: number; addedKg?: number; text?: string };
  doneAt?: number;
}

/** A workout that is not finished. It is saved after every set. */
export interface WorkoutProgress {
  id: string;
  /** The day on this phone when it started: YYYY-MM-DD. */
  date: string;
  plan: WorkoutPlan;
  records: SetRecord[][];
  /** The next set. */
  exIndex: number;
  setIndex: number;
  elapsedSec: number;
  savedAt: number;
  /** Not there when no rest was running. */
  rest?: Rest;
  /** Not there when an older version started it. */
  pain?: PainCheck;
}

export interface CompletedSession {
  id: string;
  /** YYYY-MM-DD, when it started, on this phone. Without `sets`: the day in world time, when it ended. */
  date: string;
  /** When it ended. */
  timestamp: number;
  title: string;
  focus: FocusMode;
  durationSec: number;
  xpEarned: number;
  /** Also the sets that were tried. */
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
  /** In the order they were done. Workouts from before January 2027 do not have them. */
  sets?: DoneSet[];
  /** Workouts from before January 2027 do not have it. */
  pain?: PainCheck;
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
  /** On this device, the app asked if it may send notifications. It asks once. */
  askedForNotifications?: true;
  /** By the id of the exercise: the easier version (true) or the full exercise, as it was chosen in a workout. */
  easierChoices?: Record<string, boolean>;
  hurtToday?: HurtToday;
}
