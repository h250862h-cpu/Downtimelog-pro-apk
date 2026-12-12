import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

function cleanTempFirestoreStorageKeys(forceAll: boolean = false) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const keys = Object.keys(window.localStorage);
    const now = Date.now();
    const STALE_CLIENT_MS = 2 * 60 * 1000;
    let hasLiveActiveClient = false;

    for (const k of keys) {
      if (!k.startsWith('firestore_clients_')) continue;
      let isStale = forceAll;
      if (!isStale) {
        try {
          const raw = window.localStorage.getItem(k);
          const parsed = raw ? (JSON.parse(raw) as { updateTimeMs?: number }) : null;
          const updatedAt = typeof parsed?.updateTimeMs === 'number' ? parsed.updateTimeMs : 0;
          if (!updatedAt || now - updatedAt > STALE_CLIENT_MS) {
            isStale = true;
          } else {
            hasLiveActiveClient = true;
          }
        } catch {
          isStale = true;
        }
      }
      if (isStale) {
        window.localStorage.removeItem(k);
      }
    }

    for (const k of keys) {
      if (k.startsWith('lgplast_push_notified_keys_')) {
        window.localStorage.removeItem(k);
      } else if (
        (forceAll || !hasLiveActiveClient) &&
        !k.startsWith('firestore_clients_') &&
        (k.startsWith('firestore_') ||
          k.startsWith('firestore/') ||
          k.startsWith('lgplast_fs_meta_'))
      ) {
        window.localStorage.removeItem(k);
      }
    }
    const histPendingRaw = window.localStorage.getItem('lgplast_hist_dispatch_pending_v1');
    const hasHistPending = Boolean(histPendingRaw && histPendingRaw !== '[]' && histPendingRaw !== 'null');
    if (!hasHistPending) {
      window.localStorage.removeItem('lgplast_hist_dispatch_uploads_v1');
    }
  } catch {}
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  inline?: boolean;
  scopeLabel?: string;
  resetKey?: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMsg = error instanceof Error ? error.message : String(error || 'Unexpected error');
    let friendly = rawMsg;
    if (rawMsg.startsWith('{') && rawMsg.includes('operationType')) {
      try {
        const parsed = JSON.parse(rawMsg);
        friendly = parsed.error || rawMsg;
      } catch {
        friendly = rawMsg;
      }
    }
    return { hasError: true, errorMessage: friendly };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo) {
    console.error('LG PLAST Runtime Boundary caught error:', error, errorInfo);
    const msg = error instanceof Error ? error.message : String(error || '');
    if (
      msg.includes('QuotaExceededError') ||
      msg.includes('firestore_clients_') ||
      msg.includes('INTERNAL ASSERTION FAILED') ||
      msg.includes('b815')
    ) {
      cleanTempFirestoreStorageKeys(true);
    }
  }

  handleReload = async () => {
    cleanTempFirestoreStorageKeys(false);
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof window !== 'undefined') {
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
      } catch {}
      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update().catch(() => {})));
        }
      } catch {}
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className={
            this.props.inline
              ? 'flex items-center justify-center py-10 px-4'
              : 'min-h-screen bg-slate-50 flex items-center justify-center p-4'
          }
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900">
                  {this.props.scopeLabel
                    ? `Something interrupted ${this.props.scopeLabel}`
                    : 'Something interrupted this view'}
                </h1>
                <p className="text-xs text-slate-500">
                  Your saved plant records remain safe in local cache &amp; cloud sync.
                </p>
              </div>
            </div>

            {this.state.errorMessage && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 break-words font-mono">
                {this.state.errorMessage}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  cleanTempFirestoreStorageKeys();
                  this.setState({ hasError: false, errorMessage: '' });
                }}
                className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                Try Recovering View
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-4 py-2 text-xs font-semibold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reload App</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
