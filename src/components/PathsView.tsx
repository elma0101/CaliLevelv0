import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  Circle,
  Lock,
  Minus,
  Play,
  Plus,
  X,
} from 'lucide-react';
import {
  ENDURANCE_CIRCUITS,
  IMAGES,
  SKILL_ROADMAPS,
  WEIGHTED_PROGRAMS,
  buildCircuitWorkout,
  buildStepWorkout,
  computeEstimated1Rm,
  getAdded1Rm,
  getBestPr,
  leftOutToday,
} from '../data/calilevelData';
import { AppState, LiftId, PathKey, SkillId, WorkoutPlan } from '../types';
import { MediaFrame } from './MediaFrame';
import { RoadmapGuideCard, StepContent } from './RoadmapContent';
import { useBack } from '../utils/native';

/** The element of the mobile layout that the step sheet covers. */
export const MOBILE_APP_ID = 'mobile-app';

interface PathsViewProps {
  state: AppState;
  isMobile?: boolean;
  /** Inside the phone frame of a wide screen. */
  contained?: boolean;
  activePath: PathKey;
  onChangePath: (path: PathKey) => void;
  onToggleSkillStep: (stepId: string) => void;
  onToggleCircuitComplete: (circuitId: string) => void;
  onLogWeightedPr: (lift: LiftId, addedKg: number, reps: number) => void;
  saveFailed: boolean;
  onStartWorkout: (plan: WorkoutPlan) => void;
}

export function PathsView({
  state,
  isMobile = false,
  contained = false,
  activePath,
  onChangePath,
  onToggleSkillStep,
  onToggleCircuitComplete,
  onLogWeightedPr,
  saveFailed,
  onStartWorkout,
}: PathsViewProps) {
  const [selectedSkillId, setSelectedSkillId] = useState<SkillId>('muscle_up');
  const activeRoadmap =
    SKILL_ROADMAPS.find((r) => r.id === selectedSkillId) ?? SKILL_ROADMAPS[0];
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [mobileStepSheetOpen, setMobileStepSheetOpen] = useState(false);

  useBack(isMobile && activePath === 'skills' && mobileStepSheetOpen, () => setMobileStepSheetOpen(false));

  // The notice about a failed save is behind the sheet.
  useEffect(() => {
    if (saveFailed) setMobileStepSheetOpen(false);
  }, [saveFailed]);

  const defaultActiveStep =
    activeRoadmap.steps.find((s) => !state.masteredStepIds.includes(s.id)) ??
    activeRoadmap.steps[activeRoadmap.steps.length - 1];
  const activeStep =
    activeRoadmap.steps.find((s) => s.id === selectedStepId) ?? defaultActiveStep;

  const [activeLift, setActiveLift] = useState<LiftId>('pullup');
  const [calcLoadKg, setCalcLoadKg] = useState<number>(20);
  const [calcReps, setCalcReps] = useState<number>(5);
  const [prSavedNotice, setPrSavedNotice] = useState<string | null>(null);

  const bestLiftPr = getBestPr(state.weightedPrs, activeLift, state.profile.bodyweightKg);
  const previewEst1RmAdded = getAdded1Rm(calcLoadKg, calcReps, state.profile.bodyweightKg);
  const previewTotal1Rm = computeEstimated1Rm(calcLoadKg, calcReps, state.profile.bodyweightKg);
  const previewBwRatio = Math.round((previewEst1RmAdded / state.profile.bodyweightKg) * 100);

  const handleSavePr = () => {
    onLogWeightedPr(activeLift, calcLoadKg, calcReps);
    setPrSavedNotice(`Saved +${calcLoadKg}kg × ${calcReps} ${WEIGHTED_PROGRAMS[activeLift].shortName}`);
    setTimeout(() => setPrSavedNotice(null), 2600);
  };

  const handleSelectSkill = (id: SkillId) => {
    setSelectedSkillId(id);
    setSelectedStepId(null);
    setMobileStepSheetOpen(false);
  };

  const startSingleSkillStep = () => {
    setMobileStepSheetOpen(false);
    onStartWorkout(buildStepWorkout(activeRoadmap, activeStep, state.sessions));
  };

  const startWeightedBlock = (scheme: 'strength' | 'volume' | 'peak') => {
    const baseMax = bestLiftPr.est1RmAdded || (activeLift === 'pullup' ? 20 : 30);
    const config =
      scheme === 'strength'
        ? { label: 'Strength 5×5', pct: 0.78, sets: 5, reps: 5, rest: 180 }
        : scheme === 'volume'
          ? { label: 'Volume 4×8', pct: 0.65, sets: 4, reps: 8, rest: 120 }
          : { label: 'Peak 4×3', pct: 0.86, sets: 4, reps: 3, rest: 210 };
    const workingLoad = Math.max(2.5, Math.round((baseMax * config.pct) / 2.5) * 2.5);
    const liftName = WEIGHTED_PROGRAMS[activeLift].name;

    onStartWorkout({
      id: `weighted-${activeLift}-${scheme}`,
      title: `${liftName} · ${config.label}`,
      subtitle: `Working belt load calibrated from your +${bestLiftPr.est1RmAdded}kg estimated 1RM.`,
      focus: 'weighted',
      estimatedMin: scheme === 'volume' ? 22 : 28,
      xpReward: 95,
      exercises: [
        {
          id: `w-${activeLift}-${scheme}`,
          name: liftName,
          path: 'weighted',
          kind: 'weighted',
          sets: config.sets,
          targetValue: config.reps,
          targetLoadKg: workingLoad,
          restSec: config.rest,
          cue:
            activeLift === 'pullup'
              ? 'Pause dead hang every rep. Drive elbows down cleanly.'
              : 'Drop smoothly below 90°, press fast to hard lockout.',
        },
      ],
    });
  };

  const workingTable = [
    {
      key: 'strength' as const,
      title: 'Strength 5×5',
      load: Math.max(2.5, Math.round(((bestLiftPr.est1RmAdded || 20) * 0.78) / 2.5) * 2.5),
      rest: '3 min rest',
    },
    {
      key: 'volume' as const,
      title: 'Volume 4×8',
      load: Math.max(2.5, Math.round(((bestLiftPr.est1RmAdded || 20) * 0.65) / 2.5) * 2.5),
      rest: '2 min rest',
    },
    {
      key: 'peak' as const,
      title: 'Peak 4×3',
      load: Math.max(2.5, Math.round(((bestLiftPr.est1RmAdded || 20) * 0.86) / 2.5) * 2.5),
      rest: '3.5 min rest',
    },
  ];

  return (
    <div className={`animate-view-in ${isMobile ? 'space-y-5 pb-6' : 'space-y-6 pb-8'}`}>
      <div>
        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {isMobile
            ? 'First pull-up to competition heat'
            : 'Structured progression from first rep to competition heat'}
        </p>
        <h1
          className={`font-display mt-0.5 font-black leading-[0.95] text-neutral-950 dark:text-white ${
            isMobile ? 'text-[38px]' : 'text-[40px] sm:text-[52px]'
          }`}
        >
          Training paths
        </h1>
      </div>

      {/* Primary 3-Path Switcher */}
      <div
        role="tablist"
        aria-label="Training path"
        className="grid grid-cols-3 gap-1 rounded-xl bg-neutral-200/80 p-1 dark:bg-neutral-800/90"
      >
        {(
          [
            { key: 'skills', label: 'Skills' },
            { key: 'endurance', label: 'Endurance' },
            { key: 'weighted', label: 'Weighted' },
          ] as { key: PathKey; label: string }[]
        ).map((tab) => {
          const active = activePath === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setMobileStepSheetOpen(false);
                onChangePath(tab.key);
              }}
              className={`min-h-[44px] rounded-lg px-2 text-sm font-bold transition-all whitespace-nowrap ${
                active
                  ? tab.key === 'skills'
                    ? 'bg-[#E83F0E] text-white shadow-sm'
                    : tab.key === 'endurance'
                      ? 'bg-[#0D6E4C] text-white shadow-sm'
                      : 'bg-[#1B4D9B] text-white shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ---------------- SKILLS PATH ---------------- */}
      {activePath === 'skills' && (
        <div className={isMobile ? 'space-y-4' : 'space-y-6'}>
          {/* Skill Selector Cards */}
          <div
            className={
              isMobile
                ? 'no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1'
                : 'grid grid-cols-1 gap-3 sm:grid-cols-3'
            }
          >
            {SKILL_ROADMAPS.map((roadmap) => {
              const done = roadmap.steps.filter((s) =>
                state.masteredStepIds.includes(s.id),
              ).length;
              const selected = roadmap.id === activeRoadmap.id;
              return (
                <button
                  key={roadmap.id}
                  onClick={() => handleSelectSkill(roadmap.id)}
                  className={`group relative overflow-hidden rounded-2xl border text-left transition-all ${
                    isMobile ? 'w-[228px] shrink-0 snap-start' : ''
                  } ${
                    selected
                      ? 'border-[#E83F0E] ring-2 ring-[#E83F0E]/20'
                      : 'border-neutral-200 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600'
                  }`}
                >
                  <MediaFrame
                    src={roadmap.imageUrl}
                    alt={roadmap.name}
                    scrim="strong"
                    className={isMobile ? 'h-28 w-full' : 'h-32 w-full sm:h-36'}
                  >
                    <div className="relative z-10 flex h-full flex-col justify-between p-3.5">
                      <span className="font-mono-num text-[11px] font-medium text-white/85">
                        {done} / {roadmap.steps.length} steps
                      </span>
                      <div>
                        <div className="font-display text-3xl font-black leading-none text-white">
                          {roadmap.shortName}
                        </div>
                        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/25">
                          <div
                            className="h-full rounded-full bg-[#E83F0E] transition-all"
                            style={{ width: `${Math.round((done / roadmap.steps.length) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </MediaFrame>
                </button>
              );
            })}
          </div>

          <div
            className={
              isMobile ? 'space-y-4' : 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start'
            }
          >
            {/* Connected Step List */}
            <div
              className={`rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 ${
                isMobile ? '' : 'lg:col-span-7'
              }`}
            >
              <div className="border-b border-neutral-200 px-4 py-3.5 dark:border-neutral-800">
                <h2 className="font-display text-2xl font-black text-neutral-950 dark:text-white">
                  {activeRoadmap.name}
                </h2>
                <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                  {isMobile
                    ? 'Tap any step to view cues, train it, or mark mastered.'
                    : activeRoadmap.subtitle}
                </p>
              </div>

              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {activeRoadmap.steps.map((step) => {
                  const mastered = state.masteredStepIds.includes(step.id);
                  const isCurrentFocus = step.id === activeStep.id;
                  const nextUnmastered = activeRoadmap.steps.find(
                    (s) => !state.masteredStepIds.includes(s.id),
                  );
                  const isNextTarget = nextUnmastered?.id === step.id;

                  return (
                    <button
                      key={step.id}
                      onClick={() => {
                        setSelectedStepId(step.id);
                        if (isMobile) setMobileStepSheetOpen(true);
                      }}
                      className={`flex min-h-[66px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        isCurrentFocus
                          ? 'bg-[#FDF0EC] dark:bg-[#E83F0E]/12'
                          : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center">
                          {mastered ? (
                            <CheckCircle2 className="h-6 w-6 text-[#0D6E4C] dark:text-[#34D399]" />
                          ) : isNextTarget ? (
                            <span className="font-mono-num flex h-7 w-7 items-center justify-center rounded-full bg-[#E83F0E] text-xs font-bold text-white">
                              {step.order}
                            </span>
                          ) : (
                            <Circle className="h-6 w-6 text-neutral-300 dark:text-neutral-700" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-neutral-950 dark:text-white">
                            {step.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                            {mastered ? 'Mastered' : isNextTarget ? 'Current step' : `Step ${step.order}`}{' '}
                            · {'exercises' in step ? step.exercises.map((ex) => ex.name).join(', ') : step.equipment}
                          </div>
                        </div>
                      </div>

                      <span className="font-mono-num shrink-0 text-xs font-bold text-neutral-800 dark:text-neutral-200">
                        {step.target}
                      </span>
                    </button>
                  );
                })}
              </div>
              {activeRoadmap.guide && <RoadmapGuideCard guide={activeRoadmap.guide} />}
            </div>

            {/* Desktop Inline Detail Panel */}
            {!isMobile && (
              <aside className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-neutral-900 lg:sticky lg:top-6 lg:col-span-5">
                <div className="text-xs font-semibold text-[#E83F0E]">
                  Step {activeStep.order} of {activeRoadmap.steps.length} ·{' '}
                  {state.masteredStepIds.includes(activeStep.id) ? 'Mastered' : 'In progress'}
                </div>
                <h3 className="font-display mt-1 text-3xl font-black leading-tight text-neutral-950 dark:text-white">
                  {activeStep.title}
                </h3>

                {'exercises' in activeStep ? (
                  <StepContent
                    step={activeStep}
                    guide={activeRoadmap.guide}
                    leftOut={leftOutToday(activeStep, state.sessions)}
                  />
                ) : (
                  <>
                    <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-neutral-200 py-4 text-sm dark:border-neutral-800">
                      <div>
                        <dt className="text-xs text-neutral-500 dark:text-neutral-400">Target work</dt>
                        <dd className="font-mono-num mt-0.5 font-bold text-neutral-950 dark:text-white">
                          {activeStep.target}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-neutral-500 dark:text-neutral-400">Rest timer</dt>
                        <dd className="font-mono-num mt-0.5 font-bold text-neutral-950 dark:text-white">
                          {activeStep.restSec} sec
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-4 space-y-3 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                      <p>
                        <strong className="font-semibold text-neutral-950 dark:text-white">
                          Unlock standard:{' '}
                        </strong>
                        {activeStep.unlockCriteria}
                      </p>
                      <p>
                        <strong className="font-semibold text-neutral-950 dark:text-white">
                          Bar cue:{' '}
                        </strong>
                        {activeStep.cue}
                      </p>
                    </div>
                  </>
                )}

                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    onClick={startSingleSkillStep}
                    className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#E83F0E] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#CC340A] active:scale-[0.98]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Train this step
                  </button>
                  <button
                    onClick={() => onToggleSkillStep(activeStep.id)}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-5 py-2.5 text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-100 active:scale-[0.98] dark:border-neutral-700 dark:bg-neutral-800 dark:text-white dark:hover:bg-neutral-700"
                  >
                    <Check className="h-4 w-4" />
                    {state.masteredStepIds.includes(activeStep.id)
                      ? 'Marked mastered (undo)'
                      : 'Mark step mastered (+80 XP)'}
                  </button>
                </div>
              </aside>
            )}
          </div>

          {/* Mobile Step Detail Bottom Sheet */}
          {isMobile && mobileStepSheetOpen && createPortal(
            <div
              className={`${contained ? 'absolute' : 'fixed'} inset-0 z-40 flex items-end bg-black/55 backdrop-blur-[2px]`}
              onClick={() => setMobileStepSheetOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="animate-sheet-up max-h-[82%] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-neutral-950 shadow-2xl dark:bg-neutral-900 dark:text-white"
              >
                <div className="mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#E83F0E]">
                      Step {activeStep.order} of {activeRoadmap.steps.length} ·{' '}
                      {state.masteredStepIds.includes(activeStep.id) ? 'Mastered' : 'In progress'}
                    </div>
                    <h3 className="font-display mt-0.5 text-3xl font-black leading-none">
                      {activeStep.title}
                    </h3>
                  </div>
                  <button
                    aria-label="Close step sheet"
                    onClick={() => setMobileStepSheetOpen(false)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {'exercises' in activeStep ? (
                  <StepContent
                    step={activeStep}
                    guide={activeRoadmap.guide}
                    leftOut={leftOutToday(activeStep, state.sessions)}
                  />
                ) : (
                  <>
                    <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-neutral-200 py-3 text-xs dark:border-neutral-800">
                      <div>
                        <dt className="text-neutral-500 dark:text-neutral-400">Target work</dt>
                        <dd className="font-mono-num mt-0.5 text-sm font-bold">{activeStep.target}</dd>
                      </div>
                      <div>
                        <dt className="text-neutral-500 dark:text-neutral-400">Rest timer</dt>
                        <dd className="font-mono-num mt-0.5 text-sm font-bold">{activeStep.restSec}s</dd>
                      </div>
                    </dl>

                    <div className="mt-4 space-y-2.5 text-sm leading-snug text-neutral-700 dark:text-neutral-300">
                      <p>
                        <strong className="font-semibold text-neutral-950 dark:text-white">
                          Unlock:{' '}
                        </strong>
                        {activeStep.unlockCriteria}
                      </p>
                      <p>
                        <strong className="font-semibold text-neutral-950 dark:text-white">
                          Cue:{' '}
                        </strong>
                        {activeStep.cue}
                      </p>
                    </div>
                  </>
                )}

                <div className="mt-5 flex flex-col gap-2">
                  <button
                    onClick={startSingleSkillStep}
                    className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#E83F0E] px-5 text-sm font-bold text-white active:scale-[0.98]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Train this step
                  </button>
                  <button
                    onClick={() => onToggleSkillStep(activeStep.id)}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-900 active:scale-[0.98] dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
                  >
                    <Check className="h-4 w-4" />
                    {state.masteredStepIds.includes(activeStep.id)
                      ? 'Undo mastered'
                      : 'Mark mastered (+80 XP)'}
                  </button>
                </div>
              </div>
            </div>,
            document.getElementById(MOBILE_APP_ID)!,
          )}
        </div>
      )}

      {/* ---------------- ENDURANCE PATH ---------------- */}
      {activePath === 'endurance' && (
        <div className={isMobile ? 'space-y-4' : 'space-y-6'}>
          <MediaFrame
            src={IMAGES.endurancePark}
            alt="Outdoor calisthenics park circuit rig"
            scrim="strong"
            className={`rounded-2xl border border-neutral-200 dark:border-neutral-800 ${
              isMobile ? 'h-36' : 'h-44 sm:h-52'
            }`}
          >
            <div className="relative z-10 flex h-full flex-col justify-end p-4 sm:p-6">
              <div className="text-[11px] font-medium text-white/85">
                {state.completedCircuitIds.length} of {ENDURANCE_CIRCUITS.length} tiers cleared
              </div>
              <h2
                className={`font-display mt-0.5 font-black leading-none text-white ${
                  isMobile ? 'text-3xl' : 'text-4xl sm:text-5xl'
                }`}
              >
                Build your competition engine
              </h2>
            </div>
          </MediaFrame>

          <div className={isMobile ? 'space-y-3.5' : 'grid grid-cols-1 gap-4 lg:grid-cols-2'}>
            {ENDURANCE_CIRCUITS.map((circuit) => {
              const cleared = state.completedCircuitIds.includes(circuit.id);
              const locked =
                circuit.tier === 5 && state.profile.level < 7 && !cleared;
              return (
                <article
                  key={circuit.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-4 transition-colors dark:bg-neutral-900 ${
                    cleared
                      ? 'border-[#0D6E4C]/50 dark:border-[#34D399]/40'
                      : 'border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#0D6E4C] dark:text-[#34D399]">
                        {circuit.tierLabel}
                      </span>
                      <span className="font-mono-num text-neutral-500 dark:text-neutral-400">
                        {circuit.rounds} rds · {circuit.timeCapMin}m
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2">
                      <h3 className="font-display text-2xl font-black text-neutral-950 dark:text-white">
                        {circuit.name}
                      </h3>
                      {cleared && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D6E4C] dark:text-[#34D399]">
                          <CheckCircle2 className="h-4 w-4" />
                          Cleared
                        </span>
                      )}
                      {locked && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                          <Lock className="h-3.5 w-3.5" />
                          Lvl 7+
                        </span>
                      )}
                    </div>

                    <ul className="mt-3 divide-y divide-neutral-100 border-y border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                      {circuit.exercises.map((ex) => (
                        <li
                          key={ex.name}
                          className="flex items-center justify-between py-2 text-xs"
                        >
                          <span className="text-neutral-800 dark:text-neutral-200">{ex.name}</span>
                          <span className="font-mono-num font-bold text-neutral-950 dark:text-white">
                            {ex.amount} {ex.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-3.5 flex items-center gap-2">
                    <button
                      onClick={() => onStartWorkout(buildCircuitWorkout(circuit))}
                      className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0D6E4C] px-4 text-sm font-bold text-white active:scale-[0.98]"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      {locked ? 'Try heat' : 'Start circuit'}
                    </button>
                    <button
                      onClick={() => onToggleCircuitComplete(circuit.id)}
                      className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-neutral-300 px-3.5 text-xs font-semibold text-neutral-800 dark:border-neutral-700 dark:text-neutral-200 whitespace-nowrap shrink-0"
                    >
                      {cleared ? 'Undo' : 'Cleared'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- WEIGHTED PATH ---------------- */}
      {activePath === 'weighted' && (
        <div className={isMobile ? 'space-y-4' : 'space-y-6'}>
          <div className="grid grid-cols-2 gap-2.5">
            {(['pullup', 'dip'] as LiftId[]).map((lift) => {
              const info = WEIGHTED_PROGRAMS[lift];
              const pr = getBestPr(state.weightedPrs, lift, state.profile.bodyweightKg);
              const selected = activeLift === lift;
              return (
                <button
                  key={lift}
                  onClick={() => {
                    setActiveLift(lift);
                    setCalcLoadKg(Math.max(5, Math.round(pr.addedKg || (lift === 'pullup' ? 15 : 25))));
                  }}
                  className={`rounded-2xl border p-3.5 text-left transition-all ${
                    selected
                      ? 'border-[#1B4D9B] bg-[#EDF2FA] dark:border-[#60A5FA] dark:bg-[#1B4D9B]/20'
                      : 'border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#1B4D9B] dark:text-[#60A5FA]">
                    {info.shortName}
                  </div>
                  <div className="font-display mt-1 text-3xl font-black leading-none text-neutral-950 dark:text-white">
                    +{pr.addedKg}kg
                  </div>
                  <div className="mt-1 font-mono-num text-[11px] text-neutral-600 dark:text-neutral-400">
                    1RM +{pr.est1RmAdded}kg
                  </div>
                </button>
              );
            })}
          </div>

          <div
            className={
              isMobile ? 'space-y-4' : 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start'
            }
          >
            <section
              className={`rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 dark:border-neutral-800 dark:bg-neutral-900 ${
                isMobile ? '' : 'lg:col-span-6'
              }`}
            >
              <h2 className="font-display text-2xl font-black text-neutral-950 dark:text-white">
                {WEIGHTED_PROGRAMS[activeLift].name} calculator
              </h2>
              <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                Calibrated at {state.profile.bodyweightKg}kg bodyweight
              </p>

              <div className={`mt-4 grid gap-3 ${isMobile ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                  <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    Load (kg)
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <button
                      aria-label="Decrease weight"
                      onClick={() => setCalcLoadKg((v) => Math.max(0, Math.round((v - 2.5) * 10) / 10))}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-900 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="font-mono-num text-lg font-bold text-neutral-950 dark:text-white">
                      +{calcLoadKg}
                    </span>
                    <button
                      aria-label="Increase weight"
                      onClick={() => setCalcLoadKg((v) => Math.min(120, Math.round((v + 2.5) * 10) / 10))}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-900 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                  <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    Reps
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <button
                      aria-label="Decrease reps"
                      onClick={() => setCalcReps((v) => Math.max(1, v - 1))}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-900 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="font-mono-num text-lg font-bold text-neutral-950 dark:text-white">
                      {calcReps}
                    </span>
                    <button
                      aria-label="Increase reps"
                      onClick={() => setCalcReps((v) => Math.min(20, v + 1))}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-900 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-y border-neutral-200 py-3 text-center dark:border-neutral-800">
                <div>
                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400">Added 1RM</div>
                  <div className="font-mono-num text-base font-bold text-neutral-950 dark:text-white">
                    +{previewEst1RmAdded}kg
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400">Total</div>
                  <div className="font-mono-num text-base font-bold text-neutral-950 dark:text-white">
                    {previewTotal1Rm}kg
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400">% BW</div>
                  <div className="font-mono-num text-base font-bold text-[#1B4D9B] dark:text-[#60A5FA]">
                    {previewBwRatio}%
                  </div>
                </div>
              </div>

              <button
                onClick={handleSavePr}
                className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1B4D9B] px-5 text-sm font-bold text-white active:scale-[0.98]"
              >
                Log +{calcLoadKg}kg × {calcReps} PR
              </button>

              {prSavedNotice && !saveFailed && (
                <p className="mt-2 text-center text-xs font-semibold text-[#0D6E4C] dark:text-[#34D399]">
                  {prSavedNotice}
                </p>
              )}
            </section>

            <div className={`space-y-4 ${isMobile ? '' : 'lg:col-span-6'}`}>
              <section className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
                <div className="border-b border-neutral-200 px-4 py-3.5 dark:border-neutral-800">
                  <h3 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
                    Prescribed sessions
                  </h3>
                </div>
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {workingTable.map((row) => (
                    <div
                      key={row.key}
                      className="flex min-h-[62px] items-center justify-between gap-3 px-4 py-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-neutral-950 dark:text-white">
                          {row.title}
                        </div>
                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          {row.rest} · <span className="font-mono-num font-semibold text-neutral-800 dark:text-neutral-200">+{row.load}kg</span>
                        </div>
                      </div>
                      <button
                        onClick={() => startWeightedBlock(row.key)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-neutral-950 px-3.5 text-xs font-bold text-white dark:bg-white dark:text-neutral-950 whitespace-nowrap shrink-0"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        Start
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <MediaFrame
                src={WEIGHTED_PROGRAMS[activeLift].imageUrl}
                alt={WEIGHTED_PROGRAMS[activeLift].name}
                scrim="strong"
                className="h-40 rounded-2xl border border-neutral-200 dark:border-neutral-800"
              >
                <div className="relative z-10 flex h-full flex-col justify-end p-4">
                  <div className="text-[11px] font-medium text-white/80">
                    Standards at {state.profile.bodyweightKg}kg BW
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-2 text-white">
                    {WEIGHTED_PROGRAMS[activeLift].benchmarkRatios.map((b) => {
                      const targetKg = Math.round(state.profile.bodyweightKg * b.ratio);
                      const reached = bestLiftPr.est1RmAdded >= targetKg;
                      return (
                        <div
                          key={b.label}
                          className={`border-t-2 pt-1.5 ${
                            reached ? 'border-[#34D399]' : 'border-white/30'
                          }`}
                        >
                          <div className="text-[10px] text-white/75">{b.label}</div>
                          <div className="font-mono-num text-xs font-bold">+{targetKg}kg</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </MediaFrame>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
