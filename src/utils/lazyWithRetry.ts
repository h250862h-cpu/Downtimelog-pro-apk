import React, { lazy } from 'react';
import { applyLiveAppUpdate } from '../services/appUpdateChecker';

const CHUNK_RETRY_STORAGE_KEY = 'lgplast_chunk_reload_at_v1';

function isDynamicImportError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err || '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk|Loading CSS chunk|Unable to preload CSS|dynamically imported module/i.test(
    msg
  );
}

/**
 * Wraps React.lazy dynamic imports with automatic retry and one-shot cache-busting recovery
 * so stale SW caches or server rebuilds never strand a tab on "Loading module..." or an error screen.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      if (isDynamicImportError(firstErr)) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        try {
          return await importer();
        } catch (secondErr) {
          if (typeof window !== 'undefined' && navigator.onLine !== false) {
            try {
              const lastReloadAt = Number(sessionStorage.getItem(CHUNK_RETRY_STORAGE_KEY) || '0');
              if (!lastReloadAt || Date.now() - lastReloadAt > 20000) {
                sessionStorage.setItem(CHUNK_RETRY_STORAGE_KEY, String(Date.now()));
                void applyLiveAppUpdate(`chunk_${Date.now()}`);
                return await new Promise<{ default: T }>(() => {});
              }
            } catch {}
          }
          throw secondErr;
        }
      }
      throw firstErr;
    }
  });
}
