import type { Page } from '@playwright/test';
import { PLUGINS, type FakePhone } from '../src/test/fakePhone';

/** What Capacitor puts into the page on Android, for the plugins that the app uses. */
export async function connect(page: Page, phone: FakePhone): Promise<void> {
  await page.exposeFunction('callPhone', (plugin: string, method: string, options: Record<string, unknown>) => phone.call(plugin, method, options));
  await page.addInitScript((plugins) => {
    const callPhone = (...call: unknown[]) => (window as unknown as { callPhone(...call: unknown[]): Promise<unknown> }).callPhone(...call);
    const promises = (name: string, methods: string[]) => ({ name, methods: methods.map((method) => ({ name: method, rtype: 'promise' })) });
    Object.assign(window, {
      androidBridge: {},
      Capacitor: {
        PluginHeaders: [
          ...Object.entries(plugins).map(([name, methods]) => promises(name, methods)),
          promises('SystemBars', ['setStyle']),
          { name: 'App', methods: [{ name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'callback' }, { name: 'minimizeApp', rtype: 'promise' }] },
        ],
        // What goes over the bridge is JSON.
        nativePromise: async (plugin: string, method: string, options: unknown) => (plugin in plugins ? callPhone(plugin, method, JSON.parse(JSON.stringify(options ?? {}))) : undefined),
        nativeCallback: () => 'callback',
      },
    });
  }, PLUGINS);
}

/** The user locks the phone or opens another app, or comes back. */
export const setInFront = (page: Page, inFront: boolean) =>
  page.evaluate((visible) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: !visible });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: visible ? 'visible' : 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, inFront);
