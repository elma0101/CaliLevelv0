import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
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
import { withEasier } from '../data/easier';
import { FIRST_LOAD_KG, getWorkingLoad } from '../data/workingLoad';
import { useBack } from '../utils/native';

/** `pct`: the part of a one-rep maximum, when the load comes from a record. */
const SCHEMES = {
  strength: { label: 'Strength 5×5', pct: 0.78, sets: 5, reps: 5, rest: 180 },
  volume: { label: 'Volume 4×8', pct: 0.65, sets: 4, reps: 8, rest: 120 },
  peak: { label: 'Peak 4×3', pct: 0.86, sets: 4, reps: 3, rest: 210 },
};

interface PathsViewProps {
  state: AppState;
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
  activePath,
  onChangePath,
  onToggleSkillStep,
  onToggleCircuitComplete,
  onLogWeightedPr,
  saveFailed,
  onStartWorkout,
}: PathsViewProps) {
  const { t } = useTranslation(['paths', 'common']);
  const [selectedSkillId, setSelectedSkillId] = useState<SkillId>('muscle_up');
  const activeRoadmap =
    SKILL_ROADMAPS.find((r) => r.id === selectedSkillId) ?? SKILL_ROADMAPS[0];
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [stepSheetOpen, setStepSheetOpen] = useState(false);

  useBack(activePath === 'skills' && stepSheetOpen, () => setStepSheetOpen(false));

  // The notice about a failed save is behind the sheet.
  useEffect(() => {
    if (saveFailed) setStepSheetOpen(false);
  }, [saveFailed]);

  const defaultActiveStep =
    activeRoadmap.steps.find((s) => !state.masteredStepIds.includes(s.id)) ??
    activeRoadmap.steps[activeRoadmap.steps.length - 1];
  const activeStep =
    activeRoadmap.steps.find((s) => s.id === selectedStepId) ?? defaultActiveStep;

  const [activeLift, setActiveLift] = useState<LiftId>('pullup');
  const [calcLoadKg, setCalcLoadKg] = useState<number>(FIRST_LOAD_KG);
  const [calcReps, setCalcReps] = useState<number>(5);
  const [prSavedNotice, setPrSavedNotice] = useState<string | null>(null);

  const bestLiftPr = getBestPr(state.weightedPrs, activeLift, state.profile.bodyweightKg);
  const previewEst1RmAdded = getAdded1Rm(calcLoadKg, calcReps, state.profile.bodyweightKg);
  const previewTotal1Rm = computeEstimated1Rm(calcLoadKg, calcReps, state.profile.bodyweightKg);
  const previewBwRatio = Math.round((previewEst1RmAdded / state.profile.bodyweightKg) * 100);

  const handleSavePr = () => {
    onLogWeightedPr(activeLift, calcLoadKg, calcReps);
    setPrSavedNotice(t('weighted.logged', { kg: calcLoadKg, reps: calcReps, lift: t(`common:lift.${activeLift}`) }));
    setTimeout(() => setPrSavedNotice(null), 2600);
  };

  const handleSelectSkill = (id: SkillId) => {
    setSelectedSkillId(id);
    setSelectedStepId(null);
    setStepSheetOpen(false);
  };

  const startSingleSkillStep = () => {
    setStepSheetOpen(false);
    onStartWorkout(withEasier(buildStepWorkout(activeRoadmap, activeStep, state.sessions), state.profile));
  };

  const schemeLoad = (scheme: keyof typeof SCHEMES) => getWorkingLoad(state, activeLift, SCHEMES[scheme].reps, SCHEMES[scheme].pct);

  const startWeightedBlock = (scheme: keyof typeof SCHEMES) => {
    const config = SCHEMES[scheme];
    const liftName = WEIGHTED_PROGRAMS[activeLift].name;

    onStartWorkout({
      id: `weighted-${activeLift}-${scheme}`,
      title: `${liftName} · ${config.label}`,
      subtitle: 'Do every rep, and the load goes up next time.',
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
          lift: activeLift,
          targetLoadKg: schemeLoad(scheme),
          restSec: config.rest,
          cue:
            activeLift === 'pullup'
              ? 'Pause dead hang every rep. Drive elbows down cleanly.'
              : 'Drop smoothly below 90°, press fast to hard lockout.',
        },
      ],
    });
  };

  const workingTable = (Object.keys(SCHEMES) as (keyof typeof SCHEMES)[]).map((key) => ({
    key,
    title: SCHEMES[key].label,
    load: schemeLoad(key),
    rest: t('weighted.restMinutes', { count: SCHEMES[key].rest / 60 }),
  }));

  return (
    <div className="animate-view-in space-y-5 pb-6">
      <div>
        <p className="text-xs font-medium text-muted">
          {t('subtitle')}
        </p>
        <h1
          className="font-display mt-0.5 font-black leading-[0.95] text-text text-[38px]"
        >
          {t('title')}
        </h1>
      </div>

      {/* Primary 3-Path Switcher */}
      <div
        role="tablist"
        aria-label={t('choose')}
        className="grid grid-cols-3 gap-1 rounded-xl bg-control p-1"
      >
        {(['skills', 'endurance', 'weighted'] as const).map((path) => {
          const active = activePath === path;
          return (
            <button
              key={path}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStepSheetOpen(false);
                onChangePath(path);
              }}
              className={`min-h-[44px] rounded-lg px-2 text-sm font-bold transition-all whitespace-nowrap ${
                active
                  ? path === 'skills'
                    ? 'bg-signal-fill text-on-fill shadow-sm'
                    : path === 'endurance'
                      ? 'bg-park-fill text-on-fill shadow-sm'
                      : 'bg-iron-fill text-on-fill shadow-sm'
                  : 'text-muted hover:text-text'
              }`}
            >
              {t(`common:path.${path}`)}
            </button>
          );
        })}
      </div>

      {/* ---------------- SKILLS PATH ---------------- */}
      {activePath === 'skills' && (
        <div className="space-y-4">
          {/* Skill Selector Cards */}
          <div
            className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1"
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
                  className={`group relative overflow-hidden rounded-2xl border text-left transition-all w-[228px] shrink-0 snap-start ${
                    selected
                      ? 'border-signal ring-2 ring-signal/20'
                      : 'border-line hover:border-line-strong'
                  }`}
                >
                  <MediaFrame
                    src={roadmap.imageUrl}
                    alt={roadmap.name}
                    scrim="strong"
                    className="h-28 w-full"
                  >
                    <div className="relative z-10 flex h-full flex-col justify-between p-3.5">
                      <span className="font-mono-num text-[11px] font-medium text-on-photo">
                        {t('steps', { done, count: roadmap.steps.length })}
                      </span>
                      <div>
                        <div className="font-display text-3xl font-black leading-none text-on-photo">
                          {roadmap.shortName}
                        </div>
                        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-on-photo/25">
                          <div
                            className="h-full rounded-full bg-signal transition-all"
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
            className="space-y-4"
          >
            {/* Connected Step List */}
            <div
              className="rounded-2xl border border-line bg-card"
            >
              <div className="border-b border-line px-4 py-3.5">
                <h2 className="font-display text-2xl font-black text-text">
                  {activeRoadmap.name}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {t('stepsHint')}
                </p>
              </div>

              <div className="divide-y divide-line">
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
                        setStepSheetOpen(true);
                      }}
                      className={`flex min-h-[66px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        isCurrentFocus
                          ? 'bg-signal-soft'
                          : 'hover:bg-page'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center">
                          {mastered ? (
                            <CheckCircle2 className="h-6 w-6 text-park" />
                          ) : isNextTarget ? (
                            <span className="font-mono-num flex h-7 w-7 items-center justify-center rounded-full bg-signal-fill text-xs font-bold text-on-fill">
                              {step.order}
                            </span>
                          ) : (
                            <Circle className="h-6 w-6 text-line-strong" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-text">
                            {step.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted">
                            {mastered ? t('mastered') : isNextTarget ? t('current') : t('step', { order: step.order })}{' '}
                            · {'exercises' in step ? step.exercises.map((ex) => ex.name).join(', ') : step.equipment}
                          </div>
                        </div>
                      </div>

                      <span className="font-mono-num shrink-0 text-xs font-bold text-text">
                        {step.target}
                      </span>
                    </button>
                  );
                })}
              </div>
              {activeRoadmap.guide && <RoadmapGuideCard guide={activeRoadmap.guide} />}
            </div>

          </div>

          {/* Step Detail Bottom Sheet */}
          {stepSheetOpen && createPortal(
            <div
              className="fixed inset-0 z-40 flex items-end justify-center bg-scrim/55 backdrop-blur-[2px]"
              onClick={() => setStepSheetOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="animate-sheet-up app-width max-h-[82%] overflow-y-auto rounded-t-3xl bg-card p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-text shadow-2xl"
              >
                <div className="mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-line-strong" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-signal-text">
                      {t('stepOf', { order: activeStep.order, count: activeRoadmap.steps.length })} ·{' '}
                      {state.masteredStepIds.includes(activeStep.id) ? t('mastered') : t('inProgress')}
                    </div>
                    <h3 className="font-display mt-0.5 text-3xl font-black leading-none">
                      {activeStep.title}
                    </h3>
                  </div>
                  <button
                    aria-label={t('closeStep')}
                    onClick={() => setStepSheetOpen(false)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-control text-text"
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
                    <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-3 text-xs">
                      <div>
                        <dt className="text-muted">{t('target')}</dt>
                        <dd className="font-mono-num mt-0.5 text-sm font-bold">{activeStep.target}</dd>
                      </div>
                      <div>
                        <dt className="text-muted">{t('rest')}</dt>
                        <dd className="font-mono-num mt-0.5 text-sm font-bold">{t('seconds', { count: activeStep.restSec })}</dd>
                      </div>
                    </dl>

                    <div className="mt-4 space-y-2.5 text-sm leading-snug text-text">
                      <p>
                        <strong className="font-semibold text-text">
                          {t('unlock')}{' '}
                        </strong>
                        {activeStep.unlockCriteria}
                      </p>
                      <p>
                        <strong className="font-semibold text-text">
                          {t('cue')}{' '}
                        </strong>
                        {activeStep.cue}
                      </p>
                    </div>
                  </>
                )}

                <div className="mt-5 flex flex-col gap-2">
                  <button
                    onClick={startSingleSkillStep}
                    className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-signal-fill px-5 text-sm font-bold text-on-fill active:scale-[0.98]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {t('train')}
                  </button>
                  <button
                    onClick={() => onToggleSkillStep(activeStep.id)}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-card px-5 text-sm font-semibold text-text active:scale-[0.98]"
                  >
                    <Check className="h-4 w-4" />
                    {state.masteredStepIds.includes(activeStep.id)
                      ? t('unmark')
                      : t('mark')}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )}
        </div>
      )}

      {/* ---------------- ENDURANCE PATH ---------------- */}
      {activePath === 'endurance' && (
        <div className="space-y-4">
          <MediaFrame
            src={IMAGES.endurancePark}
            alt={t('endurance.picture')}
            scrim="strong"
            className="rounded-2xl border border-line h-36"
          >
            <div className="relative z-10 flex h-full flex-col justify-end p-4">
              <div className="text-[11px] font-medium text-on-photo">
                {t('endurance.cleared', { done: state.completedCircuitIds.length, count: ENDURANCE_CIRCUITS.length })}
              </div>
              <h2
                className="font-display mt-0.5 font-black leading-none text-on-photo text-3xl"
              >
                {t('endurance.title')}
              </h2>
            </div>
          </MediaFrame>

          <div className="space-y-3.5">
            {ENDURANCE_CIRCUITS.map((circuit) => {
              const cleared = state.completedCircuitIds.includes(circuit.id);
              const locked =
                circuit.tier === 5 && state.profile.level < 7 && !cleared;
              return (
                <article
                  key={circuit.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-card p-4 transition-colors ${
                    cleared
                      ? 'border-park'
                      : 'border-line'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-park">
                        {circuit.tierLabel}
                      </span>
                      <span className="font-mono-num text-muted">
                        {t('endurance.rounds', { count: circuit.rounds, minutes: circuit.timeCapMin })}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2">
                      <h3 className="font-display text-2xl font-black text-text">
                        {circuit.name}
                      </h3>
                      {cleared && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-park">
                          <CheckCircle2 className="h-4 w-4" />
                          {t('endurance.done')}
                        </span>
                      )}
                      {locked && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
                          <Lock className="h-3.5 w-3.5" />
                          {t('endurance.locked')}
                        </span>
                      )}
                    </div>

                    <ul className="mt-3 divide-y divide-line border-y border-line">
                      {circuit.exercises.map((ex) => (
                        <li
                          key={ex.name}
                          className="flex items-center justify-between py-2 text-xs"
                        >
                          <span className="text-text">{ex.name}</span>
                          <span className="font-mono-num font-bold text-text">
                            {t(`common:amount.${ex.unit}`, { count: ex.amount })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-3.5 flex items-center gap-2">
                    <button
                      onClick={() => onStartWorkout(withEasier(buildCircuitWorkout(circuit), state.profile))}
                      className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-park-fill px-4 text-sm font-bold text-on-fill active:scale-[0.98]"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      {locked ? t('endurance.try') : t('endurance.start')}
                    </button>
                    <button
                      onClick={() => onToggleCircuitComplete(circuit.id)}
                      className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-line-strong px-3.5 text-xs font-semibold text-text whitespace-nowrap shrink-0"
                    >
                      {cleared ? t('endurance.undo') : t('endurance.done')}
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
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {(['pullup', 'dip'] as LiftId[]).map((lift) => {
              const pr = getBestPr(state.weightedPrs, lift, state.profile.bodyweightKg);
              const selected = activeLift === lift;
              return (
                <button
                  key={lift}
                  onClick={() => {
                    setActiveLift(lift);
                    setCalcLoadKg(Math.max(FIRST_LOAD_KG, Math.round(pr.addedKg)));
                  }}
                  className={`rounded-2xl border p-3.5 text-left transition-all ${
                    selected
                      ? 'border-iron bg-iron-soft'
                      : 'border-line bg-card'
                  }`}
                >
                  <div className="text-xs font-semibold text-iron">
                    {t(`common:lift.${lift}`)}
                  </div>
                  <div className="font-display mt-1 text-3xl font-black leading-none text-text">
                    {t('common:load', { kg: pr.addedKg })}
                  </div>
                  <div className="mt-1 font-mono-num text-[11px] text-muted">
                    {t('weighted.max', { kg: pr.est1RmAdded })}
                  </div>
                </button>
              );
            })}
          </div>

          <div
            className="space-y-4"
          >
            <section
              className="rounded-2xl border border-line bg-card p-4"
            >
              <h2 className="font-display text-2xl font-black text-text">
                {t('weighted.calculator', { lift: WEIGHTED_PROGRAMS[activeLift].name })}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {t('weighted.bodyweight', { kg: state.profile.bodyweightKg })}
              </p>

              <div className="mt-4 grid gap-3 grid-cols-2">
                <div className="rounded-xl border border-line bg-page p-3">
                  <div className="text-[11px] font-medium text-muted">
                    {t('weighted.load')}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <button
                      aria-label={t('weighted.lessLoad')}
                      onClick={() => setCalcLoadKg((v) => Math.max(0, Math.round((v - 2.5) * 10) / 10))}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-line-strong bg-card text-text active:scale-95"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="font-mono-num text-lg font-bold text-text">
                      +{calcLoadKg}
                    </span>
                    <button
                      aria-label={t('weighted.moreLoad')}
                      onClick={() => setCalcLoadKg((v) => Math.min(120, Math.round((v + 2.5) * 10) / 10))}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-line-strong bg-card text-text active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-page p-3">
                  <div className="text-[11px] font-medium text-muted">
                    {t('weighted.reps')}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <button
                      aria-label={t('weighted.fewerReps')}
                      onClick={() => setCalcReps((v) => Math.max(1, v - 1))}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-line-strong bg-card text-text active:scale-95"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="font-mono-num text-lg font-bold text-text">
                      {calcReps}
                    </span>
                    <button
                      aria-label={t('weighted.moreReps')}
                      onClick={() => setCalcReps((v) => Math.min(20, v + 1))}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-line-strong bg-card text-text active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-y border-line py-3 text-center">
                <div>
                  <div className="text-[10px] text-muted">{t('weighted.addedMax')}</div>
                  <div className="font-mono-num text-base font-bold text-text">
                    {t('common:load', { kg: previewEst1RmAdded })}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted">{t('weighted.total')}</div>
                  <div className="font-mono-num text-base font-bold text-text">
                    {t('weighted.totalKg', { kg: previewTotal1Rm })}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted">{t('weighted.ratio')}</div>
                  <div className="font-mono-num text-base font-bold text-iron">
                    {t('weighted.percent', { percent: previewBwRatio })}
                  </div>
                </div>
              </div>

              <button
                onClick={handleSavePr}
                className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-iron-fill px-5 text-sm font-bold text-on-fill active:scale-[0.98]"
              >
                {t('weighted.log', { kg: calcLoadKg, reps: calcReps })}
              </button>

              {prSavedNotice && !saveFailed && (
                <p className="mt-2 text-center text-xs font-semibold text-park">
                  {prSavedNotice}
                </p>
              )}
            </section>

            <div className="space-y-4">
              <section className="rounded-2xl border border-line bg-card">
                <div className="border-b border-line px-4 py-3.5">
                  <h3 className="font-display text-2xl font-extrabold text-text">
                    {t('weighted.workouts')}
                  </h3>
                </div>
                <div className="divide-y divide-line">
                  {workingTable.map((row) => (
                    <div
                      key={row.key}
                      className="flex min-h-[62px] items-center justify-between gap-3 px-4 py-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-text">
                          {row.title}
                        </div>
                        <div className="text-xs text-muted">
                          {row.rest} · <span className="font-mono-num font-semibold text-text">{t('common:load', { kg: row.load })}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => startWeightedBlock(row.key)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-strong px-3.5 text-xs font-bold text-on-strong whitespace-nowrap shrink-0"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        {t('weighted.start')}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <MediaFrame
                src={WEIGHTED_PROGRAMS[activeLift].imageUrl}
                alt={WEIGHTED_PROGRAMS[activeLift].name}
                scrim="strong"
                className="h-40 rounded-2xl border border-line"
              >
                <div className="relative z-10 flex h-full flex-col justify-end p-4">
                  <div className="text-[11px] font-medium text-on-photo">
                    {t('weighted.standards', { kg: state.profile.bodyweightKg })}
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-2 text-on-photo">
                    {WEIGHTED_PROGRAMS[activeLift].benchmarkRatios.map((b) => {
                      const targetKg = Math.round(state.profile.bodyweightKg * b.ratio);
                      const reached = bestLiftPr.est1RmAdded >= targetKg;
                      return (
                        <div
                          key={b.label}
                          className={`border-t-2 pt-1.5 ${
                            reached ? 'border-on-photo-park' : 'border-on-photo/30'
                          }`}
                        >
                          <div className="text-[10px] text-on-photo">{b.label}</div>
                          <div className="font-mono-num text-xs font-bold">{t('common:load', { kg: targetKg })}</div>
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
