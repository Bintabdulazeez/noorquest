import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function PwaPrompts() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW();
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem('nq-install-dismissed') === '1');
  const online = useOnline();

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setInstallEvt(e as BeforeInstallPromptEvent); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {!online && (
        <div role="status" className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-deep px-4 py-3 text-sm text-white shadow-lift">
          <WifiOff className="size-4 text-gold" /> You're offline. Saved pages still work; quiz answers will sync when you reconnect.
        </div>
      )}
      {needRefresh && (
        <div role="status" className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm shadow-lift">
          A new version of Noor Quest is ready.
          <Button size="sm" onClick={() => updateServiceWorker(true)}><RefreshCw /> Update</Button>
          <button aria-label="Dismiss" onClick={() => setNeedRefresh(false)}><X className="size-4" /></button>
        </div>
      )}
      {installEvt && !dismissed && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm shadow-lift">
          <Download className="size-4 text-purple-600" /> Install Noor Quest on this device?
          <Button size="sm" variant="gold" onClick={async () => { await installEvt.prompt(); setInstallEvt(null); }}>Install</Button>
          <button aria-label="Not now" onClick={() => { localStorage.setItem('nq-install-dismissed', '1'); setDismissed(true); }}><X className="size-4" /></button>
        </div>
      )}
    </div>
  );
}

export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}
