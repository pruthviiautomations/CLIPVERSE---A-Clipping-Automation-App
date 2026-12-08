import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from 'react';
import type { LocalBuild, ReleaseInfo } from '../lib/updates/core';
import {
  AUTO_CHECK_INTERVAL_MS,
  CURRENT_BUILD,
  fetchLatestRelease,
  readAutoCheck,
  readDismissed,
  readLastCheck,
  releaseKey,
  writeAutoCheck,
  writeDismissed,
  writeLastCheck,
} from '../lib/updates';

export type UpdateStatus = 'idle' | 'checking' | 'available' | 'current' | 'error';

interface UpdateContextValue {
  status: UpdateStatus;
  release: ReleaseInfo | null;
  error: string | null;
  current: LocalBuild & { version: string; number: string };
  lastChecked: number | null;
  autoCheck: boolean;
  setAutoCheck: (enabled: boolean) => void;
  checkNow: () => Promise<void>;
  dismiss: () => void;
  isDismissed: boolean;
}

const UpdateContext = createContext<UpdateContextValue | null>(null);

export function UpdateProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<number | null>(() => readLastCheck());
  const [autoCheck, setAutoCheckState] = useState<boolean>(() => readAutoCheck());
  const [dismissedKey, setDismissedKey] = useState<string | null>(() => readDismissed());

  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const checkNow = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setStatus('checking');
    setError(null);

    const result = await fetchLatestRelease();
    inFlight.current = false;
    if (!mounted.current) return;

    if (result.error) {
      setError(result.error);
      // A failed background check must not hide a known update.
      setStatus(previous => (previous === 'available' ? previous : 'error'));
      return;
    }

    setRelease(result.release);
    const now = Date.now();
    setLastChecked(now);
    writeLastCheck(now);
    setStatus(result.updateAvailable ? 'available' : 'current');
  }, []);

  // First check shortly after launch, then rely on the visibility check below.
  useEffect(() => {
    if (!autoCheck) return;
    const last = readLastCheck();
    if (last && Date.now() - last < AUTO_CHECK_INTERVAL_MS) return;

    const timer = window.setTimeout(() => {
      void checkNow();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [autoCheck, checkNow]);

  // Phones are rarely open for six hours straight; re-check on foreground.
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState !== 'visible' || !autoCheck) return;
      const last = readLastCheck();
      if (!last || Date.now() - last >= AUTO_CHECK_INTERVAL_MS) void checkNow();
    }

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [autoCheck, checkNow]);

  const setAutoCheck = useCallback(
    (enabled: boolean) => {
      writeAutoCheck(enabled);
      setAutoCheckState(enabled);
      if (enabled) void checkNow();
    },
    [checkNow]
  );

  const dismiss = useCallback(() => {
    const key = releaseKey(release);
    if (!key) return;
    writeDismissed(key);
    setDismissedKey(key);
  }, [release]);

  const currentKey = releaseKey(release);
  const isDismissed = Boolean(currentKey && dismissedKey === currentKey);

  return (
    <UpdateContext.Provider
      value={{
        status,
        release,
        error,
        current: CURRENT_BUILD,
        lastChecked,
        autoCheck,
        setAutoCheck,
        checkNow,
        dismiss,
        isDismissed,
      }}
    >
      {children}
    </UpdateContext.Provider>
  );
}

export function useUpdates(): UpdateContextValue {
  const ctx = useContext(UpdateContext);
  if (!ctx) throw new Error('useUpdates must be used within UpdateProvider');
  return ctx;
}
