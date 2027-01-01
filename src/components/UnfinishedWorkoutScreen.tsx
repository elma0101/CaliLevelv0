import { useState } from 'react';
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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const planned = workout.plan.exercises.reduce((sum, ex) => sum + ex.sets, 0);
  const lastSet = new Date(workout.savedAt).toLocaleString('en', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
  const plain =
    'min-h-[52px] w-full rounded-xl border border-neutral-300 bg-white px-4 text-sm font-bold active:scale-[0.98] dark:border-neutral-700 dark:bg-neutral-900';

  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-6 text-neutral-950 dark:text-white">
      <h1 className="font-display text-4xl font-black leading-none">Your workout is not finished</h1>
      <p className="mb-3 text-sm leading-relaxed">
        <strong className="font-semibold">{workout.plan.title}</strong>
        <br />
        {countCompletedSets(workout.records)} of {planned} sets done. Last set: {lastSet}.
      </p>
      <button
        onClick={onContinue}
        className="min-h-[56px] w-full rounded-xl bg-[#E83F0E] px-4 text-base font-bold text-white transition-colors hover:bg-[#CC340A] active:scale-[0.98]"
      >
        Continue
      </button>
      <button onClick={onSave} className={plain}>
        Save the sets I did
      </button>
      <button
        onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
        className={confirmDelete ? `${plain} !border-[#E83F0E] text-[#CC340A] dark:text-[#FF8A66]` : plain}
      >
        {confirmDelete ? 'Tap again to delete these sets' : 'Delete'}
      </button>
    </main>
  );
}
