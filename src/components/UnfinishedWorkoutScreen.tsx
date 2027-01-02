import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkoutProgress } from '../types';
import { Button } from '../ui';
import { countCompletedSets, countPlannedSets } from '../utils/workout';

interface UnfinishedWorkoutScreenProps {
  workout: WorkoutProgress;
  onContinue: () => void;
  onSave: () => void;
  onDelete: () => void;
}

/** Instead of the app, when it was closed during a workout: the next workout would replace this one. */
export function UnfinishedWorkoutScreen({ workout, onContinue, onSave, onDelete }: UnfinishedWorkoutScreenProps) {
  const { t, i18n } = useTranslation('player');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const planned = countPlannedSets(workout.plan, workout.records, workout.pain?.ended);
  const lastSet = new Date(workout.savedAt).toLocaleString(i18n.language, { weekday: 'long', hour: '2-digit', minute: '2-digit' });

  return (
    <main className="pt-safe pb-safe app-width flex min-h-dvh flex-col justify-center gap-3 px-4 text-text">
      <h1 className="mt-4 font-display text-title font-black">{t('unfinished.title')}</h1>
      <p className="mb-3 text-base leading-relaxed">
        <strong className="font-semibold">{workout.plan.title}</strong>
        <br />
        {t('unfinished.sets', { done: countCompletedSets(workout.records), count: planned, when: lastSet })}
      </p>
      <Button kind="main" className="min-h-16 text-lg" onClick={onContinue}>
        {t('unfinished.continue')}
      </Button>
      <Button className="min-h-14" onClick={onSave}>
        {t('unfinished.save')}
      </Button>
      <Button kind={confirmDelete ? 'danger' : 'secondary'} className="min-h-14" onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}>
        {confirmDelete ? t('unfinished.deleteSure') : t('unfinished.delete')}
      </Button>
    </main>
  );
}
