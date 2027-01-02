import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { atLeast, checkPlan, HURT_LEVEL, JOINTS, NO_PAIN, type CheckedPlan } from '../data/pain';
import type { HurtToday, Joint, PainAnswers, PainLevel, WorkoutPlan } from '../types';
import { ActionBar, Button, Card, Choices, IconButton, TopBar } from '../ui';
import { useJustAppeared } from '../utils/clock';
import { useBack } from '../utils/native';

const LEVELS = ['0', '1', '2', '3'] as const;
const SCREEN = 'app-width fixed inset-0 z-50 flex flex-col bg-page text-text';
const MAIN = 'flex-1 space-y-5 overflow-y-auto px-4 py-5';
const MAIN_BUTTON = 'min-h-16 w-full text-lg';

function Warning({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2 rounded-xl border border-danger bg-card p-4 text-base leading-snug">
      <AlertTriangle aria-hidden="true" className="mt-px size-5 shrink-0 text-danger" />
      <p>{children}</p>
    </div>
  );
}

interface ChangesProps {
  checked: CheckedPlan;
  pain: PainAnswers;
  nothingLeft: string;
  /** Instead of the answer: this joint hurt in a workout. */
  reason: (joint: Joint) => string | undefined;
  /** Why an exercise that hurt is left out. */
  ended: string;
}

/** What the rules change, and why. */
function Changes({ checked, pain, nothingLeft, reason, ended }: ChangesProps) {
  const { t } = useTranslation('pain');
  const left = checked.plan.exercises;
  const same = left.filter((exercise) => exercise.normalSets === undefined);
  return (
    <>
      {JOINTS.filter((joint) => pain[joint] === 3).map((joint) => (
        <Warning key={joint}>
          <strong className="font-semibold">{t(`joint.${joint}`)}</strong>
          <br />
          {t('doctor')}
        </Warning>
      ))}
      {left.length === 0 && <p className="text-base font-semibold">{nothingLeft}</p>}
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
                  {kind === 'ended'
                    ? ended
                    : joints.map((joint) => t('changes.why', { joint: t(`joint.${joint}`), level: reason(joint) ?? t(`level.${LEVELS[pain[joint]]!}`) })).join(' · ')}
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
  );
}

interface PainCheckScreenProps {
  plan: WorkoutPlan;
  /** In a workout earlier today. */
  hurt: HurtToday;
  onStart: (plan: WorkoutPlan, pain: PainAnswers) => void;
  onBack: () => void;
}

/** Before every workout. One tap when nothing hurts. */
export function PainCheckScreen({ plan, hurt, onStart, onBack }: PainCheckScreenProps) {
  const { t } = useTranslation(['pain', 'common']);
  const [stage, setStage] = useState<'question' | 'where' | 'changes' | 'stop'>(hurt.elsewhere ? 'stop' : 'question');
  const [asked, setAsked] = useState(false);
  const [answers, setAnswers] = useState<PainAnswers>(NO_PAIN);
  const pain = atLeast(answers, hurt.joints);
  const checked = checkPlan(plan, pain, hurt.ended);

  const back = () => {
    if (stage === 'question' || stage === 'stop') onBack();
    else if (stage === 'changes' && asked) setStage('where');
    else {
      setAnswers(NO_PAIN);
      setAsked(false);
      setStage('question');
    }
  };
  useBack(true, back);

  // The button that opened this screen was under the same finger.
  const justAppeared = useJustAppeared(stage);
  const press = (action: () => void) => ({ 'aria-disabled': justAppeared, onClick: () => !justAppeared && action() });

  const startOrShow = () => {
    if (JOINTS.every((joint) => pain[joint] === 0) && checked.changes.length === 0) onStart(plan, NO_PAIN);
    else setStage('changes');
  };

  const title = { question: t('question'), where: t('where'), changes: t('changes.title'), stop: t('changes.title') }[stage];

  return (
    <div className={SCREEN}>
      <TopBar start={<IconButton icon={ArrowLeft} label={t('common:back')} onClick={back} className="-ms-3 rtl:-scale-x-100" />} />
      <main key={stage} className={MAIN}>
        <h1 className="font-display text-title font-black">{title}</h1>
        {stage === 'stop' && <Warning>{t('stop')}</Warning>}
        {stage === 'where' &&
          JOINTS.map((joint) => (
            <div key={joint}>
              <h2 className="mb-2 text-lg font-bold">{t(`joint.${joint}`)}</h2>
              <Choices
                label={t(`joint.${joint}`)}
                options={LEVELS.map((key) => ({ key, label: t(`level.${key}`), disabled: hurt.joints.includes(joint) && Number(key) < HURT_LEVEL }))}
                value={LEVELS[pain[joint]]}
                onChange={(key) => setAnswers((before) => ({ ...before, [joint]: Number(key) as PainLevel }))}
              />
              {hurt.joints.includes(joint) && <p className="mt-1 text-base text-muted">{t('changes.ended')}</p>}
            </div>
          ))}
        {stage === 'changes' && (
          <Changes
            checked={checked}
            pain={pain}
            nothingLeft={t('changes.nothingLeft')}
            ended={t('changes.ended')}
            reason={(joint) => (hurt.joints.includes(joint) && answers[joint] < HURT_LEVEL ? t('changes.ended') : undefined)}
          />
        )}
      </main>
      <ActionBar>
        {stage === 'question' && (
          <div className="grid gap-3">
            <Button kind="main" className={MAIN_BUTTON} {...press(startOrShow)}>
              {t('nothing')}
            </Button>
            <Button
              className="min-h-14 w-full text-lg"
              {...press(() => {
                setAsked(true);
                setStage('where');
              })}
            >
              {t('something')}
            </Button>
          </div>
        )}
        {stage === 'where' && (
          <Button kind="main" className={MAIN_BUTTON} {...press(startOrShow)}>
            {t('continue')}
          </Button>
        )}
        {stage === 'changes' && checked.plan.exercises.length > 0 && (
          <Button kind="main" className={MAIN_BUTTON} {...press(() => onStart(checked.plan, pain))}>
            {t('start')}
          </Button>
        )}
        {(stage === 'stop' || (stage === 'changes' && checked.plan.exercises.length === 0)) && (
          <Button className={MAIN_BUTTON} {...press(onBack)}>
            {t('common:back')}
          </Button>
        )}
      </ActionBar>
    </div>
  );
}

interface HurtScreenProps {
  /** Without a joint, it hurts somewhere else, and the workout ended. */
  hurt: { joint: Joint; checked: CheckedPlan } | { joint: null };
  pain: PainAnswers;
  /** In the first moment, a tap was meant for what was there before. */
  waiting: boolean;
  onContinue: () => void;
}

/** After "It hurts" in a workout: what is left of it. Everything is saved already. */
export function HurtScreen({ hurt, pain, waiting, onContinue }: HurtScreenProps) {
  const { t } = useTranslation('pain');
  const next = () => !waiting && onContinue();
  useBack(true, next);
  return (
    <div className={SCREEN}>
      <main className={`pt-safe ${MAIN}`}>
        <h1 className="mt-5 font-display text-title font-black">{t('changes.title')}</h1>
        {hurt.joint === null ? (
          <Warning>{t('stop')}</Warning>
        ) : (
          <Changes checked={hurt.checked} pain={pain} nothingLeft={t('changes.nothingMore')} ended={t('changes.now')} reason={(joint) => (joint === hurt.joint ? t('changes.now') : undefined)} />
        )}
      </main>
      <ActionBar>
        <Button kind="main" className={MAIN_BUTTON} aria-disabled={waiting} onClick={next}>
          {t('continue')}
        </Button>
      </ActionBar>
    </div>
  );
}
