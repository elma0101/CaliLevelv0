import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { ReactNode } from 'react';

const NOTICE = {
  info: { icon: Info, border: 'border-line-strong', colour: 'text-muted' },
  done: { icon: CheckCircle2, border: 'border-park', colour: 'text-park' },
  danger: { icon: AlertTriangle, border: 'border-danger', colour: 'text-danger' },
};

interface NoticeProps {
  kind?: keyof typeof NOTICE;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

/** Stays until its reason is gone. `danger` is read aloud at once. */
export function Notice({ kind = 'info', title, children, action }: NoticeProps) {
  const { icon: Icon, border, colour } = NOTICE[kind];
  return (
    <section role={kind === 'danger' ? 'alert' : 'status'} className={`flex gap-3 rounded-xl border bg-card p-4 text-base leading-snug text-text ${border}`}>
      <Icon className={`size-5 shrink-0 ${colour}`} />
      <div className="min-w-0 flex-1">
        <h2 className="font-bold">{title}</h2>
        {children && <div className="mt-1">{children}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </section>
  );
}

/** A short message that goes away by itself. Nothing in it may be needed later. */
export function Toast({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-x-4 top-[calc(4.5rem+env(safe-area-inset-top))] z-50 flex justify-center">
      <div role="status" className="rounded-xl bg-strong px-4 py-3 text-center text-sm font-bold text-on-strong shadow-lg">
        {children}
      </div>
    </div>
  );
}
