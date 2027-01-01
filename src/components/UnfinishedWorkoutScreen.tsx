import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WorkoutProgress } from '../types';
import { countCompletedSets } from '../utils/workout';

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
  const planned = workout.plan.exercises.reduce((sum, ex) => sum + ex.sets, 0);
  const lastSet = new Date(workout.savedAt).toLocaleString(i18n.language, { weekday: 'long', hour: '2-digit', minute: '2-digit' });
  const plain =
    'min-h-[52px] w-full rounded-xl border border-line-strong bg-card px-4 text-sm font-bold active:scale-[0.98]';

  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-6 text-text">
      <h1 className="font-display text-4xl font-black leading-none">{t('unfinished.title')}</h1>
      <p className="mb-3 text-sm leading-relaxed">
        <strong className="font-semibold">{workout.plan.title}</strong>
        <br />
        {t('unfinished.sets', { done: countCompletedSets(workout.records), count: planned, when: lastSet })}
      </p>
      <button
        onClick={onContinue}
        className="min-h-[56px] w-full rounded-xl bg-signal-fill px-4 text-base font-bold text-on-fill transition-colors active:scale-[0.98]"
      >
        {t('unfinished.continue')}
      </button>
      <button onClick={onSave} className={plain}>
        {t('unfinished.save')}
      </button>
      <button
        onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
        className={confirmDelete ? `${plain} !border-danger text-danger` : plain}
      >
        {confirmDelete ? t('unfinished.deleteSure') : t('unfinished.delete')}
      </button>
    </main>
  );
}
