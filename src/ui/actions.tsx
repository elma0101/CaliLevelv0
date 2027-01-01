import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

const BUTTON = {
  main: 'min-h-14 bg-signal-fill px-5 font-bold text-on-fill pressed:brightness-80',
  secondary: 'min-h-12 border border-line-strong bg-card px-4 font-semibold text-text pressed:bg-control',
  quiet: 'min-h-12 px-2 font-semibold text-signal-text pressed:bg-control',
  danger: 'min-h-12 border-2 border-danger bg-card px-4 font-bold text-danger pressed:bg-control',
};
const DISABLED = 'disabled:border-transparent disabled:bg-control disabled:text-muted';

interface ButtonProps extends ComponentProps<'button'> {
  kind?: keyof typeof BUTTON;
  icon?: LucideIcon;
}

/** `main`: one on a screen, the next thing to do. */
export function Button({ kind = 'secondary', icon: Icon, className = '', children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex min-w-12 items-center justify-center gap-2 rounded-xl py-2 text-center text-base leading-tight transition pressed:scale-[0.98] ${BUTTON[kind]} ${DISABLED} ${className}`}
      {...props}
    >
      {Icon && <Icon className="size-5 shrink-0 [&.lucide-play]:fill-current" />}
      {children}
    </button>
  );
}

interface IconButtonProps extends ComponentProps<'button'> {
  icon: LucideIcon;
  /** For screen readers. */
  label: string;
  outlined?: boolean;
}

export function IconButton({ icon: Icon, label, outlined = false, className = '', ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`flex size-12 shrink-0 items-center justify-center rounded-xl text-text transition pressed:scale-95 pressed:bg-control ${
        outlined ? 'border border-line-strong bg-card' : ''
      } ${DISABLED} ${className}`}
      {...props}
    >
      <Icon className="size-5" />
    </button>
  );
}
