import { AlertTriangle, Check, Minus, Plus } from 'lucide-react';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { IconButton } from './actions';
import { useListWhenNarrow, useShrink } from './fit';

interface ChoicesProps<T extends string> {
  /** What is chosen here, for screen readers. */
  label: string;
  options: { key: T; label: string; disabled?: boolean }[];
  value: T | undefined;
  onChange: (key: T) => void;
}

/** 2 to 4 choices, next to each other. When the words do not fit, it is a list. */
export function Choices<T extends string>({ label, options, value, onChange }: ChoicesProps<T>) {
  const ref = useListWhenNarrow();
  return (
    <div ref={ref} role="group" aria-label={label} className="group/choices flex gap-1 rounded-xl bg-control p-1 data-[list=true]:flex-col">
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <button
            key={option.key}
            type="button"
            aria-pressed={selected}
            disabled={option.disabled}
            onClick={() => onChange(option.key)}
            className={`flex min-h-12 min-w-12 shrink-0 grow flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-center text-sm leading-tight font-semibold whitespace-nowrap transition group-data-[list=true]/choices:flex-row group-data-[list=true]/choices:justify-between group-data-[list=true]/choices:px-4 group-data-[list=true]/choices:py-2 group-data-[list=true]/choices:text-start group-data-[list=true]/choices:text-base group-data-[list=true]/choices:whitespace-normal disabled:line-through ${
              selected ? 'bg-signal-fill text-on-fill' : 'text-muted pressed:bg-card'
            }`}
          >
            {option.label}
            {/* The selected one also has a line under it, in a list a check. */}
            <span className={`h-[3px] w-5 rounded-full group-data-[list=true]/choices:hidden ${selected ? 'bg-on-fill' : ''}`} />
            {selected && <Check className="hidden size-5 shrink-0 group-data-[list=true]/choices:block" />}
          </button>
        );
      })}
    </div>
  );
}

interface StepperProps {
  label: string;
  value: number;
  /** How the value is shown, for example `+22.5 kg`. */
  text?: string;
  step?: number;
  min: number;
  max: number;
  decreaseLabel: string;
  increaseLabel: string;
  /** For training: it can be read and hit at arm's length. */
  large?: boolean;
  onChange: (value: number) => void;
}

export function Stepper({ label, value, text = String(value), step = 1, min, max, decreaseLabel, increaseLabel, large = false, onChange }: StepperProps) {
  const ref = useShrink(large ? 76 : undefined);
  const button = large ? 'size-16 [&_svg]:size-7' : 'size-14';
  const move = (by: number) => onChange(Math.min(max, Math.max(min, Math.round((value + by) * 10) / 10)));
  return (
    <div role="group" aria-label={label} className="text-text">
      <div className={`text-center ${large ? 'text-lg leading-tight font-bold' : 'text-sm font-medium text-muted'}`}>{label}</div>
      <div className="mt-1 flex items-center gap-2">
        <IconButton outlined icon={Minus} label={decreaseLabel} disabled={value <= min} onClick={() => move(-step)} className={button} />
        <div aria-live="polite" className={`flex min-w-0 flex-1 items-center justify-center font-mono font-bold ${large ? 'text-6xl leading-none' : 'text-4xl'}`}>
          <span ref={ref} className="number shrink-0 whitespace-nowrap">
            {text}
          </span>
        </div>
        <IconButton outlined icon={Plus} label={increaseLabel} disabled={value >= max} onClick={() => move(step)} className={button} />
      </div>
    </div>
  );
}

interface TextFieldProps extends ComponentProps<'input'> {
  label: string;
  hint?: ReactNode;
  /** What is wrong, and how to solve it. */
  error?: ReactNode;
}

export function TextField({ label, hint, error, ...props }: TextFieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="text-base font-semibold text-text">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error !== undefined}
        aria-describedby={note === undefined ? undefined : `${id}-note`}
        className={`mt-1 min-h-12 w-full rounded-xl bg-page px-4 text-base text-text placeholder:text-muted disabled:border-dashed disabled:bg-control disabled:text-muted ${
          error === undefined ? 'border border-line-strong' : 'border-2 border-danger'
        }`}
        {...props}
      />
      {note !== undefined && (
        <p id={`${id}-note`} className={`mt-1 flex gap-1.5 text-sm ${error === undefined ? 'text-muted' : 'font-semibold text-danger'}`}>
          {error !== undefined && <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
          <span>{note}</span>
        </p>
      )}
    </div>
  );
}
