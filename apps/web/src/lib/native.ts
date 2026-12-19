import { Capacitor } from '@capacitor/core';

export const isNative = () => Capacitor.isNativePlatform();

/** Close handlers for open sheets, newest last; the Android back button closes the top one first. */
const backStack: (() => void)[] = [];
export function pushBack(handler: () => void): () => void {
  backStack.push(handler);
  return () => {
    const i = backStack.lastIndexOf(handler);
    if (i >= 0) backStack.splice(i, 1);
  };
}

export async function haptic(): Promise<void> {
  if (isNative()) {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  } else navigator.vibrate?.(10);
}

export async function vibrate(): Promise<void> {
  if (isNative()) {
    const { Haptics } = await import('@capacitor/haptics');
    await Haptics.vibrate({ duration: 400 }).catch(() => {});
  } else navigator.vibrate?.([200, 100, 200]);
}

let wakeLock: { release(): Promise<void> } | null = null;
export async function keepAwake(on: boolean): Promise<void> {
  try {
    if (isNative()) {
      const { KeepAwake } = await import('@capacitor-community/keep-awake');
      await (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep());
      return;
    }
    if (on && 'wakeLock' in navigator)
      wakeLock = await (
        navigator as Navigator & {
          wakeLock: { request(t: 'screen'): Promise<{ release(): Promise<void> }> };
        }
      ).wakeLock.request('screen');
    if (!on) {
      await wakeLock?.release();
      wakeLock = null;
    }
  } catch {
    /* not critical */
  }
}

/** Android back button: close sheet → go back → minimise on Today. */
export async function initNative(onResume: () => void): Promise<void> {
  if (!isNative()) return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => {
    const top = backStack[backStack.length - 1];
    if (top) top();
    else if (location.pathname !== '/') history.back();
    else void App.minimizeApp();
  });
  await App.addListener('resume', onResume);
}

const resumeHandlers: (() => void)[] = [];
export const onResume = (cb: () => void) => resumeHandlers.push(cb);
export const fireResume = () => resumeHandlers.forEach((h) => h());
