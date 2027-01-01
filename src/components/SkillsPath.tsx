import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SKILL_ROADMAPS, getNextStepForSkill } from '../data/calilevelData';
import type { SkillId } from '../types';
import { Card, Chosen, Label, PictureCard, ProgressBar, Row } from '../ui';
import { RoadmapGuideSection } from './RoadmapContent';

export function SkillsPath({ masteredStepIds, onOpenStep }: { masteredStepIds: string[]; onOpenStep: (stepId: string) => void }) {
  const { t } = useTranslation('paths');
  const [chosenId, setChosenId] = useState<SkillId>('muscle_up');
  const chosen = SKILL_ROADMAPS.find(({ id }) => id === chosenId)!;
  const isMastered = (stepId: string) => masteredStepIds.includes(stepId);
  const next = getNextStepForSkill(chosen, masteredStepIds);

  return (
    <div className="space-y-5">
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 py-1">
        {SKILL_ROADMAPS.map((roadmap) => {
          const done = roadmap.steps.filter(({ id }) => isMastered(id)).length;
          const selected = roadmap === chosen;
          return (
            <PictureCard
              key={roadmap.id}
              src={roadmap.imageUrl}
              alt=""
              className="min-h-36 w-57 shrink-0 snap-start"
              selected={selected}
              onClick={() => setChosenId(roadmap.id)}
              top={
                <span className="flex items-center justify-between gap-2">
                  {t('steps', { done, count: roadmap.steps.length })}
                  {selected && <Chosen className="text-on-photo" />}
                </span>
              }
            >
              <span className="mb-2 block font-display text-heading font-black">{roadmap.shortName}</span>
              <ProgressBar percent={Math.round((done / roadmap.steps.length) * 100)} />
            </PictureCard>
          );
        })}
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-line px-4 py-3.5">
          <h2 className="font-display text-heading font-extrabold">{chosen.name}</h2>
          <p className="mt-1 text-sm text-muted">{t('stepsHint')}</p>
        </div>
        <ol className="divide-y divide-line">
          {chosen.steps.map((step) => {
            const mastered = isMastered(step.id);
            const current = !mastered && step === next;
            return (
              <li key={step.id} className={current ? 'bg-signal-soft' : ''}>
                <Row
                  start={
                    <span
                      className={`flex size-8 items-center justify-center rounded-full font-mono text-sm font-bold ${
                        mastered ? 'bg-park-fill text-on-fill' : current ? 'bg-signal-fill text-on-fill' : 'border border-line-strong text-muted'
                      }`}
                    >
                      {mastered ? <Check className="size-4 stroke-[3]" /> : step.order}
                    </span>
                  }
                  title={step.title}
                  detail={
                    <>
                      {mastered ? <Label tone="park">{t('mastered')}</Label> : current ? <Label tone="signal">{t('current')}</Label> : t('step', { order: step.order })} ·{' '}
                      <span className="whitespace-nowrap">{step.target}</span>
                      <span className="block">{'exercises' in step ? step.exercises.map(({ name }) => name).join(', ') : step.equipment}</span>
                    </>
                  }
                  onClick={() => onOpenStep(step.id)}
                />
              </li>
            );
          })}
        </ol>
      </Card>

      {chosen.guide && <RoadmapGuideSection guide={chosen.guide} />}
    </div>
  );
}
