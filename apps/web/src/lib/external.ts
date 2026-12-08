import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';

/** Opens a URL outside the app: system browser on Android, new tab on web. */
export async function openExternal(url: string): Promise<void> {
  if (!url) return;

  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({ url });
      return;
    } catch {
      // fall through to window.open
    }
  }

  window.open(url, '_blank', 'noopener,noreferrer');
}
