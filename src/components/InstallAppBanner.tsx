import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'fp_install_banner_dismissed';
const AUTO_HIDE_MS = 5000;

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /\bandroid\b/i.test(navigator.userAgent);
}

function wasDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function markDismissed(): void {
  try {
    window.sessionStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Storage may be blocked in strict private mode.
  }
}

export function InstallAppBanner() {
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showManualHint, setShowManualHint] = useState(false);
  const [timerKey, setTimerKey] = useState(0);
  const timerRef = useRef<number | null>(null);

  const clearAutoHide = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideBanner = useCallback(
    (persistDismissal: boolean) => {
      clearAutoHide();
      setVisible(false);
      setShowManualHint(false);
      if (persistDismissal) markDismissed();
    },
    [clearAutoHide]
  );

  const revealBanner = useCallback(() => {
    if (isStandaloneMode() || wasDismissed()) return;
    setVisible(true);
    setTimerKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (isStandaloneMode()) return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      revealBanner();
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      hideBanner(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Show immediately on Android devices even if Chrome delays beforeinstallprompt.
    if (isAndroidDevice() && !wasDismissed()) {
      revealBanner();
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      clearAutoHide();
    };
  }, [clearAutoHide, hideBanner, revealBanner]);

  useEffect(() => {
    if (!visible) return;
    clearAutoHide();
    timerRef.current = window.setTimeout(() => {
      setVisible(false);
      setShowManualHint(false);
    }, AUTO_HIDE_MS);
    return clearAutoHide;
  }, [visible, timerKey, clearAutoHide]);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      clearAutoHide();
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setDeferredPrompt(null);
          hideBanner(true);
          return;
        }
      } catch {
        // Fall through to clean dismiss.
      }
      setDeferredPrompt(null);
      hideBanner(true);
      return;
    }

    setShowManualHint(true);
    setTimerKey((k) => k + 1);
  };

  if (!visible) return null;

  return (
    <aside
      role="region"
      aria-label="Install FolioPress app"
      className="fp-install-banner fixed left-1/2 z-[70] w-[calc(100%-1rem)] max-w-md overflow-hidden rounded-xl border border-blue-200/90 bg-white/95 shadow-[0_12px_32px_rgba(15,23,42,0.18)] backdrop-blur-md top-[max(0.5rem,env(safe-area-inset-top))]"
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        <img
          src={`${import.meta.env.BASE_URL}icon-192.png`}
          alt="FolioPress icon"
          width={40}
          height={40}
          className="h-10 w-10 shrink-0 rounded-lg shadow-sm"
        />

        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold tracking-tight text-slate-900">
            Install FolioPress
          </p>
          <p className="text-[11px] leading-tight text-slate-600">
            {showManualHint
              ? 'Tap browser menu (⋮) → Install app'
              : 'Save to your home screen for one-tap access'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!showManualHint && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:from-blue-900 hover:to-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>Install</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => hideBanner(true)}
            aria-label="Close install banner"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="h-0.5 w-full bg-blue-100">
        <div
          key={timerKey}
          className="fp-install-progress h-full w-full bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-600"
        />
      </div>
    </aside>
  );
}
