import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Network } from '@capacitor/network';
import { PushNotifications } from '@capacitor/push-notifications';
import { supabase } from './supabase';

export async function initCapacitorPlugins(userId?: string) {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#08090A' });
  } catch {
    // StatusBar unavailable on some devices
  }

  if (userId) {
    try {
      const perm = await PushNotifications.checkPermissions();
      if (perm.receive === 'prompt') {
        const req = await PushNotifications.requestPermissions();
        if (req.receive !== 'granted') return;
      } else if (perm.receive !== 'granted') {
        return;
      }

      await PushNotifications.register();

      PushNotifications.addListener('registration', async (token) => {
        await supabase.from('device_tokens').upsert(
          {
            user_id: userId,
            platform: Capacitor.getPlatform(),
            fcm_token: token.value,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,fcm_token' }
        );
      });
    } catch {
      // FCM not configured yet (google-services.json absent)
    }
  }
}

export function subscribeNetworkStatus(onChange: (connected: boolean) => void) {
  let active = true;

  if (Capacitor.isNativePlatform()) {
    Network.getStatus()
      .then((s) => active && onChange(s.connected))
      .catch(() => active && onChange(navigator.onLine));

    const listenerPromise = Network.addListener('networkStatusChange', (status) => {
      if (active) onChange(status.connected);
    });

    return () => {
      active = false;
      listenerPromise.then((h) => h.remove()).catch(() => {});
    };
  }

  const handleOnline = () => active && onChange(true);
  const handleOffline = () => active && onChange(false);
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  onChange(navigator.onLine);

  return () => {
    active = false;
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
}
