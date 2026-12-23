import { useEffect, useState } from 'react';
import {
  LogIn,
  LogOut,
  Coffee,
  Play,
  Pencil,
  Plus,
  ArrowRight,
  Building2,
  Home,
  Briefcase,
  Check,
  Users,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  LOCATION_LABELS,
  STATUS_LABELS,
  type AttendanceRecord,
  type Employee,
  type EmployeeLog,
  type UserProfile,
  type WorkLocation,
} from '../types/attendance';
import {
  formatClockFull,
  formatDurationCompact,
  formatDurationHMS,
  formatTimeHM,
  formatUzLongDate,
  getActiveBreakMs,
  getDateKey,
  getGreetingUz,
  getNetWorkedMs,
  getTotalBreakMs,
} from '../lib/dateUtils';

interface TodayViewProps {
  profile: UserProfile;
  records: AttendanceRecord[];
  employees: Employee[];
  employeeLogs: EmployeeLog[];
  nowMs: number;
  onCheckIn: (location: WorkLocation, note: string) => Promise<void>;
  onStartBreak: (record: AttendanceRecord) => Promise<void>;
  onEndBreak: (record: AttendanceRecord) => Promise<void>;
  onCheckOut: (record: AttendanceRecord, note: string) => Promise<void>;
  onSaveNoteOrLocation: (
    recordId: string,
    note: string,
    location: WorkLocation
  ) => Promise<void>;
  onEditRecord: (record: AttendanceRecord) => void;
  onOpenManualCreate: () => void;
  onOpenEmployees: () => void;
}

const LOCATION_OPTIONS: { id: WorkLocation; label: string; icon: typeof Building2 }[] = [
  { id: 'office', label: LOCATION_LABELS.office, icon: Building2 },
  { id: 'remote', label: LOCATION_LABELS.remote, icon: Home },
  { id: 'field', label: LOCATION_LABELS.field, icon: Briefcase },
];

export function TodayView({
  profile,
  records,
  employees,
  employeeLogs,
  nowMs,
  onCheckIn,
  onStartBreak,
  onEndBreak,
  onCheckOut,
  onSaveNoteOrLocation,
  onEditRecord,
  onOpenManualCreate,
  onOpenEmployees,
}: TodayViewProps) {
  const todayKey = getDateKey(nowMs);
  const activeShift = records.find((r) => r.status !== 'completed') ?? null;
  const todayRecords = records.filter((r) => r.date === todayKey);

  const [selectedLocation, setSelectedLocation] = useState<WorkLocation>(
    activeShift?.location ?? profile.defaultLocation
  );
  const [noteDraft, setNoteDraft] = useState(activeShift?.note ?? '');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [noteSaved, setNoteSaved] = useState(false);

  useEffect(() => {
    if (activeShift) {
      setSelectedLocation(activeShift.location);
      setNoteDraft(activeShift.note);
    } else {
      setSelectedLocation(profile.defaultLocation);
      setNoteDraft('');
    }
  }, [activeShift?.id, profile.defaultLocation]);

  const totalTodayWorkedMs = todayRecords.reduce(
    (sum, r) => sum + getNetWorkedMs(r, nowMs),
    0
  );
  const totalTodayBreakMs = todayRecords.reduce(
    (sum, r) => sum + getTotalBreakMs(r, nowMs),
    0
  );

  const activeWorkedMs = activeShift ? getNetWorkedMs(activeShift, nowMs) : 0;
  const activeBreakMs = activeShift ? getActiveBreakMs(activeShift, nowMs) : 0;

  const dailyGoalMs = profile.dailyGoalMinutes * 60_000;
  const progress = Math.min(1, dailyGoalMs > 0 ? totalTodayWorkedMs / dailyGoalMs : 0);
  const remainingMs = Math.max(0, dailyGoalMs - totalTodayWorkedMs);
  const firstCheckInToday =
    todayRecords.length > 0
      ? todayRecords[todayRecords.length - 1]
      : null;

  const ringSize = 212;
  const strokeWidth = 12;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const ringColor =
    activeShift?.status === 'on_break'
      ? '#FF9500'
      : activeShift?.status === 'active'
        ? '#34C759'
        : progress >= 1
          ? '#34C759'
          : '#007AFF';

  const statusText = activeShift
    ? activeShift.status === 'on_break'
      ? `${STATUS_LABELS.on_break} · ${formatDurationHMS(activeBreakMs)}`
      : `${STATUS_LABELS.active} · ${formatTimeHM(activeShift.checkInMs)} dan beri`
    : todayRecords.length > 0
      ? 'Bugungi smena yakunlangan'
      : 'Ish boshlanmagan';

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  };

  const handleNoteBlur = async () => {
    if (!activeShift) return;
    const trimmed = noteDraft.trim().slice(0, BLUEPRINT_LIMITS.noteMaxLength);
    if (trimmed === activeShift.note && selectedLocation === activeShift.location) return;
    await onSaveNoteOrLocation(activeShift.id, trimmed, selectedLocation);
    setNoteSaved(true);
    window.setTimeout(() => setNoteSaved(false), 1800);
  };

  const handleLocationChange = async (loc: WorkLocation) => {
    setSelectedLocation(loc);
    if (activeShift && loc !== activeShift.location) {
      await onSaveNoteOrLocation(activeShift.id, noteDraft, loc);
    }
  };

  const firstName = profile.displayName.split(' ')[0] || profile.displayName;

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Greeting & Date Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1">
            {formatUzLongDate(new Date(nowMs))}
          </p>
          <h1 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.025em] leading-tight">
            {getGreetingUz(new Date(nowMs))}, {firstName}
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#6E6E73] dark:text-[#98989D]">
          <span>Jadval:</span>
          <span className="font-mono tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
            {profile.workStart} – {profile.workEnd}
          </span>
          <span aria-hidden="true">·</span>
          <span>{profile.dailyGoalMinutes / 60} soatlik maqsad</span>
        </div>
      </div>

      {/* Primary Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Dominant Action Surface */}
        <section className="lg:col-span-7 bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[28px] p-6 sm:p-9 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-6">
              <span
                className={`text-sm font-medium ${
                  activeShift?.status === 'on_break'
                    ? 'text-[#D97706] dark:text-[#FF9F0A]'
                    : activeShift?.status === 'active'
                      ? 'text-[#248A3D] dark:text-[#30D158]'
                      : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                {statusText}
              </span>
              {activeShift?.isLate && (
                <span className="text-xs font-medium text-[#FF3B30] dark:text-[#FF453A] tabular-nums">
                  {activeShift.lateMinutes} daq kechikish
                </span>
              )}
            </div>

            {/* Live Clock Focal Anchor */}
            <div className="mb-8">
              <p className="font-mono tabular-nums text-[clamp(2.75rem,7vw,4.5rem)] font-medium tracking-[-0.04em] leading-none text-[#1D1D1F] dark:text-[#F5F5F7]">
                {activeShift
                  ? formatDurationHMS(activeWorkedMs)
                  : formatClockFull(nowMs)}
              </p>
              <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mt-3">
                {activeShift
                  ? activeShift.status === 'on_break'
                    ? `Hozir tanaffusdasiz · Joriy soat ${formatTimeHM(nowMs)}`
                    : `Faol smena · Joriy soat ${formatTimeHM(nowMs)}`
                  : todayRecords.length > 0
                    ? `Bugun jami ${formatDurationCompact(totalTodayWorkedMs)} ishlandi`
                    : 'Ish kunini boshlash uchun tugmani bosing'}
              </p>
            </div>

            {/* Work Location Segmented Control */}
            <div className="mb-7">
              <span className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
                Ish joyi
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-[14px] apple-segmented">
                {LOCATION_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = selectedLocation === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => void handleLocationChange(opt.id)}
                      className={`min-h-[42px] px-2 rounded-[10px] text-xs sm:text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-all apple-ease whitespace-nowrap ${
                        active
                          ? 'apple-segmented-active'
                          : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            {!activeShift ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  void runAction('checkin', () => onCheckIn(selectedLocation, noteDraft))
                }
                className="apple-btn-primary flex-1 min-h-[56px] px-6 rounded-[18px] disabled:opacity-60 text-[15px] font-semibold inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
              >
                <LogIn className="w-5 h-5" />
                {busyAction === 'checkin'
                  ? 'Saqlanmoqda...'
                  : todayRecords.length > 0
                    ? 'Yangi smena boshlash'
                    : 'Ishga keldim'}
              </button>
            ) : (
              <>
                {activeShift.status === 'active' ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction('break_start', () => onStartBreak(activeShift))
                    }
                    className="apple-btn-glass sm:flex-1 min-h-[56px] px-5 rounded-[18px] disabled:opacity-60 text-[15px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Coffee className="w-5 h-5 text-[#FF9500]" />
                    {busyAction === 'break_start' ? 'Boshlanmoqda...' : 'Tanaffus'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction('break_end', () => onEndBreak(activeShift))
                    }
                    className="apple-btn-green sm:flex-1 min-h-[56px] px-5 rounded-[18px] disabled:opacity-60 text-[15px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Play className="w-5 h-5" />
                    {busyAction === 'break_end' ? 'Qaytilmoqda...' : 'Tanaffusdan qaytdim'}
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    void runAction('checkout', () => onCheckOut(activeShift, noteDraft))
                  }
                  className="apple-btn-dark sm:flex-1 min-h-[56px] px-5 rounded-[18px] disabled:opacity-60 text-[15px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <LogOut className="w-5 h-5" />
                  {busyAction === 'checkout' ? 'Yakunlanmoqda...' : 'Ishdan ketdim'}
                </button>
              </>
            )}
          </div>
        </section>

        {/* Daily Progress Ring Surface */}
        <section className="lg:col-span-5 bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[28px] p-6 sm:p-8 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between">
            <h2 className="text-[15px] font-semibold tracking-tight">Bugungi progress</h2>
            <span className="text-xs font-mono tabular-nums text-[#6E6E73] dark:text-[#98989D]">
              {Math.round(progress * 100)}%
            </span>
          </div>

          <div className="relative my-6 flex items-center justify-center">
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              className="-rotate-90"
              aria-label="Kunlik ish vaqti progressi"
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={strokeWidth}
                className="text-[#F2F2F7] dark:text-[#2C2C2E]"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke={ringColor}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset,stroke] duration-500 apple-ease"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono tabular-nums text-2xl font-semibold tracking-tight">
                {formatDurationCompact(totalTodayWorkedMs)}
              </span>
              <span className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-1 tabular-nums">
                {remainingMs > 0
                  ? `Yana ${formatDurationCompact(remainingMs)}`
                  : 'Maqsad bajarildi'}
              </span>
            </div>
          </div>

          <div className="w-full grid grid-cols-3 gap-2 pt-5 border-t border-[#E5E5EA] dark:border-[#2C2C2E] text-center">
            <div>
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] mb-0.5">
                Kelish
              </p>
              <p className="font-mono tabular-nums text-sm font-medium">
                {firstCheckInToday ? formatTimeHM(firstCheckInToday.checkInMs) : '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] mb-0.5">
                Tanaffus
              </p>
              <p className="font-mono tabular-nums text-sm font-medium">
                {totalTodayBreakMs > 0 ? formatDurationCompact(totalTodayBreakMs) : '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] mb-0.5">
                Smenalar
              </p>
              <p className="font-mono tabular-nums text-sm font-medium">
                {todayRecords.length}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Note & Today's Timeline Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Quick Shift Note */}
        <section className="lg:col-span-5 bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <div className="flex items-center justify-between mb-3">
            <label
              htmlFor="shift-note"
              className="text-[15px] font-semibold tracking-tight"
            >
              Bugungi izoh
            </label>
            {noteSaved ? (
              <span className="inline-flex items-center gap-1 text-xs text-[#248A3D] dark:text-[#30D158]">
                <Check className="w-3.5 h-3.5" />
                Saqlandi
              </span>
            ) : (
              <span className="text-[11px] font-mono tabular-nums text-[#86868B]">
                {noteDraft.length}/{BLUEPRINT_LIMITS.noteMaxLength}
              </span>
            )}
          </div>
          <textarea
            id="shift-note"
            rows={4}
            maxLength={BLUEPRINT_LIMITS.noteMaxLength}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            onBlur={() => void handleNoteBlur()}
            placeholder="Bugungi asosiy vazifalar yoki muhim eslatmalar..."
            className="w-full rounded-[14px] bg-[#F2F2F7]/75 dark:bg-[#2C2C2E]/75 px-4 py-3 text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-[#007AFF] placeholder:text-[#86868B]"
          />
          <p className="text-xs text-[#86868B] mt-2">
            {activeShift
              ? 'Izoh maydonidan chiqqaningizda avtomatik saqlanadi.'
              : 'Smena boshlaganingizda bu izoh yozuvga biriktiriladi.'}
          </p>
        </section>

        {/* Today's Shift Log */}
        <section className="lg:col-span-7 bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[15px] font-semibold tracking-tight">
              Bugungi smenalar
            </h2>
            <button
              type="button"
              onClick={onOpenManualCreate}
              className="apple-btn-blue-soft min-h-[36px] px-3.5 rounded-[10px] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Qo‘lda kiritish
            </button>
          </div>

          {todayRecords.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#6E6E73] dark:text-[#98989D]">
                Bugun hali hech qanday yozuv yo‘q.
              </p>
              <p className="text-xs text-[#86868B] mt-1">
                Yuqoridagi “Ishga keldim” tugmasini bosib ish kunini boshlang.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E5EA] dark:divide-[#2C2C2E]">
              {todayRecords.map((rec) => {
                const netMs = getNetWorkedMs(rec, nowMs);
                const brkMs = getTotalBreakMs(rec, nowMs);
                return (
                  <div
                    key={rec.id}
                    className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-mono tabular-nums font-medium">
                        <span>{formatTimeHM(rec.checkInMs)}</span>
                        <span className="text-[#86868B]">→</span>
                        <span>
                          {rec.checkOutMs ? formatTimeHM(rec.checkOutMs) : 'Davom etmoqda'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6E6E73] dark:text-[#98989D] mt-1">
                        <span>{LOCATION_LABELS[rec.location]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{STATUS_LABELS[rec.status]}</span>
                        {brkMs > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Tanaffus {formatDurationCompact(brkMs)}</span>
                          </>
                        )}
                        {rec.isLate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#FF3B30] dark:text-[#FF453A]">
                              +{rec.lateMinutes} daq kech
                            </span>
                          </>
                        )}
                      </div>
                      {rec.note && (
                        <p className="text-xs text-[#86868B] mt-1 truncate max-w-md">
                          {rec.note}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-medium">
                        {formatDurationCompact(netMs)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditRecord(rec)}
                        aria-label="Smenani tahrirlash"
                        className="apple-btn-glass min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Team Attendance Quick Overview */}
      {(() => {
        const activeEmployees = employees.filter((e) => e.isActive);
        const todayEmpLogs = employeeLogs.filter((l) => l.date === todayKey);
        const workingEmpIds = new Set(
          todayEmpLogs.filter((l) => l.status !== 'completed').map((l) => l.employeeId)
        );
        const lateEmpIds = new Set(
          todayEmpLogs.filter((l) => l.isLate).map((l) => l.employeeId)
        );

        return (
          <section className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/75 dark:border-[#2C2C2E] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="apple-glass-icon apple-glass-icon-blue w-12 h-12 rounded-[15px] shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">
                  Ishchilar bugungi nazorati
                </h2>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5 tabular-nums">
                  {activeEmployees.length === 0
                    ? 'Hali ishchilar qo‘shilmagan · Keldi-ketdi va kechikishlarni nazorat qiling'
                    : `${activeEmployees.length} ta ishchi · ${workingEmpIds.size} ta hozir ishda · ${lateEmpIds.size} ta kechikkan`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenEmployees}
              className="apple-btn-glass min-h-[42px] px-4 rounded-[12px] text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {activeEmployees.length === 0 ? 'Ishchi qo‘shish' : 'Barchasini ko‘rish'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        );
      })()}
    </div>
  );
}
