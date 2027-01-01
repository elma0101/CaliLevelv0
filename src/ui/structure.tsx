import { X, type LucideIcon } from 'lucide-react';
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useBack } from '../utils/native';
import { IconButton } from './actions';

/** `notice`: what must be seen on every screen. With large text it scrolls, and leaves room for the screen. */
export function TopBar({ start, end, notice }: { start: ReactNode; end?: ReactNode; notice?: ReactNode }) {
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-line bg-page">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 px-4">
        {start}
        <div className="flex items-center gap-2">{end}</div>
      </div>
      {notice && <div className="max-h-[45dvh] overflow-y-auto px-4 pb-3">{notice}</div>}
    </header>
  );
}

interface TabBarProps<T extends string> {
  label: string;
  items: { key: T; label: string; icon: LucideIcon }[];
  /** Null while another page lies over the tabs. */
  active: T | null;
  onChange: (key: T) => void;
}

/** The last thing in a column as high as the screen. It has its own room there, so it never covers the end of the page. */
export function TabBar<T extends string>({ label, items, active, onChange }: TabBarProps<T>) {
  return (
    <nav aria-label={label} className="pb-safe sticky bottom-0 z-30 flex border-t border-line bg-card">
      {items.map(({ key, label: name, icon: Icon }) => {
        const selected = key === active;
        return (
          <button
            key={key}
            type="button"
            aria-current={selected ? 'page' : undefined}
            onClick={() => onChange(key)}
            className={`relative flex min-h-16 min-w-min flex-1 flex-col items-center justify-center gap-1 px-0.5 text-xs leading-none pressed:bg-control ${
              selected ? 'font-bold text-signal-text' : 'font-semibold text-muted'
            }`}
          >
            {selected && <span className="absolute inset-x-0 top-0 mx-auto h-[3px] w-10 rounded-b-full bg-signal" />}
            <Icon className={`size-6 ${selected ? 'stroke-[2.5]' : ''}`} />
            {name}
          </button>
        );
      })}
    </nav>
  );
}

/** How much of the page the keyboard covers, where it does not make the page smaller. */
const coveredByKeyboard = (view: VisualViewport) => Math.max(0, window.innerHeight - view.height - view.offsetTop);

/**
 * The main button of a page without tabs. It takes the place of the tab bar: always visible, also above the keyboard,
 * and the field with the focus is never behind it.
 */
export function ActionBar({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current!;
    const page = document.documentElement;
    const view = window.visualViewport!;
    const place = () => {
      const covered = coveredByKeyboard(view);
      bar.style.bottom = `${covered}px`;
      page.style.scrollPaddingBottom = `${covered + bar.offsetHeight + 16}px`;
      if (document.activeElement?.matches('input')) document.activeElement.scrollIntoView({ block: 'nearest' });
    };
    const observer = new ResizeObserver(place);
    observer.observe(bar);
    view.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      view.removeEventListener('resize', place);
      page.style.scrollPaddingBottom = '';
    };
  }, []);
  return (
    <div ref={ref} className="pb-safe sticky bottom-0 z-30 border-t border-line bg-card px-4 pt-3">
      {children}
    </div>
  );
}

interface BottomSheetProps {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  /** The button of the sheet. It stays visible while the rest scrolls. */
  footer?: ReactNode;
}

/** Back, Escape, the cross and a touch beside it close it. The focus stays inside. */
export function BottomSheet({ title, closeLabel, onClose, children, footer }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useBack(true, onClose);

  // A layout effect ends before the sheet is removed: then the focus goes back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // Above the keyboard, also where the keyboard covers the page instead of making it smaller.
    const view = window.visualViewport!;
    const aboveKeyboard = () => {
      dialog.style.marginBottom = `${coveredByKeyboard(view)}px`;
      dialog.style.maxHeight = `${view.height * 0.92}px`;
    };
    // After the new layout: the field with the focus stays visible.
    const observer = new ResizeObserver(() => {
      if (dialog.contains(document.activeElement)) document.activeElement!.scrollIntoView({ block: 'nearest' });
    });
    observer.observe(dialog);
    aboveKeyboard();
    view.addEventListener('resize', aboveKeyboard);
    return () => {
      observer.disconnect();
      view.removeEventListener('resize', aboveKeyboard);
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Escape is handled by `useBack`.
      onCancel={(event) => event.preventDefault()}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
      className="app-width animate-sheet-up mt-auto flex-col overflow-y-auto rounded-t-3xl bg-card text-text backdrop:bg-scrim/55 open:flex"
    >
      <div className="flex shrink-0 items-start justify-between gap-3 p-4 pb-2">
        <h2 id={titleId} className="self-center font-display text-heading font-black">
          {title}
        </h2>
        <IconButton icon={X} label={closeLabel} onClick={onClose} />
      </div>
      <div className="min-h-32 flex-1 scroll-py-3 overflow-y-auto px-4 pb-4">{children}</div>
      {footer && <div className="pb-safe shrink-0 border-t border-line px-4 pt-3">{footer}</div>}
    </dialog>
  );
}
