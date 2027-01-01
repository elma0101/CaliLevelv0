import {
  AppState,
  AthleteProfile,
  EnduranceCircuit,
  FocusMode,
  LiftId,
  SkillRoadmap,
  WorkoutExercise,
  WorkoutPlan,
} from '../types';

export const IMAGES = {
  heroPark: '/src/assets/images/hero_park_bars_1798764151538.jpg',
  muscleUp: '/src/assets/images/skill_muscle_up_1798764151749.jpg',
  handstand: '/src/assets/images/skill_handstand_1798764151898.jpg',
  weightedDips: '/src/assets/images/weighted_dips_1798764152495.jpg',
  endurancePark: '/src/assets/images/endurance_circuit_1798764152695.jpg',
} as const;

export const LEVEL_TITLES: Record<number, string> = {
  1: 'First Grip',
  2: 'Bar Regular',
  3: 'Clean Reps',
  4: 'Park Builder',
  5: 'Strong Frame',
  6: 'High Puller',
  7: 'Street Athlete',
  8: 'Iron Engine',
  9: 'Transition Master',
  10: 'Open Finalist',
  11: 'Comp Ready',
  12: 'Bar Standard',
};

export function getLevelTitle(level: number): string {
  const clamped = Math.max(1, Math.min(12, Math.floor(level)));
  return LEVEL_TITLES[clamped] || 'Street Athlete';
}

export function getXpForNextLevel(level: number): number {
  return 250 + Math.max(0, level - 1) * 120;
}

export function computeLevelFromXp(totalXp: number): {
  level: number;
  xpInLevel: number;
  xpNeeded: number;
  progressPct: number;
} {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  while (level < 12) {
    const needed = getXpForNextLevel(level);
    if (remaining >= needed) {
      remaining -= needed;
      level += 1;
    } else {
      return {
        level,
        xpInLevel: remaining,
        xpNeeded: needed,
        progressPct: Math.round((remaining / needed) * 100),
      };
    }
  }
  const cap = getXpForNextLevel(12);
  return { level: 12, xpInLevel: cap, xpNeeded: cap, progressPct: 100 };
}

export function computeEstimated1Rm(addedKg: number, reps: number, bodyweightKg: number): number {
  const total = Math.max(0, bodyweightKg + addedKg);
  if (reps <= 1) return Math.round(total * 10) / 10;
  // Epley approximation over total system mass
  const estTotal = total * (1 + reps / 30);
  return Math.round(estTotal * 10) / 10;
}

export function getAdded1Rm(addedKg: number, reps: number, bodyweightKg: number): number {
  const estAdded = computeEstimated1Rm(addedKg, reps, bodyweightKg) - bodyweightKg;
  return Math.max(0, Math.round(estAdded * 2) / 2);
}

export function calculateCalibration(
  maxPullUps: number,
  maxDips: number,
  handstandBaseline: AthleteProfile['handstandBaseline'],
): { level: number; xp: number; starterMastered: string[] } {
  const score =
    Math.min(18, maxPullUps) * 1.4 +
    Math.min(25, maxDips) * 0.8 +
    (handstandBaseline === 'freestanding' ? 12 : handstandBaseline === 'wall' ? 5 : 0);

  const starterMastered: string[] = [];
  if (maxPullUps >= 3) starterMastered.push('mu-1');
  if (maxPullUps >= 8) starterMastered.push('mu-2');
  if (maxPullUps >= 12) starterMastered.push('mu-3');
  if (maxDips >= 12) starterMastered.push('mu-4');

  if (handstandBaseline === 'wall') {
    starterMastered.push('hs-1', 'hs-2');
  } else if (handstandBaseline === 'freestanding') {
    starterMastered.push('hs-1', 'hs-2', 'hs-3', 'hs-4', 'hs-5');
  }

  if (maxPullUps >= 5) starterMastered.push('fl-1');
  if (maxPullUps >= 10) starterMastered.push('fl-2');

  let level = 1;
  if (score >= 46) level = 8;
  else if (score >= 38) level = 7;
  else if (score >= 30) level = 6;
  else if (score >= 22) level = 5;
  else if (score >= 16) level = 4;
  else if (score >= 10) level = 3;
  else if (score >= 5) level = 2;

  let xp = 120;
  for (let i = 1; i < level; i += 1) {
    xp += getXpForNextLevel(i);
  }
  return { level, xp, starterMastered };
}

export const SKILL_ROADMAPS: SkillRoadmap[] = [
  {
    id: 'muscle_up',
    name: 'Bar Muscle-Up',
    shortName: 'Muscle-Up',
    subtitle: 'Explosive pull, clean turnover, strong lockout above steel.',
    imageUrl: IMAGES.muscleUp,
    equipment: 'High pull-up bar',
    steps: [
      {
        id: 'mu-1',
        order: 1,
        title: 'Active Dead Hang & Scap Pulls',
        target: '4 × 10 reps',
        kind: 'reps',
        targetValue: 10,
        sets: 4,
        restSec: 75,
        unlockCriteria: '12 controlled scap pulls with 1s pause at top',
        cue: 'Keep elbows locked straight; pull shoulders away from ears.',
        equipment: 'Pull-up bar',
      },
      {
        id: 'mu-2',
        order: 2,
        title: 'Chest-to-Bar Pull-Ups',
        target: '4 × 6 reps',
        kind: 'reps',
        targetValue: 6,
        sets: 4,
        restSec: 120,
        unlockCriteria: '8 strict reps touching lower sternum to the bar',
        cue: 'Lean slightly back and drive elbows straight down toward hips.',
        equipment: 'Pull-up bar',
      },
      {
        id: 'mu-3',
        order: 3,
        title: 'Explosive High Pull-Ups',
        target: '5 × 4 reps',
        kind: 'reps',
        targetValue: 4,
        sets: 5,
        restSec: 150,
        unlockCriteria: '5 crisp reps clearing bar to upper abs',
        cue: 'Reset completely between reps. Pull fast around the bar, not straight up.',
        equipment: 'High pull-up bar',
      },
      {
        id: 'mu-4',
        order: 4,
        title: 'Straight-Bar Dips',
        target: '4 × 8 reps',
        kind: 'reps',
        targetValue: 8,
        sets: 4,
        restSec: 90,
        unlockCriteria: '12 full-depth reps locking out cleanly above the bar',
        cue: 'Shift chest over wrists on the descent and squeeze glutes.',
        equipment: 'Low or waist bar',
      },
      {
        id: 'mu-5',
        order: 5,
        title: 'Band-Assisted Turnover',
        target: '4 × 4 reps',
        kind: 'reps',
        targetValue: 4,
        sets: 4,
        restSec: 150,
        unlockCriteria: '5 smooth transitions with light band and no chicken wing',
        cue: 'Throw wrists aggressively over the bar as your hips pass chest height.',
        equipment: 'Pull-up bar + light band',
      },
      {
        id: 'mu-6',
        order: 6,
        title: 'Strict Bar Muscle-Up',
        target: '4 × 2 reps',
        kind: 'reps',
        targetValue: 2,
        sets: 4,
        restSec: 180,
        unlockCriteria: '3 consecutive clean muscle-ups with minimal kip',
        cue: 'Eyes slightly forward, pull in a C-curve, lock out tall.',
        equipment: 'High pull-up bar',
      },
    ],
  },
  {
    id: 'handstand',
    name: 'Freestanding Handstand',
    shortName: 'Handstand',
    subtitle: 'Stack shoulders, control finger pressure, hold stillness outdoors.',
    imageUrl: IMAGES.handstand,
    equipment: 'Flat concrete or parallettes',
    steps: [
      {
        id: 'hs-1',
        order: 1,
        title: 'Elevated Pike Hold',
        target: '4 × 30 sec',
        kind: 'hold',
        targetValue: 30,
        sets: 4,
        restSec: 75,
        unlockCriteria: '45s stacked hold with straight elbows and open shoulders',
        cue: 'Push concrete away hard; gaze straight between your thumbs.',
        equipment: 'Bench or low bar',
      },
      {
        id: 'hs-2',
        order: 2,
        title: 'Wall Walk-Ups',
        target: '4 × 25 sec',
        kind: 'hold',
        targetValue: 25,
        sets: 4,
        restSec: 90,
        unlockCriteria: '3 controlled walk-ups to chest-near-wall position',
        cue: 'Take small hand steps and keep ribs tucked tight.',
        equipment: 'Concrete wall',
      },
      {
        id: 'hs-3',
        order: 3,
        title: 'Chest-to-Wall Line Hold',
        target: '4 × 35 sec',
        kind: 'hold',
        targetValue: 35,
        sets: 4,
        restSec: 105,
        unlockCriteria: '60s hollow body hold with only toes kissing the wall',
        cue: 'Squeeze glutes and point toes up to kill lower-back arch.',
        equipment: 'Wall or pillar',
      },
      {
        id: 'hs-4',
        order: 4,
        title: 'Toe & Heel Pulls',
        target: '4 × 8 reps',
        kind: 'reps',
        targetValue: 8,
        sets: 4,
        restSec: 90,
        unlockCriteria: 'Float 5 seconds off the wall using only fingertip press',
        cue: 'Press pads of fingers into ground to bring hips over wrists.',
        equipment: 'Wall',
      },
      {
        id: 'hs-5',
        order: 5,
        title: 'Freestanding Kick-Up Entries',
        target: '5 × 12 sec',
        kind: 'hold',
        targetValue: 12,
        sets: 5,
        restSec: 90,
        unlockCriteria: 'Hit a 10s balance hold on 3 out of 5 kicks',
        cue: 'Kick softer than you think; catch balance before closing legs.',
        equipment: 'Open flat deck',
      },
      {
        id: 'hs-6',
        order: 6,
        title: '30s Freestanding Handstand',
        target: '4 × 30 sec',
        kind: 'hold',
        targetValue: 30,
        sets: 4,
        restSec: 120,
        unlockCriteria: 'One calm 30-second clean line hold outdoors',
        cue: 'Breathe through nose and make micro adjustments in the wrists.',
        equipment: 'Flat ground or parallettes',
      },
    ],
  },
  {
    id: 'front_lever',
    name: 'Front Lever',
    shortName: 'Front Lever',
    subtitle: 'Horizontal pulling tension from lats to toes on open steel.',
    imageUrl: IMAGES.heroPark,
    equipment: 'Pull-up bar',
    steps: [
      {
        id: 'fl-1',
        order: 1,
        title: 'Active Hollow Hang',
        target: '4 × 25 sec',
        kind: 'hold',
        targetValue: 25,
        sets: 4,
        restSec: 75,
        unlockCriteria: '40s hang with depressed scapulae and locked hollow core',
        cue: 'Drive chest subtly forward while gripping bar slightly wider than shoulders.',
        equipment: 'Pull-up bar',
      },
      {
        id: 'fl-2',
        order: 2,
        title: 'Tuck Front Lever Hold',
        target: '5 × 12 sec',
        kind: 'hold',
        targetValue: 12,
        sets: 5,
        restSec: 120,
        unlockCriteria: '18s crisp hold with hips level with shoulders',
        cue: 'Straight arms always. Try to bend the bar downward toward your knees.',
        equipment: 'Pull-up bar',
      },
      {
        id: 'fl-3',
        order: 3,
        title: 'Advanced Tuck Front Lever',
        target: '5 × 10 sec',
        kind: 'hold',
        targetValue: 10,
        sets: 5,
        restSec: 135,
        unlockCriteria: '15s hold with flat back and 90° hip angle',
        cue: 'Push shins horizontal and flatten your lower back parallel to ground.',
        equipment: 'Pull-up bar',
      },
      {
        id: 'fl-4',
        order: 4,
        title: 'One-Leg Front Lever',
        target: '4 × 8 sec',
        kind: 'hold',
        targetValue: 8,
        sets: 4,
        restSec: 150,
        unlockCriteria: '10s hold per side without hip drop',
        cue: 'Point extended toe hard to keep glutes switched on.',
        equipment: 'Pull-up bar',
      },
      {
        id: 'fl-5',
        order: 5,
        title: 'Straddle Front Lever',
        target: '4 × 8 sec',
        kind: 'hold',
        targetValue: 8,
        sets: 4,
        restSec: 165,
        unlockCriteria: '10s level line with wide locked knees',
        cue: 'Pull bar down into your pockets and squeeze shoulder blades slightly back.',
        equipment: 'Pull-up bar',
      },
      {
        id: 'fl-6',
        order: 6,
        title: 'Full Front Lever',
        target: '4 × 6 sec',
        kind: 'hold',
        targetValue: 6,
        sets: 4,
        restSec: 180,
        unlockCriteria: '5s strict competition-line hold, ankles touching',
        cue: 'One rigid steel plank from knuckles to pointed toes.',
        equipment: 'Pull-up bar',
      },
    ],
  },
];

export const ENDURANCE_CIRCUITS: EnduranceCircuit[] = [
  {
    id: 'end-1',
    tier: 1,
    tierLabel: 'Tier 1 · Foundation',
    name: 'Concrete Primer',
    format: '4 Rounds for Quality',
    rounds: 4,
    timeCapMin: 16,
    restBetweenRoundsSec: 90,
    unlockRequirement: 'Starter circuit',
    description: 'Clean foundational volume built for crisp reps under light fatigue.',
    exercises: [
      { name: 'Strict Pull-Ups', amount: 5, unit: 'reps', cue: 'Full dead hang at bottom.' },
      { name: 'Parallel Bar Dips', amount: 8, unit: 'reps', cue: 'Elbows past 90° every rep.' },
      { name: 'Push-Ups', amount: 12, unit: 'reps', cue: 'Chest kisses concrete.' },
      { name: 'Air Squats', amount: 16, unit: 'reps', cue: 'Fast stand-up, upright chest.' },
    ],
  },
  {
    id: 'end-2',
    tier: 2,
    tierLabel: 'Tier 2 · Street Builder',
    name: 'Park Standard 50',
    format: '5 Rounds for Time',
    rounds: 5,
    timeCapMin: 18,
    restBetweenRoundsSec: 60,
    unlockRequirement: 'Finish Concrete Primer',
    description: 'Stepping up pull-to-push density with shorter recovery windows.',
    exercises: [
      { name: 'Pull-Ups', amount: 8, unit: 'reps', cue: 'Rhythmic breathing, no kip.' },
      { name: 'Dips', amount: 12, unit: 'reps', cue: 'Lock out at top cleanly.' },
      { name: 'Decline Push-Ups', amount: 15, unit: 'reps', cue: 'Keep core tight, no sag.' },
      { name: 'Hanging Knee Raises', amount: 12, unit: 'reps', cue: 'Control the lowering.' },
    ],
  },
  {
    id: 'end-3',
    tier: 3,
    tierLabel: 'Tier 3 · Iron Engine',
    name: 'High-Bar Grinder',
    format: '5 Rounds · Strict Cap',
    rounds: 5,
    timeCapMin: 20,
    restBetweenRoundsSec: 60,
    unlockRequirement: 'Beat 16:00 on Park Standard 50',
    description: 'High-output street endurance training built around lactic threshold.',
    exercises: [
      { name: 'Chest-to-Bar Pull-Ups', amount: 10, unit: 'reps', cue: 'Stay tall and explosive.' },
      { name: 'Straight-Bar Dips', amount: 14, unit: 'reps', cue: 'Fast turnover, controlled depth.' },
      { name: 'Diamond Push-Ups', amount: 18, unit: 'reps', cue: 'Hands under lower chest.' },
      { name: 'Explosive Jump Squats', amount: 16, unit: 'reps', cue: 'Soft landing, quick rebound.' },
    ],
  },
  {
    id: 'end-4',
    tier: 4,
    tierLabel: 'Tier 4 · Park Finalist',
    name: 'Deck Eliminator',
    format: '6 Rounds for Time',
    rounds: 6,
    timeCapMin: 22,
    restBetweenRoundsSec: 45,
    unlockRequirement: 'Complete High-Bar Grinder under cap',
    description: 'Minimal rest between stations. Pushes grip stamina and upper-body grit.',
    exercises: [
      { name: 'Muscle-Up or High Pull', amount: 3, unit: 'reps', cue: 'Clean transitions, chalk ready.' },
      { name: 'Pull-Ups', amount: 12, unit: 'reps', cue: 'Break at 6/6 before hitting failure.' },
      { name: 'Dips', amount: 20, unit: 'reps', cue: 'Keep pace steady every round.' },
      { name: 'Push-Ups', amount: 25, unit: 'reps', cue: 'Don’t rush lockouts.' },
    ],
  },
  {
    id: 'end-5',
    tier: 5,
    tierLabel: 'Tier 5 · Competition Ready',
    name: 'Streetlifting Finale',
    format: 'Official Heat Simulation',
    rounds: 4,
    timeCapMin: 18,
    restBetweenRoundsSec: 60,
    unlockRequirement: 'Unlocks at Level 7+',
    description: 'Full competition-standard set density mimicking outdoor battle heats.',
    exercises: [
      { name: 'Bar Muscle-Ups', amount: 5, unit: 'reps', cue: 'Strict lockout judge standard.' },
      { name: 'Strict Pull-Ups', amount: 15, unit: 'reps', cue: 'Chin cleanly clears steel.' },
      { name: 'Parallel Bar Dips', amount: 25, unit: 'reps', cue: 'Full shoulder-to-elbow line.' },
      { name: 'Plyo Push-Ups', amount: 20, unit: 'reps', cue: 'Snap hands cleanly off deck.' },
    ],
  },
];

export const WEIGHTED_PROGRAMS: Record<
  LiftId,
  {
    name: string;
    shortName: string;
    subtitle: string;
    imageUrl: string;
    benchmarkRatios: { label: string; ratio: number }[];
  }
> = {
  pullup: {
    name: 'Weighted Pull-Up',
    shortName: 'Pull-Up',
    subtitle: 'Heavy strict dead-hang pulls for back thickness and muscle-up height.',
    imageUrl: IMAGES.muscleUp,
    benchmarkRatios: [
      { label: 'Solid', ratio: 0.25 },
      { label: 'Strong', ratio: 0.5 },
      { label: 'Elite', ratio: 0.75 },
      { label: 'Comp', ratio: 1.0 },
    ],
  },
  dip: {
    name: 'Weighted Dip',
    shortName: 'Dip',
    subtitle: 'Belt-loaded parallel bar dips building raw lockout and pressing power.',
    imageUrl: IMAGES.weightedDips,
    benchmarkRatios: [
      { label: 'Solid', ratio: 0.35 },
      { label: 'Strong', ratio: 0.65 },
      { label: 'Elite', ratio: 0.95 },
      { label: 'Comp', ratio: 1.25 },
    ],
  },
};

export function getNextStepForSkill(roadmap: SkillRoadmap, masteredStepIds: string[]) {
  return roadmap.steps.find((step) => !masteredStepIds.includes(step.id)) ?? roadmap.steps[roadmap.steps.length - 1];
}

export function getBestPr(prs: AppState['weightedPrs'], lift: LiftId, bodyweightKg: number) {
  const entries = prs.filter((entry) => entry.lift === lift);
  if (entries.length === 0) {
    return { addedKg: 0, reps: 0, est1RmTotal: bodyweightKg, est1RmAdded: 0 };
  }
  const best = entries.reduce((acc, cur) => (cur.estimated1RmKg > acc.estimated1RmKg ? cur : acc), entries[0]);
  return {
    addedKg: best.addedKg,
    reps: best.reps,
    est1RmTotal: best.estimated1RmKg,
    est1RmAdded: Math.max(0, Math.round((best.estimated1RmKg - bodyweightKg) * 2) / 2),
  };
}

export function generateTodayWorkout(state: AppState, focus: FocusMode): WorkoutPlan {
  const { profile, masteredStepIds, completedCircuitIds, weightedPrs } = state;
  const muStep = getNextStepForSkill(SKILL_ROADMAPS[0], masteredStepIds);
  const hsStep = getNextStepForSkill(SKILL_ROADMAPS[1], masteredStepIds);
  const flStep = getNextStepForSkill(SKILL_ROADMAPS[2], masteredStepIds);

  const nextCircuit =
    ENDURANCE_CIRCUITS.find((c) => !completedCircuitIds.includes(c.id)) ??
    ENDURANCE_CIRCUITS[Math.min(ENDURANCE_CIRCUITS.length - 1, Math.floor(profile.level / 2))];

  const bestPull = getBestPr(weightedPrs, 'pullup', profile.bodyweightKg);
  const bestDip = getBestPr(weightedPrs, 'dip', profile.bodyweightKg);
  const workingPullLoad = Math.max(5, Math.round(((bestPull.est1RmAdded || 15) * 0.78) / 2.5) * 2.5);
  const workingDipLoad = Math.max(10, Math.round(((bestDip.est1RmAdded || 25) * 0.78) / 2.5) * 2.5);

  if (focus === 'skills') {
    const exercises: WorkoutExercise[] = [
      {
        id: 't-hs',
        name: hsStep.title,
        path: 'skills',
        kind: hsStep.kind,
        sets: hsStep.sets,
        targetValue: hsStep.targetValue,
        restSec: hsStep.restSec,
        cue: hsStep.cue,
        skillStepId: hsStep.id,
      },
      {
        id: 't-mu',
        name: muStep.title,
        path: 'skills',
        kind: muStep.kind,
        sets: muStep.sets,
        targetValue: muStep.targetValue,
        restSec: muStep.restSec,
        cue: muStep.cue,
        skillStepId: muStep.id,
      },
      {
        id: 't-fl',
        name: flStep.title,
        path: 'skills',
        kind: flStep.kind,
        sets: flStep.sets,
        targetValue: flStep.targetValue,
        restSec: flStep.restSec,
        cue: flStep.cue,
        skillStepId: flStep.id,
      },
    ];
    return {
      id: `plan-skills-${profile.level}`,
      title: 'Skill Mastery Block',
      subtitle: 'Fresh CNS work targeting your next three unlocks.',
      focus,
      estimatedMin: 38,
      xpReward: 115,
      exercises,
    };
  }

  if (focus === 'endurance') {
    return buildCircuitWorkout(nextCircuit);
  }

  if (focus === 'weighted') {
    const exercises: WorkoutExercise[] = [
      {
        id: 't-wp',
        name: 'Weighted Pull-Up',
        path: 'weighted',
        kind: 'weighted',
        sets: 5,
        targetValue: 5,
        targetLoadKg: workingPullLoad,
        restSec: 180,
        cue: 'Dead hang pause, explode smoothly until chin clears steel.',
      },
      {
        id: 't-wd',
        name: 'Weighted Parallel Dip',
        path: 'weighted',
        kind: 'weighted',
        sets: 5,
        targetValue: 5,
        targetLoadKg: workingDipLoad,
        restSec: 180,
        cue: 'Control descent to 90°+, drive hard to locked elbows.',
      },
      {
        id: 't-acc-fl',
        name: flStep.title,
        path: 'skills',
        kind: flStep.kind,
        sets: 3,
        targetValue: flStep.targetValue,
        restSec: 90,
        cue: flStep.cue,
        skillStepId: flStep.id,
      },
    ];
    return {
      id: `plan-weighted-${profile.level}`,
      title: 'Heavy Iron & Steel',
      subtitle: `5×5 working sets calibrated from your +${Math.round(bestPull.est1RmAdded || 15)}kg / +${Math.round(bestDip.est1RmAdded || 25)}kg maxes.`,
      focus,
      estimatedMin: 42,
      xpReward: 120,
      exercises,
    };
  }

  // Balanced default session combining all three pillars
  const exercises: WorkoutExercise[] = [
    {
      id: 't-bal-mu',
      name: muStep.title,
      path: 'skills',
      kind: muStep.kind,
      sets: 3,
      targetValue: muStep.targetValue,
      restSec: muStep.restSec,
      cue: muStep.cue,
      skillStepId: muStep.id,
    },
    {
      id: 't-bal-wp',
      name: 'Weighted Pull-Up',
      path: 'weighted',
      kind: 'weighted',
      sets: 4,
      targetValue: 5,
      targetLoadKg: workingPullLoad,
      restSec: 150,
      cue: 'Strict full range. Keep ribs down and legs stacked.',
    },
    {
      id: 't-bal-wd',
      name: 'Weighted Parallel Dip',
      path: 'weighted',
      kind: 'weighted',
      sets: 4,
      targetValue: 6,
      targetLoadKg: workingDipLoad,
      restSec: 135,
      cue: 'Crisp bottom control; no shoulder shrug at lockout.',
    },
    {
      id: 't-bal-hs',
      name: hsStep.title,
      path: 'skills',
      kind: hsStep.kind,
      sets: 3,
      targetValue: hsStep.targetValue,
      restSec: 75,
      cue: hsStep.cue,
      skillStepId: hsStep.id,
    },
    {
      id: 't-bal-fin',
      name: 'Park Finisher: Pull + Dip Superset',
      path: 'endurance',
      kind: 'reps',
      sets: 3,
      targetValue: Math.max(6, Math.min(12, Math.round(profile.maxPullUps * 0.65))),
      restSec: 60,
      cue: 'Unbroken crisp reps to build park engine under fatigue.',
    },
  ];

  return {
    id: `plan-balanced-${profile.level}`,
    title: 'Full Park Session',
    subtitle: `Built for Level ${profile.level} · Next skill unlock + iron + finisher.`,
    focus: 'balanced',
    estimatedMin: 40,
    xpReward: 125,
    exercises,
  };
}

export function buildCircuitWorkout(circuit: EnduranceCircuit): WorkoutPlan {
  const exercises: WorkoutExercise[] = circuit.exercises.map((ex, idx) => ({
    id: `${circuit.id}-ex-${idx}`,
    name: ex.name,
    path: 'endurance',
    kind: ex.unit === 'sec' ? 'hold' : 'reps',
    sets: circuit.rounds,
    targetValue: ex.amount,
    restSec: circuit.restBetweenRoundsSec,
    cue: ex.cue,
  }));

  return {
    id: `circuit-${circuit.id}`,
    title: circuit.name,
    subtitle: `${circuit.tierLabel} · ${circuit.format} · ${circuit.timeCapMin} min cap`,
    focus: 'endurance',
    estimatedMin: circuit.timeCapMin,
    xpReward: 95 + circuit.tier * 20,
    exercises,
  };
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function createInitialState(): AppState {
  const bodyweightKg = 74;
  return {
    profile: {
      name: 'Alex',
      bodyweightKg,
      maxPullUps: 10,
      maxDips: 16,
      handstandBaseline: 'wall',
      level: 4,
      xp: 1260,
      focus: 'balanced',
      calibrated: true,
    },
    theme: 'daylight',
    soundEnabled: true,
    masteredStepIds: ['mu-1', 'mu-2', 'mu-4', 'hs-1', 'hs-2', 'fl-1'],
    completedCircuitIds: ['end-1'],
    weightedPrs: [
      {
        id: 'pr-1',
        date: daysAgoIso(46),
        lift: 'pullup',
        addedKg: 10,
        reps: 5,
        bodyweightKg,
        estimated1RmKg: computeEstimated1Rm(10, 5, bodyweightKg),
      },
      {
        id: 'pr-2',
        date: daysAgoIso(24),
        lift: 'pullup',
        addedKg: 15,
        reps: 5,
        bodyweightKg,
        estimated1RmKg: computeEstimated1Rm(15, 5, bodyweightKg),
      },
      {
        id: 'pr-3',
        date: daysAgoIso(7),
        lift: 'pullup',
        addedKg: 20,
        reps: 4,
        bodyweightKg,
        estimated1RmKg: computeEstimated1Rm(20, 4, bodyweightKg),
      },
      {
        id: 'pr-4',
        date: daysAgoIso(42),
        lift: 'dip',
        addedKg: 20,
        reps: 6,
        bodyweightKg,
        estimated1RmKg: computeEstimated1Rm(20, 6, bodyweightKg),
      },
      {
        id: 'pr-5',
        date: daysAgoIso(18),
        lift: 'dip',
        addedKg: 27.5,
        reps: 5,
        bodyweightKg,
        estimated1RmKg: computeEstimated1Rm(27.5, 5, bodyweightKg),
      },
      {
        id: 'pr-6',
        date: daysAgoIso(5),
        lift: 'dip',
        addedKg: 32.5,
        reps: 5,
        bodyweightKg,
        estimated1RmKg: computeEstimated1Rm(32.5, 5, bodyweightKg),
      },
    ],
    sessions: [
      {
        id: 's-init-1',
        date: daysAgoIso(1),
        timestamp: Date.now() - 86400000,
        title: 'Heavy Iron & Steel',
        focus: 'weighted',
        durationSec: 2340,
        xpEarned: 120,
        totalSetsCompleted: 13,
        totalReps: 64,
        highlights: ['New Dip PR: +32.5kg × 5'],
        exercises: [
          { name: 'Weighted Pull-Up', path: 'weighted', setsCompleted: 5, bestValue: 20, unit: 'kg' },
          { name: 'Weighted Parallel Dip', path: 'weighted', setsCompleted: 5, bestValue: 32.5, unit: 'kg' },
        ],
      },
      {
        id: 's-init-2',
        date: daysAgoIso(3),
        timestamp: Date.now() - 86400000 * 3,
        title: 'Skill Mastery Block',
        focus: 'skills',
        durationSec: 2100,
        xpEarned: 115,
        totalSetsCompleted: 12,
        totalReps: 42,
        highlights: ['Logged 4×4 Explosive High Pulls'],
        exercises: [
          { name: 'Explosive High Pull-Ups', path: 'skills', setsCompleted: 4, bestValue: 4, unit: 'reps' },
          { name: 'Chest-to-Wall Line Hold', path: 'skills', setsCompleted: 4, bestValue: 32, unit: 'sec' },
        ],
      },
      {
        id: 's-init-3',
        date: daysAgoIso(5),
        timestamp: Date.now() - 86400000 * 5,
        title: 'Concrete Primer',
        focus: 'endurance',
        durationSec: 890,
        xpEarned: 115,
        totalSetsCompleted: 16,
        totalReps: 164,
        highlights: ['Cleared Tier 1 under 15:00'],
        exercises: [
          { name: 'Strict Pull-Ups', path: 'endurance', setsCompleted: 4, bestValue: 5, unit: 'reps' },
          { name: 'Parallel Bar Dips', path: 'endurance', setsCompleted: 4, bestValue: 8, unit: 'reps' },
        ],
      },
      {
        id: 's-init-4',
        date: daysAgoIso(8),
        timestamp: Date.now() - 86400000 * 8,
        title: 'Full Park Session',
        focus: 'balanced',
        durationSec: 2460,
        xpEarned: 125,
        totalSetsCompleted: 17,
        totalReps: 92,
        highlights: ['Hit 15s Tuck Front Lever'],
        exercises: [
          { name: 'Tuck Front Lever Hold', path: 'skills', setsCompleted: 4, bestValue: 15, unit: 'sec' },
          { name: 'Weighted Pull-Up', path: 'weighted', setsCompleted: 4, bestValue: 17.5, unit: 'kg' },
        ],
      },
      {
        id: 's-init-5',
        date: daysAgoIso(11),
        timestamp: Date.now() - 86400000 * 11,
        title: 'Skill Mastery Block',
        focus: 'skills',
        durationSec: 1980,
        xpEarned: 115,
        totalSetsCompleted: 11,
        totalReps: 38,
        highlights: ['Mastered Wall Walk-Ups'],
        exercises: [
          { name: 'Wall Walk-Ups', path: 'skills', setsCompleted: 4, bestValue: 30, unit: 'sec' },
        ],
      },
      {
        id: 's-init-6',
        date: daysAgoIso(14),
        timestamp: Date.now() - 86400000 * 14,
        title: 'Heavy Iron & Steel',
        focus: 'weighted',
        durationSec: 2220,
        xpEarned: 120,
        totalSetsCompleted: 10,
        totalReps: 55,
        highlights: ['Solid +27.5kg dip sets'],
        exercises: [
          { name: 'Weighted Dip', path: 'weighted', setsCompleted: 5, bestValue: 27.5, unit: 'kg' },
        ],
      },
    ],
    challenges: [
      {
        id: 'ch-1',
        title: 'First Strict Bar Muscle-Up',
        targetValue: 6,
        currentValue: 3,
        unit: 'steps',
        deadlineLabel: 'Spring goal',
        path: 'skills',
      },
      {
        id: 'ch-2',
        title: '100 Pull-Ups This Week',
        targetValue: 100,
        currentValue: 48,
        unit: 'reps',
        deadlineLabel: 'This week',
        path: 'endurance',
      },
      {
        id: 'ch-3',
        title: '+40kg Weighted Dip 1RM',
        targetValue: 40,
        currentValue: 37.9,
        unit: 'kg',
        deadlineLabel: 'Season PR',
        path: 'weighted',
      },
    ],
  };
}
