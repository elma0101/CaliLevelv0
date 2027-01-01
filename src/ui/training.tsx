import { Check } from 'lucide-react';
import { useShrink } from './fit';

const RADIUS = 104;
const LENGTH = 2 * Math.PI * RADIUS;

/** `left`: the part of the time that is left, from 0 to 1. The ring grows with the text. */
export function Timer({ text, label, left }: { text: string; label: string; left: number }) {
  const ref = useShrink(88);
  return (
    <div role="timer" className="relative mx-auto flex aspect-square w-fit max-w-full min-w-60 flex-col items-center justify-center p-8 text-center text-text">
      <svg viewBox="0 0 220 220" aria-hidden="true" className="absolute inset-0 size-full -rotate-90">
        <circle cx="110" cy="110" r={RADIUS} fill="none" strokeWidth="12" className="stroke-control" />
        <circle
          cx="110"
          cy="110"
          r={RADIUS}
          fill="none"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - left)}
          className="stroke-signal transition-all duration-300"
        />
      </svg>
      <div className="relative flex w-full items-center justify-center font-mono text-6xl leading-none font-bold">
        <span ref={ref} className="number shrink-0 whitespace-nowrap">
          {text}
        </span>
      </div>
      <div className="relative mt-1 text-sm font-medium text-muted">{label}</div>
    </div>
  );
}

/** Done: filled, with a check. Now: a thick frame with a dot. To do: a thin frame. */
export function SetMarks({ total, done, current, label }: { total: number; done: number; current?: number; label: string }) {
  return (
    <div role="img" aria-label={label} className="flex gap-1.5">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={`flex h-6 min-w-0 flex-1 items-center justify-center rounded-md ${
            index < done ? 'bg-park-fill text-on-fill' : index === current ? 'border-[3px] border-signal' : 'border border-line-strong'
          }`}
        >
          {index < done ? <Check className="size-4 stroke-[3]" /> : index === current && <span className="size-1.5 rounded-full bg-signal" />}
        </span>
      ))}
    </div>
  );
}
