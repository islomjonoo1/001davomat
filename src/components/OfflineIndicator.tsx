import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && !navigator.onLine
  );

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[76px] md:bottom-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm apple-glass-sheet rounded-[16px] px-4 py-2.5 flex items-center justify-center gap-2.5 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Internet aloqasi yo‘q — oflayn rejim</span>
    </div>
  );
}
