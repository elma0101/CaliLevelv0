import { CircleCheck, Lock, Play } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ENDURANCE_CIRCUITS, IMAGES, buildCircuitWorkout } from '../data/calilevelData';
import { withEasier } from '../data/easier';
import type { AppState, EnduranceCircuit, WorkoutPlan } from '../types';
import { Button, Card, Label, PictureCard, Row, Values } from '../ui';

interface EndurancePathProps {
  state: AppState;
  onToggleComplete: (circuitId: string) => void;
  onStartWorkout: (plan: WorkoutPlan) => void;
}

/** The first circuit that is not done is shown with everything. The others are rows that open. */
export function EndurancePath({ state, onToggleComplete, onStartWorkout }: EndurancePathProps) {
  const { t } = useTranslation(['paths', 'common']);
  const [openId, setOpenId] = useState<string | null>(null);
  const isCleared = ({ id }: EnduranceCircuit) => state.completedCircuitIds.includes(id);
  const isLocked = (circuit: EnduranceCircuit) => circuit.tier === 5 && state.profile.level < 7 && !isCleared(circuit);
  const next = ENDURANCE_CIRCUITS.find((circuit) => !isCleared(circuit));

  const rounds = (circuit: EnduranceCircuit) => t('endurance.rounds', { count: circuit.rounds, minutes: circuit.timeCapMin });

  const status = (circuit: EnduranceCircuit) =>
    isCleared(circuit) ? (
      <Label tone="park">
        <CircleCheck className="me-1 inline size-4 align-[-3px]" />
        {t('endurance.done')}
      </Label>
    ) : isLocked(circuit) ? (
      <Label>
        <Lock className="me-1 inline size-4 align-[-3px]" />
        {t('endurance.locked')}
      </Label>
    ) : undefined;

  const content = (circuit: EnduranceCircuit) => (
    <>
      <Values items={circuit.exercises.map(({ name, amount, unit }) => ({ name, value: <span className="number font-mono">{t(`common:amount.${unit}`, { count: amount })}</span> }))} />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          kind={circuit === next ? 'main' : 'secondary'}
          icon={Play}
          className="min-h-14 min-w-min flex-auto"
          onClick={() => onStartWorkout(withEasier(buildCircuitWorkout(circuit), state.profile))}
        >
          {isLocked(circuit) ? t('endurance.try') : t('endurance.start')}
        </Button>
        <Button className="min-h-14 min-w-min flex-auto" onClick={() => onToggleComplete(circuit.id)}>
          {isCleared(circuit) ? t('endurance.undo') : t('endurance.mark')}
        </Button>
      </div>
    </>
  );

  return (
    <div className="space-y-5">
      <PictureCard
        src={IMAGES.endurancePark}
        alt={t('endurance.picture')}
        className="min-h-44"
        top={t('endurance.cleared', { done: state.completedCircuitIds.length, count: ENDURANCE_CIRCUITS.length })}
      >
        <h2 className="font-display text-heading font-black">{t('endurance.title')}</h2>
      </PictureCard>

      {next && (
        <Card>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <Label tone="park">{next.tierLabel}</Label>
            <span className="text-sm text-muted">{rounds(next)}</span>
          </div>
          <h3 className="mt-1 font-display text-heading font-extrabold">{next.name}</h3>
          {status(next)}
          <div className="mt-2">{content(next)}</div>
        </Card>
      )}

      <section>
        {next && <h2 className="mb-2 font-display text-heading font-extrabold text-text">{t('endurance.others')}</h2>}
        <Card className="divide-y divide-line overflow-hidden">
          {ENDURANCE_CIRCUITS.filter((circuit) => circuit !== next).map((circuit) => (
            <Row
              key={circuit.id}
              title={circuit.name}
              detail={
                <>
                  <Label tone="park">{circuit.tierLabel}</Label>
                  <span className="block">{rounds(circuit)}</span>
                </>
              }
              end={status(circuit)}
              open={openId === circuit.id}
              onClick={() => setOpenId(openId === circuit.id ? null : circuit.id)}
            >
              {content(circuit)}
            </Row>
          ))}
        </Card>
      </section>
    </div>
  );
}
