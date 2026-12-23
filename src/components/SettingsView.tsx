import { useEffect, useState, type FormEvent } from 'react';
import { Check, LogOut, Moon, Smartphone, Sun } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  LOCATION_LABELS,
  type ThemeMode,
  type UserProfile,
  type UserScheduleInput,
  type WorkLocation,
} from '../types/attendance';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  profile: UserProfile;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSaveSchedule: (input: UserScheduleInput) => Promise<void>;
  onSignOut: () => Promise<void>;
}

const LOCATIONS: WorkLocation[] = ['office', 'remote', 'field'];

export function SettingsView({
  profile,
  theme,
  onToggleTheme,
  onSaveSchedule,
  onSignOut,
}: SettingsViewProps) {
  const [workStart, setWorkStart] = useState(profile.workStart);
  const [workEnd, setWorkEnd] = useState(profile.workEnd);
  const [dailyGoalHours, setDailyGoalHours] = useState(
    String(Math.round((profile.dailyGoalMinutes / 60) * 10) / 10)
  );
  const [graceMinutes, setGraceMinutes] = useState(String(profile.graceMinutes));
  const [defaultLocation, setDefaultLocation] = useState<WorkLocation>(
    profile.defaultLocation
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setWorkStart(profile.workStart);
    setWorkEnd(profile.workEnd);
    setDailyGoalHours(String(Math.round((profile.dailyGoalMinutes / 60) * 10) / 10));
    setGraceMinutes(String(profile.graceMinutes));
    setDefaultLocation(profile.defaultLocation);
  }, [profile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (
      !BLUEPRINT_LIMITS.timePattern.test(workStart) ||
      !BLUEPRINT_LIMITS.timePattern.test(workEnd)
    ) {
      setError('Ish vaqtini to‘g‘ri HH:MM formatida kiriting.');
      return;
    }

    const goalMinutes = Math.round(Number(dailyGoalHours) * 60);
    if (
      !Number.isFinite(goalMinutes) ||
      goalMinutes < BLUEPRINT_LIMITS.dailyGoalMin ||
      goalMinutes > BLUEPRINT_LIMITS.dailyGoalMax
    ) {
      setError('Kunlik maqsad 1 dan 16 soatgacha bo‘lishi kerak.');
      return;
    }

    const grace = Math.round(Number(graceMinutes));
    if (
      !Number.isFinite(grace) ||
      grace < BLUEPRINT_LIMITS.graceMin ||
      grace > BLUEPRINT_LIMITS.graceMax
    ) {
      setError('Kechikish chegarasi 0 dan 120 daqiqagacha bo‘lishi kerak.');
      return;
    }

    setSaving(true);
    try {
      await onSaveSchedule({
        workStart,
        workEnd,
        dailyGoalMinutes: goalMinutes,
        graceMinutes: grace,
        defaultLocation,
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi.');
    } finally {
      setSaving(false);
    }
  };

  const initials = profile.displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.025em]">
          Sozlamalar
        </h1>
        <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mt-1">
          Ish jadvali, ko‘rinish va hisob boshqaruvi
        </p>
      </div>

      {/* Account Summary */}
      <section className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {profile.photoUrl ? (
            <img
              src={profile.photoUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover shrink-0 bg-[#F2F2F7] dark:bg-[#2C2C2E]"
            />
          ) : (
            <div className="apple-glass-icon apple-glass-icon-blue w-12 h-12 rounded-full font-semibold shrink-0">
              <span>{initials || 'F'}</span>
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[15px] font-semibold truncate">{profile.displayName}</p>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
              {profile.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onSignOut()}
          className="apple-btn-red-soft min-h-[42px] px-4 rounded-[12px] text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Chiqish
        </button>
      </section>

      {/* Work Schedule Form */}
      <section className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
        <h2 className="text-[15px] font-semibold tracking-tight mb-5">Ish jadvali</h2>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5">
                Ish boshlanishi
              </label>
              <input
                type="time"
                value={workStart}
                onChange={(e) => setWorkStart(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5">
                Ish tugashi
              </label>
              <input
                type="time"
                value={workEnd}
                onChange={(e) => setWorkEnd(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5">
                Kunlik maqsad (soat)
              </label>
              <input
                type="number"
                min={1}
                max={16}
                step={0.5}
                value={dailyGoalHours}
                onChange={(e) => setDailyGoalHours(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5">
                Kechikish chegarasi (daq)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                step={1}
                value={graceMinutes}
                onChange={(e) => setGraceMinutes(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5">
              Standart ish joyi
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-[12px] apple-segmented">
              {LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setDefaultLocation(loc)}
                  className={`min-h-[40px] px-2 rounded-[9px] text-xs font-medium transition-all whitespace-nowrap ${
                    defaultLocation === loc
                      ? 'apple-segmented-active'
                      : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                  }`}
                >
                  {LOCATION_LABELS[loc]}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#FF3B30] dark:text-[#FF453A]">{error}</p>
          )}

          <div className="flex items-center justify-between gap-4 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="apple-btn-primary min-h-[46px] px-6 rounded-[14px] disabled:opacity-60 text-sm font-semibold"
            >
              {saving ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}
            </button>

            {saved && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#248A3D] dark:text-[#30D158]">
                <Check className="w-4 h-4" />
                Saqlandi
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Appearance Toggle */}
      <section className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">Ko‘rinish</h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
            {theme === 'dark' ? 'Qorong‘u rejim faol' : 'Yorug‘ rejim faol'}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="apple-btn-glass min-h-[42px] px-4 rounded-[12px] text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4" />
              Yorug‘
            </>
          ) : (
            <>
              <Moon className="w-4 h-4" />
              Qorong‘u
            </>
          )}
        </button>
      </section>

      {/* Phone App Installation */}
      <section className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="apple-glass-icon w-10 h-10 rounded-[12px] shrink-0">
            <Smartphone className="w-[18px] h-[18px]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold tracking-tight">
              Telefon ilovasi
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Bosh ekranga qo‘shib, oddiy ilova kabi tez oching
            </p>
          </div>
        </div>

        <PWAInstallButton
          variant="compact"
          showInstalledBadge
          className="shrink-0"
        />
      </section>
    </div>
  );
}
