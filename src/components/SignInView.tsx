import { useState } from 'react';
import { Clock, BarChart3, ShieldCheck, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/attendance';
import { WinterBackdrop } from './WinterBackdrop';
import { PWAInstallButton } from './PWAInstallButton';

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  error: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const HERO_IMAGE = '/src/assets/images/davomat_workspace_hero_1798007732696.jpg';

export function SignInView({ onSignIn, error, theme, onToggleTheme }: SignInViewProps) {
  const [loading, setLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative text-[#1D1D1F] dark:text-[#F5F5F7] flex flex-col">
      <WinterBackdrop theme={theme} />
      <header className="w-full max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <span className="text-lg font-semibold tracking-tight whitespace-nowrap shrink-0">
          Davomat
        </span>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Yorug‘ rejim' : 'Qorong‘u rejim'}
          className="apple-btn-glass min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 md:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center bg-white/62 dark:bg-[#111827]/56 backdrop-blur-2xl backdrop-saturate-[180%] rounded-[28px] p-7 sm:p-9 border border-white/75 dark:border-white/15 shadow-[0_16px_48px_rgba(0,0,0,0.08)]">
            <p className="text-xs font-medium text-[#4A5568] dark:text-[#B6C2D4] mb-4">
              Ish vaqti hisobi · Sodda va qulay
            </p>
            <h1 className="text-[clamp(2rem,3.6vw,3.1rem)] font-semibold tracking-[-0.03em] leading-[1.08] [text-wrap:balance] mb-5">
              Ishga keldi-ketdi endi bir bosishda.
            </h1>
            <p className="text-[15px] leading-[1.6] text-[#4A5568] dark:text-[#CBD5E1] max-w-md mb-8">
              O‘zingiz va ishchilaringizning kelish, tanaffus va ketish vaqtlarini aniq qayd eting. Barcha yozuvlar xavfsiz saqlanadi va istalgan qurilmadan ko‘rinadi.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
              <button
                type="button"
                onClick={handleLogin}
                disabled={loading}
                className="apple-btn-primary min-h-[50px] px-7 rounded-[16px] disabled:opacity-60 text-[15px] font-medium inline-flex items-center justify-center gap-3 whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.8 10.2h-9.8v3.9h5.6c-.2 1.3-1.5 3.9-5.6 3.9-3.4 0-6.1-2.8-6.1-6.2s2.7-6.2 6.1-6.2c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 2.9 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.3-.2-2z"
                  />
                </svg>
                {loading ? 'Kirilmoqda...' : 'Google bilan kirish'}
              </button>
              <PWAInstallButton />
            </div>

            {error && (
              <p className="text-sm text-[#FF3B30] dark:text-[#FF453A] mt-2">
                {error}
              </p>
            )}

            <div className="mt-10 pt-8 border-t border-[#E5E5EA]/70 dark:border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <div className="apple-glass-icon apple-glass-icon-blue w-10 h-10 rounded-[12px] mb-2.5">
                  <Clock className="w-[18px] h-[18px]" />
                </div>
                <p className="text-sm font-medium mb-0.5">Jonli taymer</p>
                <p className="text-xs text-[#556070] dark:text-[#A3B1C6] leading-relaxed">
                  Smena va tanaffus soniyma-soniya
                </p>
              </div>
              <div>
                <div className="apple-glass-icon apple-glass-icon-blue w-10 h-10 rounded-[12px] mb-2.5">
                  <BarChart3 className="w-[18px] h-[18px]" />
                </div>
                <p className="text-sm font-medium mb-0.5">Aniq hisobot</p>
                <p className="text-xs text-[#556070] dark:text-[#A3B1C6] leading-relaxed">
                  Haftalik tahlil va CSV eksport
                </p>
              </div>
              <div>
                <div className="apple-glass-icon apple-glass-icon-blue w-10 h-10 rounded-[12px] mb-2.5">
                  <ShieldCheck className="w-[18px] h-[18px]" />
                </div>
                <p className="text-sm font-medium mb-0.5">Shaxsiy saqlash</p>
                <p className="text-xs text-[#556070] dark:text-[#A3B1C6] leading-relaxed">
                  Ma’lumotlar faqat sizga ko‘rinadi
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex">
            <div className="w-full rounded-[28px] overflow-hidden bg-[#E9E9EE] dark:bg-[#1C1C1E] shadow-[0_20px_60px_rgba(0,0,0,0.08)] dark:shadow-none dark:border dark:border-[#2C2C2E] relative min-h-[280px] lg:min-h-[460px]">
              {!imgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Zamonaviy minimalist ish stoli va soat"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F5F5F7] to-[#E5E5EA] dark:from-[#1C1C1E] dark:to-[#2C2C2E] p-12">
                  <div className="text-center">
                    <Clock className="w-12 h-12 text-[#007AFF] mx-auto mb-3 opacity-80" />
                    <p className="font-mono tabular-nums text-4xl font-medium tracking-tight">
                      08:00
                    </p>
                  </div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/45 via-black/15 to-transparent flex items-end p-6">
                <div className="text-white">
                  <p className="text-xs opacity-85">Ish tartibi · 08:00 – 18:00</p>
                  <p className="text-sm font-medium mt-0.5">
                    Har kungi vaqtingiz tartib va aniqlik bilan
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
