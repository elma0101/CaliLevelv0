import { ChevronDown, ChevronRight, CircleCheck } from 'lucide-react';
import { useState, type ReactNode } from 'react';

export type Tone = 'signal' | 'park' | 'iron';

const CARD = 'w-full rounded-2xl border border-line bg-card text-start text-text';

/** One of several that can be chosen: a thick border, and a check that the card shows with `Chosen`. */
const SELECTED = 'border-signal ring-2 ring-signal';

export const Chosen = ({ className = 'text-signal-text' }: { className?: string }) => <CircleCheck className={`size-5 shrink-0 ${className}`} />;

interface CardProps {
  onClick?: () => void;
  /** For one of several cards to choose from. */
  selected?: boolean;
  className?: string;
  children: ReactNode;
}

/** With `onClick`, the whole card is a button. */
export function Card({ onClick, selected, className = 'p-4', children }: CardProps) {
  if (!onClick) return <section className={`${CARD} ${className}`}>{children}</section>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`${CARD} flex min-h-12 flex-col items-stretch justify-between transition pressed:scale-[0.98] pressed:bg-page ${selected ? SELECTED : ''} ${className}`}
    >
      {children}
    </button>
  );
}

interface RowProps {
  /** Before the title: a number or an icon. */
  start?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  /** At the end of the row. */
  end?: ReactNode;
  onClick?: () => void;
  /** With `children`: whether they are shown. */
  open?: boolean;
  children?: ReactNode;
}

/** In a card with `divide-y divide-line`. With `children`, it opens and closes. With only `onClick`, it opens a page. */
export function Row({ start, title, detail, end, onClick, open = false, children }: RowProps) {
  const Element = onClick ? 'button' : 'div';
  return (
    <div>
      <Element
        {...(onClick && { type: 'button' as const, onClick })}
        aria-expanded={children === undefined ? undefined : open}
        className={`flex min-h-15 w-full items-center gap-3 px-4 py-3 text-start text-base text-text ${onClick ? 'pressed:bg-page' : ''}`}
      >
        {start !== undefined && <span className="shrink-0">{start}</span>}
        <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="min-w-min flex-1 basis-0">
            <span className="block leading-snug font-semibold">{title}</span>
            {detail !== undefined && <span className="mt-0.5 block text-sm text-muted">{detail}</span>}
          </span>
          {end !== undefined && <span>{end}</span>}
        </span>
        {onClick && children === undefined && <ChevronRight className="size-5 shrink-0 text-muted rtl:-scale-x-100" />}
        {children !== undefined && (
          <ChevronDown className={`size-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        )}
      </Element>
      {open && <div className="border-t border-line bg-page px-4 py-3 text-base leading-relaxed text-text">{children}</div>}
    </div>
  );
}

interface PictureCardProps {
  src: string;
  alt: string;
  /** Above the free part of the picture. */
  top?: ReactNode;
  children: ReactNode;
  className?: string;
  /** With it, the whole picture is a button. */
  onClick?: () => void;
  selected?: boolean;
}

/** Each text brings its own dark layer: it can be read on a white photo, and the rest of the photo stays clear. */
export function PictureCard({ src, alt, top, children, className = 'min-h-64', onClick, selected }: PictureCardProps) {
  const [missing, setMissing] = useState(false);
  const Element = onClick ? 'button' : 'section';
  return (
    <Element
      {...(onClick && { type: 'button' as const, onClick, 'aria-pressed': selected })}
      className={`relative isolate flex flex-col items-stretch justify-between overflow-hidden rounded-2xl bg-photo text-start text-on-photo ${selected ? SELECTED : ''} ${className}`}
    >
      {missing ? (
        <div className="concrete-grid absolute inset-0 -z-20" />
      ) : (
        <img src={src} alt={alt} onError={() => setMissing(true)} className="absolute inset-0 -z-20 size-full object-cover" />
      )}
      <div className="relative p-4 text-sm font-medium">
        {top !== undefined && (
          <>
            <div className="absolute inset-0 -z-10 bg-scrim/60" />
            <div className="absolute inset-x-0 top-full -z-10 h-8 bg-gradient-to-b from-scrim/60 to-transparent" />
            {top}
          </>
        )}
      </div>
      <div className="relative p-4 pt-2">
        <div className="absolute inset-0 -z-10 bg-scrim/60" />
        <div className="absolute inset-x-0 bottom-full -z-10 h-12 bg-gradient-to-t from-scrim/60 to-transparent" />
        {children}
      </div>
    </Element>
  );
}

/** Names with their values, one on a line. */
export function Values({ items }: { items: { name: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line">
      {items.map(({ name, value }) => (
        <div key={name} className="flex flex-wrap items-baseline justify-between gap-x-3 py-3 text-base">
          <dt className="text-muted">{name}</dt>
          <dd className="font-semibold text-text">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Next to others in a `flex flex-wrap`. A long value wraps at a space, and a wide tile gets its own line. */
export function NumberTile({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="min-w-min flex-1 basis-[40%] rounded-2xl border border-line bg-card p-4 text-text">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 font-display text-3xl leading-none font-black">
        <span className="number">{value}</span>
      </div>
      {detail !== undefined && <div className="mt-1.5 text-sm text-muted">{detail}</div>}
    </div>
  );
}

const BAR: Record<Tone, string> = { signal: 'bg-signal', park: 'bg-park', iron: 'bg-iron' };

/** `label` is for screen readers. Without it, the same progress must be in a text next to the bar. */
export function ProgressBar({ percent, tone = 'signal', label }: { percent: number; tone?: Tone; label?: string }) {
  return (
    <div
      {...(label === undefined
        ? { 'aria-hidden': true }
        : { role: 'progressbar', 'aria-label': label, 'aria-valuenow': percent, 'aria-valuemin': 0, 'aria-valuemax': 100 })}
      className="h-2 w-full overflow-hidden rounded-full bg-control"
    >
      <div className={`h-full rounded-full transition-all ${BAR[tone]}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

const LABEL: Record<Tone | 'muted', string> = { signal: 'text-signal-text', park: 'text-park', iron: 'text-iron', muted: 'text-muted' };

/** A short word that says what something belongs to. */
export function Label({ tone = 'muted', children }: { tone?: keyof typeof LABEL; children: ReactNode }) {
  return <span className={`text-sm font-semibold ${LABEL[tone]}`}>{children}</span>;
}
