import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import { LocalNotifications } from '@capacitor/local-notifications';
import { SplashScreen } from '@capacitor/splash-screen';
import { InAppReview } from '@capacitor-community/in-app-review';
import { KEY, S, crewRate, serialize } from '../state.ts';
import * as C from '../config.ts';

export const isApp = Capacitor.isNativePlatform();
const quiet = (p: Promise<unknown>) => { p.catch(() => {}); };

/* saves: UserDefaults in the app (iOS can clear a web view's localStorage), localStorage on the web */
export async function loadSave() {
  if (isApp) return (await Preferences.get({ key: KEY })).value;
  try { return localStorage.getItem(KEY); } catch { return null; }
}
export async function writeSave() {
  S.lastSeen = Date.now();
  if (isApp) await Preferences.set({ key: KEY, value: serialize() });
  else try { localStorage.setItem(KEY, serialize()); } catch { /* private window: play on without saving */ }
}

export const buzz = {
  light() { if (isApp && S.set.haptics) quiet(Haptics.impact({ style: ImpactStyle.Light })); },
  medium() { if (isApp && S.set.haptics) quiet(Haptics.impact({ style: ImpactStyle.Medium })); },
  heavy() { if (isApp && S.set.haptics) quiet(Haptics.impact({ style: ImpactStyle.Heavy })); },
  good() { if (isApp && S.set.haptics) quiet(Haptics.notification({ type: NotificationType.Success })); },
};

export function onActive(cb: (active: boolean) => void) {
  if (isApp) quiet(App.addListener('appStateChange', s => cb(s.isActive)));
  else document.addEventListener('visibilitychange', () => cb(!document.hidden));
}
export function hideSplash() { if (isApp) quiet(SplashScreen.hide()); }

/** Apple decides whether the prompt really appears, and caps it at three a year. */
export function askForReview() { if (isApp && !S.seen.rated) { S.seen.rated = true; quiet(InAppReview.requestReview()); } }

export async function enableReminders(on: boolean): Promise<boolean> {
  if (!isApp) return on;
  if (!on) { await LocalNotifications.cancel({ notifications: [{ id: 1 }, { id: 2 }] }); return false; }
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}
export async function scheduleReminders() {
  if (!isApp || !S.set.notify) return;
  const now = Date.now(), list = [];
  if (crewRate() > 0) list.push({ id: 1, title: 'Your crew is full up', body: 'They cannot carry any more. Come and collect the haul.', schedule: { at: new Date(now + C.CREW_CAP_HOURS * 3600e3) } });
  const t = new Date(now); t.setDate(t.getDate() + 1); t.setHours(18, 12, 0, 0);
  list.push({ id: 2, title: 'Daily gift ready', body: 'Pick it up and see how much deeper you can go.', schedule: { at: t } });
  await LocalNotifications.schedule({ notifications: list });
}
export async function clearReminders() { if (isApp && S.set.notify) await LocalNotifications.cancel({ notifications: [{ id: 1 }, { id: 2 }] }); }
