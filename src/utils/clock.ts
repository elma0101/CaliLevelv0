/** Time from the clock of the phone. A timer that counts by itself stops while the phone sleeps. */
import { useEffect, useState } from 'react';

/**
 * The time, again at each full second from or to `at`. Null: nothing is counted.
 * While the app is not in front it stands still. It is right again when the app comes back.
 */
export function useClock(at: number | null): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (at === null) return;
    let id = 0;
    const tick = () => {
      window.clearTimeout(id);
      if (document.hidden) return;
      const time = Date.now();
      setNow(time);
      const intoTheSecond = (((time - at) % 1000) + 1000) % 1000;
      id = window.setTimeout(tick, 1000 - intoTheSecond);
    };
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [at]);
  return now;
}

export const secondsUntil = (at: number, now: number): number => Math.max(0, Math.ceil((at - now) / 1000));
export const secondsSince = (at: number, now: number): number => Math.max(0, Math.floor((now - at) / 1000));

const TOO_SOON = 800;

/** True in the first 0.8 seconds after `what` changes: the second of two quick taps hits what came under the finger. */
export function useJustAppeared(what: string): boolean {
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(what), TOO_SOON);
    return () => window.clearTimeout(id);
  }, [what]);
  return settled !== what;
}
