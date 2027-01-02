import { Check, X } from 'lucide-react';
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

const DONE = 'bg-park-fill text-on-fill';

interface SetMarksProps {
  total: number;
  done: number;
  current?: number;
  /** It was tried, and did not work. */
  failed?: (index: number) => boolean;
  label: string;
  /** With it, each set that is done is a button. */
  onOpen?: (index: number) => void;
  /** For screen readers: what this button does. */
  openLabel?: (index: number) => string;
}

const TRIED = 'border border-line-strong bg-control text-text';

/** Done: filled, with a check. Tried: a cross. Now: a thick frame with a dot. To do: a thin frame. */
export function SetMarks({ total, done, current, failed, label, onOpen, openLabel }: SetMarksProps) {
  if (onOpen) {
    return (
      <div role="group" aria-label={label} className="flex flex-wrap">
        {Array.from({ length: total }, (_, index) =>
          index < done ? (
            <button key={index} type="button" aria-label={openLabel?.(index)} onClick={() => onOpen(index)} className="flex min-h-12 min-w-12 flex-1 items-center rounded-md px-0.75 pressed:bg-control">
              <span className={`flex h-7 flex-1 items-center justify-center rounded-md ${failed?.(index) ? TRIED : DONE}`}>
                {failed?.(index) ? <X className="size-4 stroke-[3]" /> : <Check className="size-4 stroke-[3]" />}
              </span>
            </button>
          ) : (
            <span key={index} className="flex min-h-12 min-w-12 flex-1 items-center px-0.75">
              <span className={`flex h-7 flex-1 items-center justify-center rounded-md ${index === current ? 'border-[3px] border-signal' : 'border border-line-strong'}`}>
                {index === current && <span className="size-1.5 rounded-full bg-signal" />}
              </span>
            </span>
          ),
        )}
      </div>
    );
  }
  return (
    <div role="img" aria-label={label} className="flex gap-1.5">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={`flex h-6 min-w-0 flex-1 items-center justify-center rounded-md ${
            index < done ? DONE : index === current ? 'border-[3px] border-signal' : 'border border-line-strong'
          }`}
        >
          {index < done ? <Check className="size-4 stroke-[3]" /> : index === current && <span className="size-1.5 rounded-full bg-signal" />}
        </span>
      ))}
    </div>
  );
}
