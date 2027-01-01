import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '../i18n/format';
import type { LocalChallenge, PathKey } from '../types';
import { BottomSheet, Button, Card, Choices, IconButton, Label, ProgressBar, TextField, type Tone } from '../ui';

/** Saved with every goal, in English. On the screen it is translated. */
const PERSONAL = 'Personal target';
const TONE: Record<PathKey, Tone> = { skills: 'signal', endurance: 'park', weighted: 'iron' };

export interface GoalActions {
  onAddGoal: (goal: Omit<LocalChallenge, 'id'>) => void;
  onCountGoal: (id: string, delta: number) => void;
  onRemoveGoal: (id: string) => void;
}

export function Goals({ goals, onAddGoal, onCountGoal, onRemoveGoal }: GoalActions & { goals: LocalChallenge[] }) {
  const { t } = useTranslation(['progress', 'common']);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<LocalChallenge | null>(null);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-4 py-3">
        <h2 className="font-display text-heading font-extrabold">{t('goals.title')}</h2>
        <Button icon={Plus} onClick={() => setAdding(true)}>
          {t('goals.new')}
        </Button>
      </div>
      {goals.length === 0 && <p className="p-4 text-base text-muted">{t('goals.none')}</p>}
      <ul className="divide-y divide-line">
        {goals.map((goal) => (
          <Goal key={goal.id} goal={goal} onCount={(delta) => onCountGoal(goal.id, delta)} onRemove={() => setRemoving(goal)} />
        ))}
      </ul>

      {adding && (
        <NewGoalSheet
          onClose={() => setAdding(false)}
          onAdd={(goal) => {
            setAdding(false);
            onAddGoal(goal);
          }}
        />
      )}
      {removing && (
        <BottomSheet title={t('goals.removeTitle')} closeLabel={t('common:close')} onClose={() => setRemoving(null)}>
          <p className="text-base wrap-anywhere">{t('goals.removeText', { title: removing.title })}</p>
          <div className="mt-5 grid gap-3">
            <Button
              kind="danger"
              onClick={() => {
                setRemoving(null);
                onRemoveGoal(removing.id);
              }}
            >
              {t('goals.removeYes')}
            </Button>
            <Button onClick={() => setRemoving(null)}>{t('common:cancel')}</Button>
          </div>
        </BottomSheet>
      )}
    </Card>
  );
}

function Goal({ goal, onCount, onRemove }: { goal: LocalChallenge; onCount: (delta: number) => void; onRemove: () => void }) {
  const { t, i18n } = useTranslation(['progress', 'common']);
  const { title, currentValue: current, targetValue: target, unit, path, deadlineLabel } = goal;
  const step = target >= 40 ? 5 : 1;
  const done = current >= target;
  return (
    <li className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">
            <Label tone={TONE[path]}>{t(`common:path.${path}`)}</Label> · {deadlineLabel === PERSONAL ? t('goals.personal') : deadlineLabel}
            {done && (
              <>
                {' · '}
                <span className="font-semibold text-text">{t('goals.done')}</span>
              </>
            )}
          </p>
          <h3 className="mt-0.5 text-base leading-snug font-semibold wrap-anywhere">{title}</h3>
        </div>
        <IconButton icon={Trash2} label={t('goals.remove', { title })} onClick={onRemove} className="-me-3 -mt-2" />
      </div>
      <ProgressBar percent={Math.min(100, Math.round((current / target) * 100))} tone={TONE[path]} />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="min-w-0 flex-auto text-base font-semibold wrap-anywhere">
            <span className="number">
              {formatNumber(current, i18n.language)} / {formatNumber(target, i18n.language)}
            </span>{' '}
            {unit}
          </span>
        <span className="flex gap-2">
          <Button disabled={current <= 0} onClick={() => onCount(-step)} aria-label={t('goals.less', { title, count: step })} className="w-16">
            <span className="number">−{step}</span>
          </Button>
          <Button disabled={done} onClick={() => onCount(step)} aria-label={t('goals.more', { title, count: step })} className="w-16">
            <span className="number">+{step}</span>
          </Button>
        </span>
      </div>
    </li>
  );
}

function NewGoalSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (goal: Omit<LocalChallenge, 'id'>) => void }) {
  const { t } = useTranslation(['progress', 'common']);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('50');
  const [unit, setUnit] = useState('reps');
  const [path, setPath] = useState<PathKey>('endurance');
  /** Nobody is told about a mistake before they are ready. */
  const [tried, setTried] = useState(false);
  const number = Number(target);
  const targetRight = Number.isInteger(number) && number >= 1;

  const add = () => {
    setTried(true);
    if (!title.trim() || !targetRight) return;
    onAdd({ title: title.trim(), targetValue: number, currentValue: 0, unit: unit.trim() || 'reps', deadlineLabel: PERSONAL, path });
  };

  return (
    <BottomSheet
      title={t('goals.new')}
      closeLabel={t('common:close')}
      onClose={onClose}
      footer={
        <Button kind="main" type="submit" form="new-goal" className="w-full">
          {t('goals.add')}
        </Button>
      }
    >
      <form
        id="new-goal"
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <TextField
          label={t('goals.name')}
          hint={t('goals.nameExample')}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          error={tried && !title.trim() ? t('goals.nameMissing') : undefined}
        />
        <TextField
          label={t('goals.target')}
          type="number"
          inputMode="numeric"
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          error={tried && !targetRight ? t('goals.targetWrong') : undefined}
        />
        <TextField label={t('goals.unit')} value={unit} onChange={(event) => setUnit(event.target.value)} />
        <div>
          <p className="mb-1 text-base font-semibold">{t('goals.path')}</p>
          <Choices
            label={t('goals.path')}
            options={(['skills', 'endurance', 'weighted'] as const).map((key) => ({ key, label: t(`common:path.${key}`) }))}
            value={path}
            onChange={setPath}
          />
        </div>
      </form>
    </BottomSheet>
  );
}
