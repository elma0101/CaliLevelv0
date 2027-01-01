import { useLayoutEffect, useRef, type RefObject } from 'react';

/** Measures again after every change: of the words, the width, the text size and the font. */
export function useMeasured<T extends HTMLElement>(measure: (element: T) => void): RefObject<T | null> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    if (ref.current) measure(ref.current);
  });
  useLayoutEffect(() => {
    const element = ref.current!;
    const again = () => measure(element);
    const observer = new ResizeObserver(again);
    observer.observe(element);
    observer.observe(element.parentElement!);
    document.fonts.addEventListener('loadingdone', again);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', again);
    };
  }, [measure]);
  return ref;
}

function shrink(element: HTMLElement): void {
  element.style.fontSize = '';
  const part = element.parentElement!.clientWidth / element.scrollWidth;
  if (part < 1) element.style.fontSize = `${Math.floor(part * 100)}%`;
}

/** For a text on one line, in a flex box with nothing else: it gets smaller when it is wider than its parent. */
export const useShrink = () => useMeasured<HTMLSpanElement>(shrink);

function stack(element: HTMLElement): void {
  element.dataset.list = 'false';
  element.dataset.list = String(element.scrollWidth > element.clientWidth);
}

/** Sets `data-list="true"` when the children do not fit next to each other. */
export const useListWhenNarrow = () => useMeasured<HTMLDivElement>(stack);
