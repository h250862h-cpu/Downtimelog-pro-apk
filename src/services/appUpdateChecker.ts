export const CURRENT_APP_BUILD_ID: string =
  typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';

export const CURRENT_APP_BUILT_AT: string =
  typeof __APP_BUILT_AT__ !== 'undefined' ? __APP_BUILT_AT__ : '';

const APPLIED_BUILD_ATTEMPTS_KEY = 'lgplast_applied_build_attempts_v1';
const LAST_RUNNING_BUILD_KEY = 'lgplast_last_running_build_v1';
const SW_RELOADED_KEY = 'lgplast_sw_reloaded_build_v1';

export const OFFICIAL_APK_URL =
  'https://ais-pre-4lub2q7zy24orxc7ww4y2p-197466423672.europe-west2.run.app';

export function getCanonicalSharedAppUrl(): string {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return OFFICIAL_APK_URL;
  }
  const host = (window.location.hostname || '').toLowerCase();
  if (host.endsWith('.run.app')) {
    if (host.startsWith('ais-dev-')) {
      return window.location.origin.replace('//ais-dev-', '//ais-pre-');
    }
    return window.location.origin;
  }
  return window.location.origin;
}

export interface ServerVersionInfo {
  buildId: string;
  builtAt?: string;
}

async function clearRuntimeCaches(includePrecache: boolean = false): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => includePrecache || !k.startsWith('workbox-precache'))
        .map((k) => caches.delete(k))
    );
  } catch {}
}

function getBuildAttemptState(buildId: string): { lastAt: number; count: number } {
  try {
    const raw = sessionStorage.getItem(APPLIED_BUILD_ATTEMPTS_KEY);
    if (!raw) return { lastAt: 0, count: 0 };
    const parsed = JSON.parse(raw) as { buildId?: string; count?: number; lastAt?: number };
    if (parsed?.buildId !== buildId) return { lastAt: 0, count: 0 };
    return {
      lastAt: Number(parsed.lastAt || 0),
      count: Number(parsed.count || 0),
    };
  } catch {
    return { lastAt: 0, count: 0 };
  }
}

function recordBuildReloadAttempt(buildId: string): number {
  try {
    const prev = getBuildAttemptState(buildId);
    const nextCount = prev.count + 1;
    sessionStorage.setItem(
      APPLIED_BUILD_ATTEMPTS_KEY,
      JSON.stringify({ buildId, count: nextCount, lastAt: Date.now() })
    );
    return nextCount;
  } catch {
    return 1;
  }
}

let updateReloadInProgress = false;

async function waitForServiceWorkerActivation(
  reg: ServiceWorkerRegistration,
  timeoutMs: number = 2500
): Promise<void> {
  const candidate = reg.waiting || reg.installing;
  if (!candidate) return;
  if (reg.waiting) {
    try {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    } catch {}
  }
  if (candidate.state === 'activated') return;

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      candidate.removeEventListener('statechange', onState);
      resolve();
    };
    const onState = () => {
      if (candidate.state === 'installed') {
        try {
          candidate.postMessage({ type: 'SKIP_WAITING' });
        } catch {}
      } else if (candidate.state === 'activated' || candidate.state === 'redundant') {
        finish();
      }
    };
    const timer = setTimeout(finish, timeoutMs);
    candidate.addEventListener('statechange', onState);
  });
}

export async function applyLiveAppUpdate(targetBuildId?: string): Promise<void> {
  if (typeof window === 'undefined' || updateReloadInProgress) return;
  updateReloadInProgress = true;

  const markId = targetBuildId || `manual_${Date.now()}`;
  const attemptCount = recordBuildReloadAttempt(markId);

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('lgplast_app_update_bus_v1');
      ch.postMessage({ type: 'NEW_BUILD_APPLYING', buildId: markId });
      ch.close();
    }
  } catch {}

  const hardResetCaches = attemptCount >= 2;
  await clearRuntimeCaches(hardResetCaches);

  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      if (hardResetCaches) {
        await Promise.all(regs.map((reg) => reg.unregister().catch(() => false)));
      } else {
        await Promise.all(
          regs.map(async (reg) => {
            try {
              await reg.update().catch(() => {});
              await waitForServiceWorkerActivation(reg, 2500);
            } catch {}
          })
        );
      }
    } catch {}
  }

  try {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('v', markId);
    window.location.replace(nextUrl.toString());
  } catch {
    window.location.reload();
  }
}

export async function fetchServerVersion(): Promise<ServerVersionInfo | null> {
  if (
    typeof window === 'undefined' ||
    !import.meta.env.PROD ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return null;
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<ServerVersionInfo>;
    if (!data || typeof data.buildId !== 'string' || !data.buildId.trim()) return null;
    return {
      buildId: data.buildId.trim(),
      builtAt: data.builtAt,
    };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function checkForLiveServerUpdate(options?: {
  autoReloadIfDifferent?: boolean;
}): Promise<{ updateAvailable: boolean; serverBuildId: string | null }> {
  const server = await fetchServerVersion();
  if (!server) {
    return { updateAvailable: false, serverBuildId: null };
  }

  const isDifferent =
    CURRENT_APP_BUILD_ID !== 'dev' && server.buildId !== CURRENT_APP_BUILD_ID;

  if (!isDifferent) {
    return { updateAvailable: false, serverBuildId: server.buildId };
  }

  if (options?.autoReloadIfDifferent) {
    const attempt = getBuildAttemptState(server.buildId);
    const cooldownElapsed = Date.now() - attempt.lastAt > 25000;
    if (attempt.count < 3 && (attempt.count === 0 || cooldownElapsed)) {
      await applyLiveAppUpdate(server.buildId);
    }
  }

  return { updateAvailable: true, serverBuildId: server.buildId };
}

export function initProductionServiceWorkerAndUpdates(
  onUpdateDetected?: (serverBuildId: string) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  // Clean ?v=... cache-buster param after reload so address bar stays clean
  try {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.has('v')) {
      currentUrl.searchParams.delete('v');
      window.history.replaceState({}, '', currentUrl.pathname + currentUrl.search + currentUrl.hash);
    }
  } catch {}

  // If this device just booted a newer APK build, immediately purge any leftover HTML nav caches
  if (CURRENT_APP_BUILD_ID !== 'dev') {
    try {
      const prevBuild = localStorage.getItem(LAST_RUNNING_BUILD_KEY);
      if (prevBuild && prevBuild !== CURRENT_APP_BUILD_ID) {
        if ('caches' in window) {
          caches
            .keys()
            .then((keys) =>
              Promise.all(
                keys
                  .filter((k) => k.startsWith('lgplast-html-nav-'))
                  .map((k) => caches.delete(k))
              )
            )
            .catch(() => {});
        }
      }
      localStorage.setItem(LAST_RUNNING_BUILD_KEY, CURRENT_APP_BUILD_ID);
    } catch {}
  }

  const hasSw = 'serviceWorker' in navigator;
  let cleaned = false;

  const cleanupLegacySw = async () => {
    if (!hasSw) return;
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      let cleanedLegacy = false;
      for (const reg of regs) {
        const scriptUrl =
          reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
        const shouldRemoveDevSw = scriptUrl.includes('dev-sw.js');
        const shouldReplacePushSwInProd =
          import.meta.env.PROD && scriptUrl.endsWith('/push-sw.js');
        if (shouldRemoveDevSw || shouldReplacePushSwInProd) {
          await reg.unregister();
          cleanedLegacy = true;
        }
      }
      if (cleanedLegacy) {
        await clearRuntimeCaches();
      }
    } catch {}
  };

  if (!import.meta.env.PROD) {
    cleanupLegacySw().catch(() => {});
    return () => {};
  }

  let refreshingFromSw = false;
  let hadControllerBefore = hasSw ? Boolean(navigator.serviceWorker.controller) : false;
  const handleControllerChange = () => {
    if (!hadControllerBefore) {
      hadControllerBefore = true;
      return;
    }
    if (refreshingFromSw || updateReloadInProgress) return;
    let alreadyReloaded = false;
    try {
      alreadyReloaded = sessionStorage.getItem(SW_RELOADED_KEY) === CURRENT_APP_BUILD_ID;
      if (!alreadyReloaded) {
        sessionStorage.setItem(SW_RELOADED_KEY, CURRENT_APP_BUILD_ID);
      }
    } catch {}
    if (alreadyReloaded) return;
    refreshingFromSw = true;
    window.location.reload();
  };

  if (hasSw) {
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
  }

  const registerProdSw = async () => {
    if (!hasSw) return;
    await cleanupLegacySw();
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
        updateViaCache: 'none',
      });
      reg.update().catch(() => {});
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            if (reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          }
        });
      });
    } catch {}
  };

  if (hasSw) {
    if (document.readyState === 'complete') {
      registerProdSw().catch(() => {});
    } else {
      window.addEventListener(
        'load',
        () => {
          if (!cleaned) registerProdSw().catch(() => {});
        },
        { once: true }
      );
    }
  }

  // Immediate startup version check across ALL devices (SW or WebView)
  checkForLiveServerUpdate({ autoReloadIfDifferent: true }).then((res) => {
    if (res.updateAvailable && res.serverBuildId && onUpdateDetected) {
      onUpdateDetected(res.serverBuildId);
    }
  });

  let lastCheckAt = 0;
  const runMidSessionCheck = () => {
    const now = Date.now();
    if (now - lastCheckAt < 30000) return;
    lastCheckAt = now;
    if (hasSw) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => r.update().catch(() => {})))
        .catch(() => {});
    }
    checkForLiveServerUpdate({ autoReloadIfDifferent: true }).then((res) => {
      if (res.updateAvailable && res.serverBuildId && onUpdateDetected) {
        onUpdateDetected(res.serverBuildId);
      }
    });
  };

  const handleVis = () => {
    if (document.visibilityState === 'visible') {
      runMidSessionCheck();
    }
  };

  let updateBus: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      updateBus = new BroadcastChannel('lgplast_app_update_bus_v1');
      updateBus.onmessage = (ev) => {
        if (ev.data?.type === 'NEW_BUILD_APPLYING') {
          runMidSessionCheck();
        }
      };
    }
  } catch {}

  const pollTimer = setInterval(runMidSessionCheck, 60000);
  window.addEventListener('focus', runMidSessionCheck);
  window.addEventListener('online', runMidSessionCheck);
  window.addEventListener('pageshow', runMidSessionCheck);
  document.addEventListener('visibilitychange', handleVis);

  return () => {
    cleaned = true;
    clearInterval(pollTimer);
    if (updateBus) {
      try {
        updateBus.close();
      } catch {}
    }
    if (hasSw) {
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    }
    window.removeEventListener('focus', runMidSessionCheck);
    window.removeEventListener('online', runMidSessionCheck);
    window.removeEventListener('pageshow', runMidSessionCheck);
    document.removeEventListener('visibilitychange', handleVis);
  };
}
