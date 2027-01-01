import { Activity } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppState, LiftId, PathKey, WorkoutPlan } from '../types';
import { Choices } from '../ui';
import { EndurancePath } from './EndurancePath';
import { SkillsPath } from './SkillsPath';
import { WeightedPath } from './WeightedPath';

interface PathsViewProps {
  state: AppState;
  activePath: PathKey;
  onChangePath: (path: PathKey) => void;
  onOpenStep: (stepId: string) => void;
  onToggleCircuitComplete: (circuitId: string) => void;
  onLogWeightedPr: (lift: LiftId, addedKg: number, reps: number) => void;
  saveFailed: boolean;
  onStartWorkout: (plan: WorkoutPlan) => void;
}

export function PathsView({ state, activePath, onChangePath, onOpenStep, onToggleCircuitComplete, onLogWeightedPr, saveFailed, onStartWorkout }: PathsViewProps) {
  const { t } = useTranslation(['paths', 'common']);
  const paths = {
    skills: <SkillsPath masteredStepIds={state.masteredStepIds} onOpenStep={onOpenStep} />,
    endurance: <EndurancePath state={state} onToggleComplete={onToggleCircuitComplete} onStartWorkout={onStartWorkout} />,
    weighted: <WeightedPath state={state} onLogRecord={onLogWeightedPr} saveFailed={saveFailed} onStartWorkout={onStartWorkout} />,
  };
  const keys: PathKey[] = ['skills', 'endurance', 'weighted'];

  return (
    <div className="animate-view-in space-y-5 pb-6">
      <div>
        <p className="text-sm font-medium text-muted">{t('subtitle')}</p>
        <h1 className="mt-0.5 font-display text-title font-black text-text">{t('title')}</h1>
      </div>
      <Choices label={t('choose')} options={keys.map((key) => ({ key, label: t(`common:path.${key}`) }))} value={activePath} onChange={onChangePath} />
      {/* Hidden, not removed: what was chosen in a path stays. */}
      {keys.map((key) => (
        <Activity key={key} mode={key === activePath ? 'visible' : 'hidden'}>
          {paths[key]}
        </Activity>
      ))}
    </div>
  );
}
