import { useEffect, useRef, useState } from 'react';
import { probeFirestoreCloudHealth, reconnectFirestoreNetwork } from '../firebase';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);
  const isOnlineRef = useRef(true);

  useEffect(() => {
    let mounted = true;
    let probing = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;

    const updateStatus = (next: boolean) => {
      isOnlineRef.current = next;
      if (mounted) {
        setIsOnline((prev) => (prev === next ? prev : next));
      }
    };

    const scheduleNextProbe = () => {
      if (!mounted) return;
      if (pollTimer) clearTimeout(pollTimer);
      pollTimer = setTimeout(
        () => {
          void verifyOnline(!isOnlineRef.current);
        },
        isOnlineRef.current ? 30000 : 6000
      );
    };

    const verifyOnline = async (forceReconnect = false) => {
      if (!mounted || probing) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        updateStatus(false);
        scheduleNextProbe();
        return;
      }
      probing = true;
      try {
        if (forceReconnect) {
          await reconnectFirestoreNetwork(true).catch(() => false);
        }

        // Fast HTTP reachability probe against same-origin version manifest
        if (typeof fetch !== 'undefined') {
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 4500);
            const res = await fetch(`/version.json?probe=${Date.now()}`, {
              method: 'GET',
              cache: 'no-store',
              signal: controller.signal,
            });
            clearTimeout(timer);
            if (res.ok) {
              updateStatus(true);
              return;
            }
          } catch {
            // Fall through to Firestore server probe
          }
        }

        const health = await probeFirestoreCloudHealth().catch(() => ({ ok: false }));
        if (health.ok) {
          updateStatus(true);
        } else {
          // Stay Always Online unless browser explicitly confirms offline and server probes failed
          const navOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
          updateStatus(navOnline);
        }
      } finally {
        probing = false;
        scheduleNextProbe();
      }
    };

    const handleOnline = () => {
      updateStatus(true);
      void verifyOnline(true);
    };

    const handleOffline = () => {
      // Never immediately drop to offline; attempt live verification + reconnect first
      void verifyOnline(true);
    };

    let lastResumeProbeAt = 0;
    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastResumeProbeAt < 3000) return;
        lastResumeProbeAt = now;
        void verifyOnline(!isOnlineRef.current);
      }
    };

    const handleFirestoreServerAlive = () => {
      updateStatus(true);
    };

    void verifyOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('lgplast-firestore-online', handleFirestoreServerAlive);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      mounted = false;
      if (pollTimer) clearTimeout(pollTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('lgplast-firestore-online', handleFirestoreServerAlive);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  return isOnline;
}


