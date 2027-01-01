import { Check, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SKILL_ROADMAPS, buildStepWorkout, getNextStepForSkill, leftOutToday } from '../data/calilevelData';
import { withEasier } from '../data/easier';
import type { AppState, SkillRoadmap, SkillStep, WorkoutPlan } from '../types';
import { ActionBar, Button, Card, Label, NumberTile } from '../ui';
import { ExerciseCard, SafetyNotes } from './RoadmapContent';

export function findStep(stepId: string): { roadmap: SkillRoadmap; step: SkillStep } {
  for (const roadmap of SKILL_ROADMAPS) {
    const step = roadmap.steps.find(({ id }) => id === stepId);
    if (step) return { roadmap, step };
  }
  throw new Error(`There is no step "${stepId}"`);
}

interface StepPageProps {
  state: AppState;
  stepId: string;
  onToggleMastered: (stepId: string) => void;
  onTrain: (plan: WorkoutPlan) => void;
}

/** A page over Paths. Which step it is, and the way back, are in the top bar. */
export function StepPage({ state, stepId, onToggleMastered, onTrain }: StepPageProps) {
  const { t } = useTranslation('paths');
  const { roadmap, step } = findStep(stepId);
  const mastered = state.masteredStepIds.includes(stepId);
  const current = !mastered && getNextStepForSkill(roadmap, state.masteredStepIds).id === stepId;
  const leftOut = leftOutToday(step, state.sessions);

  const mark = (
    <Button icon={mastered ? undefined : Check} className="mt-3 w-full" onClick={() => onToggleMastered(stepId)}>
      {mastered ? t('unmark') : t('mark')}
    </Button>
  );

  return (
    <>
      <main className="animate-view-in flex-1 space-y-4 px-4 py-4 text-base leading-relaxed text-text">
        <div>
          <p className="text-sm font-medium text-muted">
            {roadmap.name}
            {(mastered || current) && <> · {mastered ? <Label tone="park">{t('mastered')}</Label> : <Label tone="signal">{t('current')}</Label>}</>}
          </p>
          <h1 className="mt-0.5 font-display text-title font-black">{step.title}</h1>
        </div>

        {'exercises' in step ? (
          <>
            {roadmap.guide && <SafetyNotes items={[roadmap.guide.painRule]} />}
            <Card>
              <p>
                <strong className="font-semibold">{t('content.complete')} </strong>
                {step.standard}.
              </p>
              {step.note && <p className="mt-2">{step.note}</p>}
              {roadmap.guide && <p className="mt-2">{roadmap.guide.stepRule}</p>}
              {mark}
            </Card>
            <ul className="space-y-3">
              {step.exercises.map((exercise) => (
                <ExerciseCard key={exercise.name} exercise={exercise} leftOut={leftOut.includes(exercise)} />
              ))}
            </ul>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              <NumberTile label={t('target')} value={step.target} />
              <NumberTile label={t('rest')} value={t('seconds', { count: step.restSec })} />
            </div>
            <Card>
              <p>
                <strong className="font-semibold">{t('cue')} </strong>
                {step.cue}
              </p>
            </Card>
            <Card>
              <p>
                <strong className="font-semibold">{t('unlock')} </strong>
                {step.unlockCriteria}
              </p>
              {mark}
            </Card>
          </>
        )}
      </main>

      <ActionBar>
        <Button kind="main" icon={Play} className="w-full" onClick={() => onTrain(withEasier(buildStepWorkout(roadmap, step, state.sessions), state.profile))}>
          {t('train')}
        </Button>
      </ActionBar>
    </>
  );
}
