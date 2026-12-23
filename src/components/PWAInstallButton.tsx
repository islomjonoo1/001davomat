import { useState } from 'react';
import {
  Check,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'default' | 'compact';
  showInstalledBadge?: boolean;
  className?: string;
}

export function PWAInstallButton({
  variant = 'default',
  showInstalledBadge = false,
  className = '',
}: PWAInstallButtonProps) {
  const { canNativeInstall, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (!showInstalledBadge) return null;
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] ${className}`}
      >
        <Check className="w-4 h-4 shrink-0" />
        O‘rnatilgan
      </span>
    );
  }

  const handleClick = async () => {
    if (canNativeInstall) {
      const outcome = await install();
      if (outcome !== 'unavailable') return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`${
          variant === 'compact'
            ? 'apple-btn-glass min-h-[42px] px-4 rounded-[12px] text-sm font-medium'
            : 'apple-btn-glass min-h-[50px] px-5 rounded-[16px] text-[15px] font-medium'
        } inline-flex items-center justify-center gap-2.5 whitespace-nowrap ${className}`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Ilovani o‘rnatish</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] apple-glass-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div
            className="apple-glass-sheet w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] p-6 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="apple-glass-icon w-10 h-10 rounded-[12px] shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="pwa-guide-title"
                    className="text-[17px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    Telefonga o‘rnatish
                  </h2>
                  <p className="text-xs text-[#4A5568] dark:text-[#B6C2D4] mt-0.5">
                    {isIOS ? 'iPhone / iPad (Safari)' : 'Android / Kompyuter (Chrome)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Yopish"
                className="apple-btn-glass w-9 h-9 rounded-full flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-[#1D1D1F] dark:text-[#E5E7EB] mb-6">
                <li className="flex items-center gap-3">
                  <span className="apple-glass-icon w-8 h-8 rounded-[10px] text-xs font-semibold shrink-0">
                    1
                  </span>
                  <span>
                    Safari pastki panelidagi{' '}
                    <span className="inline-flex items-center align-middle mx-0.5 font-semibold">
                      <Share className="w-4 h-4 mr-1" />
                      Ulashish
                    </span>{' '}
                    tugmasini bosing.
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="apple-glass-icon w-8 h-8 rounded-[10px] text-xs font-semibold shrink-0">
                    2
                  </span>
                  <span>
                    Ro‘yxatdan{' '}
                    <span className="inline-flex items-center align-middle mx-0.5 font-semibold">
                      <PlusSquare className="w-4 h-4 mr-1" />
                      Bosh ekranga qo‘shish
                    </span>{' '}
                    bandini tanlang.
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="apple-glass-icon w-8 h-8 rounded-[10px] text-xs font-semibold shrink-0">
                    3
                  </span>
                  <span>
                    Yuqori o‘ng burchakdagi <strong className="font-semibold">Qo‘shish</strong>{' '}
                    tugmasini bosing.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-[#1D1D1F] dark:text-[#E5E7EB] mb-6">
                <li className="flex items-center gap-3">
                  <span className="apple-glass-icon w-8 h-8 rounded-[10px] text-xs font-semibold shrink-0">
                    1
                  </span>
                  <span>
                    Brauzerni alohida oynada oching va yuqori o‘ngdagi{' '}
                    <span className="inline-flex items-center align-middle mx-0.5 font-semibold">
                      <MoreVertical className="w-4 h-4" />
                      menyu
                    </span>{' '}
                    tugmasini bosing.
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="apple-glass-icon w-8 h-8 rounded-[10px] text-xs font-semibold shrink-0">
                    2
                  </span>
                  <span>
                    <strong className="font-semibold">Ilovani o‘rnatish</strong> yoki{' '}
                    <strong className="font-semibold">Bosh ekranga qo‘shish</strong> bandini tanlang.
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="apple-glass-icon w-8 h-8 rounded-[10px] text-xs font-semibold shrink-0">
                    3
                  </span>
                  <span>
                    Tasdiqlash tugmasini bosing — <strong className="font-semibold">Davomat</strong>{' '}
                    ekraningizda alohida ilova bo‘lib chiqadi.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="apple-btn-primary w-full min-h-[46px] rounded-[14px] text-sm font-semibold"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}
    </>
  );
}
