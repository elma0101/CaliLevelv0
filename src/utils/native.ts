/** The phone app: the back button, and the icons of the status bar. */
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useEffect, useRef } from 'react';

/** What is open, the newest last. */
const open: { current: () => void }[] = [];

/** While `active`, the back button (on the web: Escape) calls `onBack` instead of leaving the page. */
export function useBack(active: boolean, onBack: () => void): void {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => {
    if (!active) return;
    open.push(ref);
    return () => void open.splice(open.indexOf(ref), 1);
  }, [active]);
}

/** `onRoot`: back was pressed and nothing is open. */
export function useBackButton(onRoot: () => void): void {
  const ref = useRef(onRoot);
  ref.current = onRoot;
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape') open.at(-1)?.current();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
    const listening = import('@capacitor/app').then(({ App }) =>
      App.addListener('backButton', () => (open.at(-1) ?? ref).current()),
    );
    listening.catch((error: unknown) => console.error(error));
    return () => void listening.then((listener) => listener.remove());
  }, []);
}

/** To the home screen. The app stays open, with a running workout. */
export function minimizeApp(): void {
  if (!Capacitor.isNativePlatform()) return;
  import('@capacitor/app').then(({ App }) => App.minimizeApp()).catch((error: unknown) => console.error(error));
}

export function setStatusBar(dark: boolean): void {
  if (!Capacitor.isNativePlatform()) return;
  SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch((error: unknown) => console.error(error));
}

/** During a workout: nobody touches the phone for minutes. */
export function keepScreenOn(on: boolean): void {
  if (!Capacitor.isNativePlatform()) return;
  import('@capacitor-community/keep-awake').then(({ KeepAwake }) => (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep())).catch((error: unknown) => console.error(error));
}

export function vibrate(): void {
  if (!Capacitor.isNativePlatform()) return;
  import('@capacitor/haptics').then(({ Haptics }) => Haptics.vibrate({ duration: 400 })).catch((error: unknown) => console.error(error));
}
