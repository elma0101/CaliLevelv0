import { Check, Play } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WEIGHTED_PROGRAMS, computeEstimated1Rm, getAdded1Rm, getBestPr } from '../data/calilevelData';
import { FIRST_LOAD_KG, getWorkingLoad } from '../data/workingLoad';
import type { AppState, LiftId, WorkoutPlan } from '../types';
import { Button, Card, Chosen, Label, PictureCard, Row, Stepper, Values } from '../ui';

/** `pct`: the part of a one-rep maximum, when the load comes from a record. */
const SCHEMES = {
  strength: { label: 'Strength 5×5', pct: 0.78, sets: 5, reps: 5, rest: 180 },
  volume: { label: 'Volume 4×8', pct: 0.65, sets: 4, reps: 8, rest: 120 },
  peak: { label: 'Peak 4×3', pct: 0.86, sets: 4, reps: 3, rest: 210 },
};

const SCHEME_KEYS = Object.keys(SCHEMES) as (keyof typeof SCHEMES)[];

interface WeightedPathProps {
  state: AppState;
  onLogRecord: (lift: LiftId, addedKg: number, reps: number) => void;
  saveFailed: boolean;
  onStartWorkout: (plan: WorkoutPlan) => void;
}

export function WeightedPath({ state, onLogRecord, saveFailed, onStartWorkout }: WeightedPathProps) {
  const { t } = useTranslation(['paths', 'common']);
  const { bodyweightKg } = state.profile;
  const [lift, setLift] = useState<LiftId>('pullup');
  const [loadKg, setLoadKg] = useState<number>(FIRST_LOAD_KG);
  const [reps, setReps] = useState(5);
  const [logged, setLogged] = useState<string | null>(null);
  const program = WEIGHTED_PROGRAMS[lift];
  const best = getBestPr(state.weightedPrs, lift, bodyweightKg);
  const maxKg = getAdded1Rm(loadKg, reps, bodyweightKg);

  const logRecord = () => {
    onLogRecord(lift, loadKg, reps);
    setLogged(t('weighted.logged', { kg: loadKg, reps, lift: t(`common:lift.${lift}`) }));
    setTimeout(() => setLogged(null), 2600);
  };

  const schemeLoad = (scheme: keyof typeof SCHEMES) => getWorkingLoad(state, lift, SCHEMES[scheme].reps, SCHEMES[scheme].pct);

  const startWeightedBlock = (scheme: keyof typeof SCHEMES) => {
    const config = SCHEMES[scheme];
    const liftName = WEIGHTED_PROGRAMS[lift].name;

    onStartWorkout({
      id: `weighted-${lift}-${scheme}`,
      title: `${liftName} · ${config.label}`,
      subtitle: 'Do every rep, and the load goes up next time.',
      focus: 'weighted',
      estimatedMin: scheme === 'volume' ? 22 : 28,
      xpReward: 95,
      exercises: [
        {
          id: `w-${lift}-${scheme}`,
          name: liftName,
          path: 'weighted',
          kind: 'weighted',
          sets: config.sets,
          targetValue: config.reps,
          lift,
          targetLoadKg: schemeLoad(scheme),
          restSec: config.rest,
          cue:
            lift === 'pullup'
              ? 'Pause dead hang every rep. Drive elbows down cleanly.'
              : 'Drop smoothly below 90°, press fast to hard lockout.',
        },
      ],
    });
  };

  const number = (text: string) => <span className="number font-mono">{text}</span>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        {(['pullup', 'dip'] as const).map((key) => {
          const record = getBestPr(state.weightedPrs, key, bodyweightKg);
          return (
            <div key={key} className="flex min-w-min flex-1 basis-[40%]">
              <Card
                selected={key === lift}
                onClick={() => {
                  setLift(key);
                  setLoadKg(Math.max(FIRST_LOAD_KG, Math.round(record.addedKg)));
                }}
              >
                <span className="flex min-h-5 items-center justify-between gap-2">
                  <Label tone="iron">{t(`common:lift.${key}`)}</Label>
                  {key === lift && <Chosen />}
                </span>
                <span className="mt-1 block font-display text-3xl leading-none font-black">
                  <span className="number">{t('common:load', { kg: record.addedKg })}</span>
                </span>
                <span className="mt-1.5 block text-sm text-muted">{t('weighted.max', { kg: record.est1RmAdded })}</span>
              </Card>
            </div>
          );
        })}
      </div>

      <Card>
        <h2 className="font-display text-heading font-extrabold">{t('weighted.calculator', { lift: program.name })}</h2>
        <p className="mt-1 text-sm text-muted">{t('weighted.bodyweight', { kg: bodyweightKg })}</p>
        <div className="mt-4 space-y-4">
          <Stepper
            label={t('weighted.load')}
            text={t('common:load', { kg: loadKg })}
            value={loadKg}
            step={2.5}
            min={0}
            max={120}
            decreaseLabel={t('weighted.lessLoad')}
            increaseLabel={t('weighted.moreLoad')}
            onChange={setLoadKg}
          />
          <Stepper
            label={t('weighted.reps')}
            value={reps}
            min={1}
            max={20}
            decreaseLabel={t('weighted.fewerReps')}
            increaseLabel={t('weighted.moreReps')}
            onChange={setReps}
          />
        </div>
        <div className="mt-3">
          <Values
            items={[
              { name: t('weighted.addedMax'), value: number(t('common:load', { kg: maxKg })) },
              { name: t('weighted.total'), value: number(t('weighted.totalKg', { kg: computeEstimated1Rm(loadKg, reps, bodyweightKg) })) },
              { name: t('weighted.ratio'), value: number(t('weighted.percent', { percent: Math.round((maxKg / bodyweightKg) * 100) })) },
            ]}
          />
        </div>
        <Button kind="main" className="mt-2 w-full" onClick={logRecord}>
          {t('weighted.log', { kg: loadKg, reps })}
        </Button>
        {logged && !saveFailed && <p className="mt-2 text-center text-sm font-semibold text-park">{logged}</p>}
      </Card>

      <Card className="overflow-hidden">
        <h2 className="border-b border-line px-4 py-3.5 font-display text-heading font-extrabold">{t('weighted.workouts')}</h2>
        <div className="divide-y divide-line">
          {SCHEME_KEYS.map((key) => (
            <Row
              key={key}
              title={SCHEMES[key].label}
              detail={
                <>
                  {t('weighted.restMinutes', { count: SCHEMES[key].rest / 60 })} ·{' '}
                  <span className="number font-mono font-semibold whitespace-nowrap text-text">{t('common:load', { kg: schemeLoad(key) })}</span>
                </>
              }
              end={
                <Button icon={Play} aria-label={t('weighted.startOne', { title: SCHEMES[key].label })} onClick={() => startWeightedBlock(key)}>
                  {t('weighted.start')}
                </Button>
              }
            />
          ))}
        </div>
      </Card>

      <PictureCard src={program.imageUrl} alt={program.name} className="min-h-44">
        <h2 className="text-sm font-semibold">{t('weighted.standards', { kg: bodyweightKg })}</h2>
        <dl className="mt-2 flex flex-wrap gap-2">
          {program.benchmarkRatios.map(({ label, ratio }) => {
            const targetKg = Math.round(bodyweightKg * ratio);
            const reached = best.est1RmAdded >= targetKg;
            return (
              <div key={label} className={`min-w-min flex-1 basis-[20%] border-t-2 pt-1.5 ${reached ? 'border-on-photo-park' : 'border-on-photo/30'}`}>
                <dt className="flex items-center gap-1 text-sm">
                  {label}
                  {reached && <Check role="img" aria-label={t('weighted.reached')} className="size-4 shrink-0 stroke-[3] text-on-photo-park" />}
                </dt>
                <dd className="font-mono text-sm font-bold whitespace-nowrap">
                  <span className="number">{t('common:load', { kg: targetKg })}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      </PictureCard>
    </div>
  );
}
