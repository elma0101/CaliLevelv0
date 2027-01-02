/**
 * The muscle-up roadmap, from muscleUp.json.
 *
 * The owner approved that file on 2027-01-01. Its texts, sets and standards are coaching content:
 * never write, reword or complete one without the owner. muscleUp.test.ts notices every change.
 */
import type { ContentStep, Joint, SkillRoadmap, StepExercise } from '../types';
import content from './muscleUp.json' with { type: 'json' };

interface Amount {
  exerciseId: string;
  sets: number;
  /** From, to: both included. Null for a hold. */
  reps: number[] | null;
  holdSeconds: number[] | null;
  /** How long each lowering takes, when it matters. */
  loweringSeconds?: number;
}

interface Standard {
  exerciseId: string;
  reps: number | null;
  holdSeconds: number | null;
  loweringSeconds?: number;
}

interface Exercise {
  id: string;
  perSide: boolean;
  equipment: (keyof typeof EQUIPMENT)[];
  joints: Partial<Record<Joint, keyof typeof LOADS>>;
  notOnConsecutiveDays: boolean;
}

interface ExerciseTexts {
  name: string;
  /** The name after a number. An exercise needs it when a standard counts its reps. */
  counted?: { one: string; other: string };
  how: string;
  cues: string[];
  mistakes: string[];
  easier: string;
  harder: string;
  safety: string[];
}

const EQUIPMENT = {
  'high-bar': 'High bar',
  'low-bar': 'Low bar',
  'parallel-bars': 'Parallel bars',
  box: 'Box',
  band: 'Band',
  floor: 'Floor',
};
const JOINTS: Record<Joint, string> = { elbow: 'Elbow', shoulder: 'Shoulder', wrist: 'Wrist' };
const LOADS = { high: 'high load', light: 'light load' };

const exercises = content.exercises as unknown as Exercise[];
const exerciseTexts = content.texts.exercises as Record<string, ExerciseTexts>;
const roadmap = content.roadmap as { warmUp: Amount[]; jointWork: Amount[]; steps: { id: string; exercises: Amount[]; standard: Standard[] }[] };
const texts = content.texts.roadmap;
const stepTexts = texts.steps as Record<string, { name: string; note: string | null }>;

const range = ([from, to]: number[]) => (from === to ? `${from}` : `${from}–${to}`);
const lowered = (seconds?: number) => (seconds === undefined ? '' : `, each lowered for ${seconds} seconds`);

function exerciseOf(id: string): Exercise {
  const found = exercises.find((exercise) => exercise.id === id);
  if (!found) throw new Error(`There is no exercise "${id}"`);
  return found;
}

/** "4 sets of 5–8 reps", "3 sets of 20–30 seconds", "2 sets of 12–15 reps, each arm" */
function amountText({ exerciseId, sets, reps, holdSeconds, loweringSeconds }: Amount): string {
  const each = holdSeconds ? `${range(holdSeconds)} seconds` : `${range(reps!)} ${reps![1] === 1 ? 'rep' : 'reps'}`;
  return `${sets} ${sets === 1 ? 'set' : 'sets'} of ${each}${lowered(loweringSeconds)}${exerciseOf(exerciseId).perSide ? ', each arm' : ''}`;
}

/** "8 strict pull-ups and 10 parallel-bar dips" */
function standardText(standard: Standard[]): string {
  return standard
    .map(({ exerciseId, reps, loweringSeconds }) => {
      const counted = exerciseTexts[exerciseId].counted;
      if (reps === null || !counted) throw new Error(`The standard of "${exerciseId}" cannot be written`);
      return `${reps} ${reps === 1 ? counted.one : counted.other}${lowered(loweringSeconds)}`;
    })
    .join(' and ');
}

/** `restSec` 0: the content gives no rest, so there is no timer. */
function stepExercise(amount: Amount, restSec: number, skillStepId?: string): StepExercise {
  const { equipment, joints, notOnConsecutiveDays } = exerciseOf(amount.exerciseId);
  const { name, how, cues, mistakes, easier, harder, safety } = exerciseTexts[amount.exerciseId];
  const target = amount.holdSeconds ?? amount.reps!;
  const text = amountText(amount);
  return {
    name,
    amount: text,
    how,
    cues,
    mistakes,
    easier,
    harder,
    safety,
    equipment: equipment.map((id) => EQUIPMENT[id]),
    joints: Object.entries(joints).map(([joint, load]) => `${JOINTS[joint as Joint]}: ${LOADS[load]}`),
    notOnConsecutiveDays,
    workout: {
      id: `${WORKOUT_ID}${amount.exerciseId}`,
      exerciseId: amount.exerciseId,
      name,
      path: 'skills',
      kind: amount.holdSeconds ? 'hold' : 'reps',
      sets: amount.sets,
      // The lowest that counts, so that one tap never saves more than was done.
      targetValue: target[0],
      targetText: range(target),
      amount: text,
      restSec,
      cue: cues.join(' '),
      safety,
      skillStepId,
    },
  };
}

/** Before the id of an exercise, in a workout. */
export const WORKOUT_ID = 'muscle-up/';

/** The joints that it loads, high or light. Null: there is no approved list. Never write one without the owner. */
export function jointsOf(exerciseId: string): Joint[] | null {
  const found = exercises.find(({ id }) => id === exerciseId);
  return found ? (Object.keys(found.joints) as Joint[]) : null;
}

export function easierVersion(exerciseId: string): string {
  return exerciseTexts[exerciseId].easier;
}

/** Null: there is no approved easier version. */
export const easierVersionOf = (exerciseId: string): string | null => exerciseTexts[exerciseId]?.easier ?? null;

/** The timer ends at the shortest rest. "+15s" makes it longer. */
const hardSetRest = content.roadmap.restBetweenHardSetsSeconds[0];

const steps = roadmap.steps.map((step, index): ContentStep => {
  const id = `muscle-up/${step.id}`;
  const count = step.exercises.length;
  return {
    id,
    order: index + 1,
    title: stepTexts[step.id].name,
    target: `${count} ${count === 1 ? 'exercise' : 'exercises'}`,
    note: stepTexts[step.id].note,
    standard: standardText(step.standard),
    exercises: step.exercises.map((amount) => stepExercise(amount, hardSetRest, id)),
  };
});

export const MUSCLE_UP: Omit<SkillRoadmap, 'imageUrl'> = {
  id: 'muscle_up',
  name: texts.name,
  shortName: texts.name,
  subtitle: texts.summary,
  steps,
  guide: {
    warmUp: roadmap.warmUp.map((amount) => stepExercise(amount, 0)),
    jointWork: roadmap.jointWork.map((amount) => stepExercise(amount, 0)),
    stepRule: texts.stepRule,
    setRule: texts.setRule,
    painRule: texts.painRule,
  },
};
