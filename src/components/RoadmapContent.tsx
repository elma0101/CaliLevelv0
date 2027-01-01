import { AlertTriangle, ChevronDown } from 'lucide-react';
import { ContentStep, RoadmapGuide, StepExercise } from '../types';

export function EasierNote({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p className="mt-2 rounded-xl border border-park px-3 py-2 text-sm leading-snug text-text">
      <strong className="font-semibold">Do the easier version: </strong>
      {text}
    </p>
  );
}

export function SafetyNotes({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="mt-2 flex gap-2 rounded-xl border border-danger px-3 py-2 text-sm leading-snug text-text">
      <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
      <p>
        <strong className="font-semibold">Safety: </strong>
        {items.join(' ')}
      </p>
    </div>
  );
}

function Lines({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h5 className="font-semibold text-text">{title}</h5>
      <ul className="ml-4 list-disc">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function ExerciseCard({ exercise, leftOut = false }: { exercise: StepExercise; leftOut?: boolean }) {
  return (
    <li className="rounded-xl border border-line p-3.5">
      <h4 className="text-base font-bold text-text">{exercise.name}</h4>
      <p className="text-sm">{exercise.amount}</p>
      {leftOut && <p className="mt-1 text-sm font-semibold">Left out today: you did it yesterday.</p>}
      <SafetyNotes items={exercise.safety} />
      <details className="group mt-1">
        <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between text-sm font-semibold text-text">
          How to do it
          <ChevronDown aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-3 pb-1 text-sm leading-snug">
          <p>{exercise.how}</p>
          <Lines title="Cues" items={exercise.cues} />
          <Lines title="Common mistakes" items={exercise.mistakes} />
          <Lines title="Easier" items={[exercise.easier]} />
          <Lines title="Harder" items={[exercise.harder]} />
          <Lines title="Equipment" items={exercise.equipment} />
          {exercise.joints.length > 0 && <Lines title="Joints it loads" items={exercise.joints} />}
        </div>
      </details>
    </li>
  );
}

const TEXT = 'text-sm leading-relaxed text-text';

/** The standard and the exercises of a step. */
export function StepContent({ step, guide, leftOut }: { step: ContentStep; guide?: RoadmapGuide; leftOut: StepExercise[] }) {
  return (
    <div className={`mt-4 space-y-3 border-t border-line pt-4 ${TEXT}`}>
      <p>
        <strong className="font-semibold text-text">To complete it: </strong>
        {step.standard}.
      </p>
      {step.note && <p>{step.note}</p>}
      {guide && <p>{guide.stepRule}</p>}
      <ul className="space-y-2.5">
        {step.exercises.map((exercise) => (
          <ExerciseCard key={exercise.name} exercise={exercise} leftOut={leftOut.includes(exercise)} />
        ))}
      </ul>
      {guide && <p>{guide.painRule}</p>}
    </div>
  );
}

/** What belongs to every session, and the rules. */
export function RoadmapGuideCard({ guide }: { guide: RoadmapGuide }) {
  return (
    <section className={`space-y-4 border-t border-line px-4 py-4 ${TEXT}`}>
      {(
        [
          ['Warm-up', guide.warmUp],
          ['Joint work', guide.jointWork],
        ] as const
      ).map(([title, exercises]) => (
        <div key={title}>
          <h3 className="font-display text-xl font-extrabold text-text">{title}</h3>
          <p className="mb-2">In every session.</p>
          <ul className="space-y-2.5">
            {exercises.map((exercise) => (
              <ExerciseCard key={exercise.name} exercise={exercise} />
            ))}
          </ul>
        </div>
      ))}
      <div>
        <h3 className="font-display text-xl font-extrabold text-text">Rules</h3>
        <ul className="ml-4 list-disc space-y-1">
          <li>{guide.stepRule}</li>
          <li>{guide.setRule}</li>
          <li>{guide.painRule}</li>
        </ul>
      </div>
    </section>
  );
}
