import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { checkPlan, JOINTS, NO_PAIN } from '../data/pain';
import type { PainAnswers, PainLevel, WorkoutPlan } from '../types';
import { ActionBar, Button, Card, Choices, IconButton, TopBar } from '../ui';
import { useJustAppeared } from '../utils/clock';
import { useBack } from '../utils/native';

interface PainCheckScreenProps {
  plan: WorkoutPlan;
  /** The ids of the exercises that hurt in a workout earlier today. */
  ended: string[];
  onStart: (plan: WorkoutPlan, pain: PainAnswers) => void;
  onBack: () => void;
}

const LEVELS = ['0', '1', '2', '3'] as const;

/** Before every workout. One tap when nothing hurts. */
export function PainCheckScreen({ plan, ended, onStart, onBack }: PainCheckScreenProps) {
  const { t } = useTranslation(['pain', 'common']);
  const [stage, setStage] = useState<'question' | 'where' | 'changes'>('question');
  const [pain, setPain] = useState<PainAnswers>(NO_PAIN);
  const hurts = JOINTS.some((joint) => pain[joint] > 0);
  const checked = checkPlan(plan, pain, ended);

  const back = () => {
    if (stage === 'question') onBack();
    else if (stage === 'changes' && hurts) setStage('where');
    else {
      setPain(NO_PAIN);
      setStage('question');
    }
  };
  useBack(true, back);

  // The button that opened this screen was under the same finger.
  const justAppeared = useJustAppeared(stage);
  const press = (action: () => void) => ({ 'aria-disabled': justAppeared, onClick: () => !justAppeared && action() });

  const startOrShow = () => {
    if (!hurts && checked.changes.length === 0) onStart(plan, NO_PAIN);
    else setStage('changes');
  };

  const title = { question: t('question'), where: t('where'), changes: t('changes.title') }[stage];
  const left = checked.plan.exercises;
  const same = left.filter((exercise) => exercise.normalSets === undefined);

  return (
    <div className="app-width fixed inset-0 z-50 flex flex-col bg-page text-text">
      <TopBar start={<IconButton icon={ArrowLeft} label={t('common:back')} onClick={back} className="-ms-3 rtl:-scale-x-100" />} />
      <main key={stage} className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
        <h1 className="font-display text-title font-black">{title}</h1>
        {stage === 'where' &&
          JOINTS.map((joint) => (
            <div key={joint}>
              <h2 className="mb-2 text-lg font-bold">{t(`joint.${joint}`)}</h2>
              <Choices
                label={t(`joint.${joint}`)}
                options={LEVELS.map((key) => ({ key, label: t(`level.${key}`) }))}
                value={LEVELS[pain[joint]]}
                onChange={(key) => setPain((before) => ({ ...before, [joint]: Number(key) as PainLevel }))}
              />
            </div>
          ))}
        {stage === 'changes' && (
          <>
            {JOINTS.filter((joint) => pain[joint] === 3).map((joint) => (
              <div key={joint} className="flex gap-2 rounded-xl border border-danger bg-card p-4 text-base leading-snug">
                <AlertTriangle aria-hidden="true" className="mt-px size-5 shrink-0 text-danger" />
                <p>
                  <strong className="font-semibold">{t(`joint.${joint}`)}</strong>
                  <br />
                  {t('doctor')}
                </p>
              </div>
            ))}
            {left.length === 0 && <p className="text-base font-semibold">{t('changes.nothingLeft')}</p>}
            {checked.changes.length === 0 ? (
              <p className="text-base">{t('changes.none')}</p>
            ) : (
              <Card className="px-4 py-1">
                <ul className="divide-y divide-line">
                  {checked.changes.map(({ exercise, kind, joints }) => (
                    <li key={exercise.id} className="py-3 text-base leading-snug">
                      <h2 className="font-bold">{exercise.name}</h2>
                      <p>{kind === 'fewer' ? t('changes.fewer', { sets: exercise.sets - 1, before: exercise.sets }) : t('changes.leftOut')}</p>
                      <p className="text-muted">
                        {kind === 'ended' ? t('changes.ended') : joints.map((joint) => t('changes.why', { joint: t(`joint.${joint}`), level: t(`level.${LEVELS[pain[joint]]!}`) })).join(' · ')}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {checked.unlisted && <p className="text-base text-muted">{t('changes.unlisted')}</p>}
            {checked.changes.length > 0 && same.length > 0 && (
              <div className="text-base">
                <h2 className="font-bold">{t('changes.same')}</h2>
                <ul className="mt-1 text-muted">
                  {same.map((exercise) => (
                    <li key={exercise.id}>{exercise.name}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </main>
      <ActionBar>
        {stage === 'question' && (
          <div className="grid gap-3">
            <Button kind="main" className="min-h-16 w-full text-lg" {...press(startOrShow)}>
              {t('nothing')}
            </Button>
            <Button className="min-h-14 w-full text-lg" {...press(() => setStage('where'))}>
              {t('something')}
            </Button>
          </div>
        )}
        {stage === 'where' && (
          <Button kind="main" className="min-h-16 w-full text-lg" {...press(startOrShow)}>
            {t('continue')}
          </Button>
        )}
        {stage === 'changes' &&
          (left.length > 0 ? (
            <Button kind="main" className="min-h-16 w-full text-lg" {...press(() => onStart(checked.plan, pain))}>
              {t('start')}
            </Button>
          ) : (
            <Button className="min-h-16 w-full text-lg" {...press(onBack)}>
              {t('common:back')}
            </Button>
          ))}
      </ActionBar>
    </div>
  );
}
