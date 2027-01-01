import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';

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

function shrink(element: HTMLElement, highest: number): void {
  element.style.fontSize = '';
  let percent = Math.min(100, Math.floor((element.parentElement!.clientWidth / element.scrollWidth) * 100));
  if (percent < 100) element.style.fontSize = `${percent}%`;
  while (element.offsetHeight > highest && percent > 40) element.style.fontSize = `${(percent -= 5)}%`;
}

/**
 * For a text in a box with nothing else: it gets smaller when it, or its longest word, is wider than the box.
 * With `highest`, in px, also when it is higher. That is for a text that is very large already: the text setting
 * of the phone must not make it push everything else away.
 */
export const useShrink = (highest = Infinity) => useMeasured<HTMLSpanElement>(useCallback((element) => shrink(element, highest), [highest]));

function stack(element: HTMLElement): void {
  element.dataset.list = 'false';
  element.dataset.list = String(element.scrollWidth > element.clientWidth);
}

/** Sets `data-list="true"` when the children do not fit next to each other. */
export const useListWhenNarrow = () => useMeasured<HTMLDivElement>(stack);
