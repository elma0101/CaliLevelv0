/** The notification at the end of a rest, while the app is not in front. Only on the phone. */
import { Capacitor } from '@capacitor/core';
import { SerialQueue } from '../storage/serialQueue';

/** One at a time: a new one takes the place of the one before. */
const ID = 1;
const queue = new SerialQueue();

// Never give the plugin to a promise: it has an answer for every name, also for `then`.
const load = () => import('@capacitor/local-notifications');

export interface RestNotice {
  at: number;
  title: string;
  body: string;
  /** The names of the two kinds, in the settings of the phone. */
  channel: { withSound: string; quiet: string };
  sound: boolean;
}

function run(task: () => Promise<void>): void {
  if (Capacitor.isNativePlatform()) queue.run(task).catch((error: unknown) => console.error(error));
}

export function scheduleRestNotice({ at, title, body, channel, sound }: RestNotice): void {
  run(async () => {
    const { LocalNotifications } = await load();
    // Without this, the plugin asks by itself.
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    // The sound belongs to the channel, and a channel without one gets the sound of the phone.
    const channelId = sound ? 'rest' : 'rest-quiet';
    await LocalNotifications.createChannel({ id: channelId, name: sound ? channel.withSound : channel.quiet, importance: 4, vibration: true, ...(!sound && { sound: 'silence.wav' }) });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: ID,
          title,
          body,
          channelId,
          // An exact alarm needs a setting that the user would have to change: the plugin would open it.
          isExactNotification: false,
          schedule: { at: new Date(at), allowWhileIdle: true },
        },
      ],
    });
  });
}

/** Also when it is on the screen already. */
export function cancelRestNotice(): void {
  run(async () => {
    const { LocalNotifications } = await load();
    await LocalNotifications.cancel({ notifications: [{ id: ID }] });
    await LocalNotifications.removeDeliveredNotificationsById({ ids: [ID] });
  });
}

/** False when the phone has an answer already. */
export async function canAskForNotices(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const { LocalNotifications } = await load();
    return (await LocalNotifications.checkPermissions()).display === 'prompt';
  } catch (error) {
    console.error(error);
    return false;
  }
}

export function askForNotices(): void {
  run(async () => {
    const { LocalNotifications } = await load();
    await LocalNotifications.requestPermissions();
  });
}
