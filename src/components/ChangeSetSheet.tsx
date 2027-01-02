import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SetRecord, WorkoutExercise } from '../types';
import { BottomSheet, Button, Stepper } from '../ui';

interface SetStepperProps {
  ex: WorkoutExercise;
  set: SetRecord;
  onChange: (change: Partial<SetRecord>) => void;
}

/** The reps or the seconds of a set, and its weight. 0: it was tried, and did not work. */
export function SetSteppers({ ex, set, onChange }: SetStepperProps) {
  const { t } = useTranslation('player');
  const hold = ex.kind === 'hold';
  return (
    <>
      <Stepper
        large
        label={hold ? t('held') : ex.targetText ? t('repsTarget', { target: ex.targetText }) : t('reps')}
        value={set.value}
        text={hold ? t('seconds', { count: set.value }) : undefined}
        min={0}
        max={Infinity}
        decreaseLabel={hold ? t('fewerSeconds') : t('fewerReps')}
        increaseLabel={hold ? t('moreSeconds') : t('moreReps')}
        onChange={(value) => onChange({ value })}
      />
      {ex.kind === 'weighted' && (
        <Stepper
          large
          label={t('load')}
          value={set.loadKg ?? 0}
          text={`+${set.loadKg ?? 0}`}
          step={2.5}
          min={0}
          max={Infinity}
          decreaseLabel={t('lessLoad')}
          increaseLabel={t('moreLoad')}
          onChange={(loadKg) => onChange({ loadKg })}
        />
      )}
    </>
  );
}

interface ChangeSetSheetProps {
  ex: WorkoutExercise;
  /** From 0. */
  index: number;
  set: SetRecord;
  onSave: (change: Partial<SetRecord>) => void;
  onClose: () => void;
}

/** A set that is done. Nothing changes before Save. */
export function ChangeSetSheet({ ex, index, set, onSave, onClose }: ChangeSetSheetProps) {
  const { t } = useTranslation(['player', 'common']);
  const [change, setChange] = useState<Partial<SetRecord>>({});
  return (
    <BottomSheet
      title={t('change.title', { set: index + 1, count: ex.sets })}
      closeLabel={t('common:close')}
      onClose={onClose}
      footer={
        <Button kind="main" className="w-full" onClick={() => onSave(change)}>
          {(change.value ?? set.value) === 0 ? t('notDone') : t('change.save')}
        </Button>
      }
    >
      <p className="text-base">{ex.name}</p>
      <div className="mt-4 space-y-4">
        <SetSteppers ex={ex} set={{ ...set, ...change }} onChange={(next) => setChange((before) => ({ ...before, ...next }))} />
      </div>
    </BottomSheet>
  );
}
