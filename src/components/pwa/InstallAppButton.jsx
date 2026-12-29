import { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

function isRunningStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIosDevice() {
  if (typeof window === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function InstallAppButton({ variant = 'sidebar', className = '' }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(isRunningStandalone);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (installed) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setInstalled(true);
        }
      } finally {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowGuide(true);
  };

  const ios = isIosDevice();

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`flex w-full items-center gap-2.5 rounded-md border border-teal-500/40 bg-teal-600/20 px-3 py-2 text-sm font-medium text-teal-200 transition-colors hover:bg-teal-600/35 hover:text-white ${className}`}
        >
          <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          icon={Download}
          onClick={handleInstallClick}
          className={className}
        >
          Install App
        </Button>
      )}

      <Modal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        title="Install ClassBridge on Your Phone"
        description="Use ClassBridge like a real app — fullscreen, fast, and right on your home screen."
        footer={
          <Button variant="primary" onClick={() => setShowGuide(false)}>
            Got it
          </Button>
        }
      >
        {ios ? (
          <ol className="space-y-3 text-sm text-slate-700">
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
                1
              </span>
              <span>
                Tap the <Share className="inline h-4 w-4 text-teal-700" /> <strong>Share</strong> button
                at the bottom of Safari.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
                2
              </span>
              <span>
                Scroll down and tap <PlusSquare className="inline h-4 w-4 text-teal-700" />{' '}
                <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
                3
              </span>
              <span>
                Tap <strong>Add</strong> — ClassBridge will appear on your home screen like a normal app.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-sm text-slate-700">
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                1
              </span>
              <span>
                Open this website in <strong>Google Chrome</strong> (or Edge) on your Android phone.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                2
              </span>
              <span>
                Tap the <strong>⋮ menu</strong> in the top-right corner of the browser.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                3
              </span>
              <span>
                Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) to install it instantly.
              </span>
            </li>
          </ol>
        )}
      </Modal>
    </>
  );
}
