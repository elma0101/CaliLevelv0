import { AlertTriangle, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RoadmapGuide, StepExercise } from '../types';
import { Card } from '../ui';

export function EasierNote({ text }: { text?: string }) {
  const { t } = useTranslation();
  if (!text) return null;
  return (
    <p className="mt-2 rounded-xl border border-park px-3 py-2 text-base leading-snug text-text">
      <strong className="font-semibold">{t('easier')} </strong>
      {text}
    </p>
  );
}

export function SafetyNotes({ items }: { items?: string[] }) {
  const { t } = useTranslation();
  if (!items?.length) return null;
  return (
    <div className="mt-2 flex gap-2 rounded-xl border border-danger px-3 py-2 text-base leading-snug text-text">
      <AlertTriangle aria-hidden="true" className="mt-px size-5 shrink-0 text-danger" />
      <p>
        <strong className="font-semibold">{t('safety')} </strong>
        {items.join(' ')}
      </p>
    </div>
  );
}

function Lines({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4 className="font-semibold">{title}</h4>
      <ul className="ms-5 list-disc">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/** Its warnings are always visible, and before the instructions. */
export function ExerciseCard({ exercise, leftOut = false }: { exercise: StepExercise; leftOut?: boolean }) {
  const { t } = useTranslation('paths');
  return (
    <li>
      <Card className="px-4 pt-4 pb-1">
        <h3 className="text-lg leading-snug font-bold">{exercise.name}</h3>
        <p className="text-base text-muted">{exercise.amount}</p>
        {leftOut && <p className="mt-1 text-base font-semibold">{t('content.leftOut')}</p>}
        <SafetyNotes items={exercise.safety} />
        <details className="group mt-1">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-base font-semibold">
            {t('content.how')}
            <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-3 pb-3 text-base leading-relaxed">
            <p>{exercise.how}</p>
            <Lines title={t('content.cues')} items={exercise.cues} />
            <Lines title={t('content.mistakes')} items={exercise.mistakes} />
            <Lines title={t('content.easier')} items={[exercise.easier]} />
            <Lines title={t('content.harder')} items={[exercise.harder]} />
            <Lines title={t('content.equipment')} items={exercise.equipment} />
            {exercise.joints.length > 0 && <Lines title={t('content.joints')} items={exercise.joints} />}
          </div>
        </details>
      </Card>
    </li>
  );
}

/** What belongs to every workout of a roadmap, and its rules. */
export function RoadmapGuideSection({ guide }: { guide: RoadmapGuide }) {
  const { t } = useTranslation('paths');
  return (
    <div className="space-y-5 text-base leading-relaxed text-text">
      <section>
        <h2 className="font-display text-heading font-extrabold">{t('content.rules')}</h2>
        <SafetyNotes items={[guide.painRule]} />
        <ul className="ms-5 mt-2 list-disc space-y-1">
          <li>{guide.stepRule}</li>
          <li>{guide.setRule}</li>
        </ul>
      </section>
      {(
        [
          [t('content.warmUp'), guide.warmUp],
          [t('content.jointWork'), guide.jointWork],
        ] as const
      ).map(([title, exercises]) => (
        <section key={title}>
          <h2 className="font-display text-heading font-extrabold">{title}</h2>
          <p className="mb-2 text-muted">{t('content.every')}</p>
          <ul className="space-y-3">
            {exercises.map((exercise) => (
              <ExerciseCard key={exercise.name} exercise={exercise} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
