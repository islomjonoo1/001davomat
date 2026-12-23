import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coffee,
  Download,
  FileText,
  LogIn,
  LogOut,
  MapPin,
  MapPinOff,
  Pencil,
  Play,
  Plus,
  Search,
  UserPlus,
} from 'lucide-react';
import {
  LOCATION_LABELS,
  type Employee,
  type EmployeeLog,
} from '../types/attendance';
import {
  exportEmployeeAttendanceCsv,
  formatDurationCompact,
  formatHoursDecimal,
  formatTimeHM,
  formatUzShortDate,
  formatUzWeekday,
  getDateKey,
  getNetWorkedMs,
  getTotalBreakMs,
  shiftDateKey,
} from '../lib/dateUtils';

interface EmployeesViewProps {
  employees: Employee[];
  employeeLogs: EmployeeLog[];
  nowMs: number;
  onAddEmployee: () => void;
  onSelectEmployee: (emp: Employee) => void;
  onCheckInEmployee: (emp: Employee) => Promise<void>;
  onStartEmployeeBreak: (log: EmployeeLog) => Promise<void>;
  onEndEmployeeBreak: (log: EmployeeLog) => Promise<void>;
  onCheckOutEmployee: (log: EmployeeLog) => Promise<void>;
  onEditEmployeeLog: (log: EmployeeLog, emp: Employee) => void;
  onAddEmployeeLog: (emp: Employee, dateKey: string) => void;
  onOpenNote: (emp: Employee, log: EmployeeLog | null, dateKey: string) => void;
}

type StatusFilter = 'all' | 'working' | 'late' | 'no_location' | 'completed' | 'absent';

export function EmployeesView({
  employees,
  employeeLogs,
  nowMs,
  onAddEmployee,
  onSelectEmployee,
  onCheckInEmployee,
  onStartEmployeeBreak,
  onEndEmployeeBreak,
  onCheckOutEmployee,
  onEditEmployeeLog,
  onAddEmployeeLog,
  onOpenNote,
}: EmployeesViewProps) {
  const todayKey = getDateKey(nowMs);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const isToday = selectedDate === todayKey;

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees
      .filter((e) => e.isActive)
      .map((emp) => {
        const dayLogs = employeeLogs.filter(
          (l) => l.employeeId === emp.id && l.date === selectedDate
        );
        const activeLog = dayLogs.find((l) => l.status !== 'completed') ?? null;
        const primaryLog = activeLog ?? dayLogs[0] ?? null;
        const firstCheckIn = dayLogs.length > 0 ? dayLogs[dayLogs.length - 1] : null;
        const lastCompleted = dayLogs.find((l) => l.status === 'completed') ?? null;
        const totalWorkedMs = dayLogs.reduce((sum, l) => sum + getNetWorkedMs(l, nowMs), 0);
        const totalBreakMs = dayLogs.reduce((sum, l) => sum + getTotalBreakMs(l, nowMs), 0);
        const lateMinutes = firstCheckIn?.lateMinutes ?? 0;
        const isLate = Boolean(firstCheckIn?.isLate);

        const state: 'active' | 'on_break' | 'completed' | 'absent' = activeLog
          ? activeLog.status === 'on_break'
            ? 'on_break'
            : 'active'
          : dayLogs.length > 0
            ? 'completed'
            : 'absent';

        const hasNoLocation = dayLogs.some((l) => l.locationGranted === false);
        const gpsLog =
          dayLogs.find(
            (l) => l.locationGranted === true && l.latitude != null && l.longitude != null
          ) ?? null;
        const noLocLog = dayLogs.find((l) => l.locationGranted === false) ?? null;

        return {
          emp,
          dayLogs,
          activeLog,
          primaryLog,
          firstCheckIn,
          lastCompleted,
          totalWorkedMs,
          totalBreakMs,
          lateMinutes,
          isLate,
          hasNoLocation,
          gpsLog,
          noLocLog,
          state,
        };
      })
      .filter((row) => {
        if (filter === 'working' && row.state !== 'active' && row.state !== 'on_break') {
          return false;
        }
        if (filter === 'late' && !row.isLate) return false;
        if (filter === 'no_location' && !row.hasNoLocation) return false;
        if (filter === 'completed' && row.state !== 'completed') return false;
        if (filter === 'absent' && row.state !== 'absent') return false;
        if (q) {
          const hay = `${row.emp.fullName} ${row.emp.position} ${row.emp.department} ${row.emp.phone}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [employees, employeeLogs, selectedDate, filter, search, nowMs]);

  const counts = useMemo(() => {
    const activeEmployees = employees.filter((e) => e.isActive);
    let working = 0;
    let late = 0;
    let completed = 0;
    let absent = 0;
    let withGps = 0;
    let withoutGps = 0;

    for (const emp of activeEmployees) {
      const dayLogs = employeeLogs.filter(
        (l) => l.employeeId === emp.id && l.date === selectedDate
      );
      if (dayLogs.length === 0) {
        absent += 1;
        continue;
      }
      const first = dayLogs[dayLogs.length - 1];
      if (first?.isLate) late += 1;
      if (dayLogs.some((l) => l.locationGranted === true)) withGps += 1;
      if (dayLogs.some((l) => l.locationGranted === false)) withoutGps += 1;
      if (dayLogs.some((l) => l.status !== 'completed')) {
        working += 1;
      } else {
        completed += 1;
      }
    }

    return { total: activeEmployees.length, working, late, completed, absent, withGps, withoutGps };
  }, [employees, employeeLogs, selectedDate]);

  const runBusy = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const csvRows = rows.map((r) => {
      const statusText =
        r.state === 'active'
          ? 'Ishda'
          : r.state === 'on_break'
            ? 'Tanaffusda'
            : r.state === 'completed'
              ? r.isLate
                ? 'Kechikdi'
                : 'Ketgan'
              : 'Kelmagan';
      const locationStatus = r.gpsLog
        ? 'Lokatsiya bilan'
        : r.noLocLog
          ? 'Lokatsiyasiz (izoh bilan)'
          : r.primaryLog
            ? 'Kiritilmagan'
            : '';
      const coordinates =
        r.gpsLog && r.gpsLog.latitude != null && r.gpsLog.longitude != null
          ? `${r.gpsLog.latitude}, ${r.gpsLog.longitude}`
          : '';
      return {
        fullName: r.emp.fullName,
        position: r.emp.position,
        date: selectedDate,
        schedule: `${r.emp.workStart} - ${r.emp.workEnd}`,
        checkIn: r.firstCheckIn ? formatTimeHM(r.firstCheckIn.checkInMs) : '',
        checkOut:
          r.lastCompleted?.checkOutMs != null
            ? formatTimeHM(r.lastCompleted.checkOutMs)
            : '',
        breakMin: Math.round(r.totalBreakMs / 60_000),
        workedHours: formatHoursDecimal(r.totalWorkedMs),
        location: r.primaryLog ? LOCATION_LABELS[r.primaryLog.location] : '',
        status: statusText,
        lateMinutes: r.lateMinutes,
        locationStatus,
        coordinates,
        locationDeniedReason: r.noLocLog?.locationDeniedReason ?? '',
        note: r.primaryLog?.note ?? '',
      };
    });
    exportEmployeeAttendanceCsv(csvRows, selectedDate);
  };

  const renderStatus = (row: (typeof rows)[number]) => {
    if (row.state === 'on_break') {
      return {
        text: 'Tanaffusda',
        cls: 'text-[#B25E00] dark:text-[#FF9F0A]',
      };
    }
    if (row.state === 'active') {
      return {
        text: row.isLate ? `Ishda · +${row.lateMinutes} d kech` : 'Ishda · Vaqtida',
        cls: row.isLate
          ? 'text-[#FF3B30] dark:text-[#FF453A]'
          : 'text-[#1F7A36] dark:text-[#30D158]',
      };
    }
    if (row.state === 'completed') {
      return {
        text: row.isLate ? `Ketgan · +${row.lateMinutes} d kech` : 'Ketgan · Vaqtida',
        cls: row.isLate
          ? 'text-[#FF3B30] dark:text-[#FF453A]'
          : 'text-[#6E6E73] dark:text-[#98989D]',
      };
    }
    return {
      text: 'Kelmagan',
      cls: 'text-[#86868B]',
    };
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.025em]">
            Ishchilar
          </h1>
          <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mt-1">
            {formatUzShortDate(selectedDate)} · {formatUzWeekday(selectedDate)} · Xodimlar keldi-ketdi nazorati
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="apple-btn-glass min-h-[42px] px-4 rounded-[12px] text-sm font-medium inline-flex items-center gap-2 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
          <button
            type="button"
            onClick={onAddEmployee}
            className="apple-btn-primary min-h-[42px] px-4 rounded-[12px] text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            Ishchi qo‘shish
          </button>
        </div>
      </div>

      {/* 4-Column Summary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5">
            Jami ishchilar
          </p>
          <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight">
            {counts.total}
          </p>
        </div>
        <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5">
            Hozir ishda
          </p>
          <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight text-[#1F7A36] dark:text-[#30D158]">
            {counts.working}
          </p>
        </div>
        <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5">
            Kechikkan
          </p>
          <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight text-[#FF3B30] dark:text-[#FF453A]">
            {counts.late}
          </p>
        </div>
        <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5">
            Lokatsiya bilan / GPSsiz
          </p>
          <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight">
            <span>{counts.withGps}</span>
            <span className="text-[#86868B] font-normal mx-1">/</span>
            <span className={counts.withoutGps > 0 ? 'text-[#FF3B30] dark:text-[#FF453A]' : 'text-[#86868B]'}>
              {counts.withoutGps}
            </span>
          </p>
        </div>
      </section>

      {/* Date Navigation + Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Date Switcher */}
          <div className="inline-flex items-center gap-1 p-1 rounded-[12px] apple-segmented">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
              aria-label="Oldingi kun"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-[8px] hover:bg-white/70 dark:hover:bg-white/10 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              aria-label="Sanani tanlash"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="bg-transparent text-xs font-mono tabular-nums px-2 min-h-[34px] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
              aria-label="Keyingi kun"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-[8px] hover:bg-white/70 dark:hover:bg-white/10 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="apple-btn-blue-soft min-h-[42px] px-3.5 rounded-[12px] text-xs font-medium whitespace-nowrap"
            >
              Bugun
            </button>
          )}

          {/* Status Segmented Filter */}
          <div className="inline-flex flex-wrap p-1 rounded-[12px] apple-segmented">
            {(
              [
                ['all', 'Barchasi'],
                ['working', 'Ishda'],
                ['late', 'Kechikkan'],
                ['no_location', 'Lokatsiyasiz'],
                ['completed', 'Ketgan'],
                ['absent', 'Kelmagan'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[34px] px-3 rounded-[9px] text-xs font-medium transition-all whitespace-nowrap ${
                  filter === key
                    ? 'apple-segmented-active'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ism yoki lavozim..."
            className="w-full min-h-[42px] pl-10 pr-3.5 rounded-[12px] bg-white/75 dark:bg-[#1C1C1E]/75 backdrop-blur-xl text-sm border border-white/70 dark:border-[#2C2C2E] focus:outline-none focus:ring-2 focus:ring-[#007AFF] placeholder:text-[#86868B]"
          />
        </div>
      </div>

      {/* Main Employee Attendance List */}
      <section className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] overflow-hidden">
        {employees.filter((e) => e.isActive).length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="apple-glass-icon apple-glass-icon-blue w-16 h-16 rounded-[20px] mx-auto mb-4">
              <UserPlus className="w-7 h-7" />
            </div>
            <p className="text-[15px] font-semibold mb-1">
              Hali ishchilar qo‘shilmagan
            </p>
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D] max-w-sm mx-auto mb-6">
              Jamoangiz a’zolarini qo‘shib, har biri nechida kelgani, tanaffusga chiqqani va ketganini qulay kuzatib boring.
            </p>
            <button
              type="button"
              onClick={onAddEmployee}
              className="apple-btn-primary min-h-[46px] px-6 rounded-[14px] text-sm font-semibold inline-flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              Birinchi ishchini qo‘shish
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-[#6E6E73] dark:text-[#98989D]">
            Tanlangan filtr bo‘yicha ishchilar topilmadi.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5EA] dark:border-[#2C2C2E] text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                    <th className="py-3.5 pl-6 pr-4">Ishchi</th>
                    <th className="py-3.5 px-4">Jadval</th>
                    <th className="py-3.5 px-4">Keldi</th>
                    <th className="py-3.5 px-4">Ketdi</th>
                    <th className="py-3.5 px-4">Ishlangan</th>
                    <th className="py-3.5 px-4">Holat</th>
                    <th className="py-3.5 pl-4 pr-6 text-right">Boshqarish</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#2C2C2E]">
                  {rows.map((row) => {
                    const status = renderStatus(row);
                    const initials = row.emp.fullName
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase())
                      .join('');
                    const isBusy = busyId === row.emp.id || busyId === row.activeLog?.id;

                    return (
                      <tr
                        key={row.emp.id}
                        className="hover:bg-white/60 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <td className="py-3.5 pl-6 pr-4">
                          <button
                            type="button"
                            onClick={() => onSelectEmployee(row.emp)}
                            className="flex items-center gap-3 text-left group min-w-0"
                          >
                            <div className="apple-glass-icon apple-glass-icon-blue w-10 h-10 rounded-full text-xs font-semibold shrink-0">
                              <span>{initials || 'I'}</span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold group-hover:text-[#007AFF] transition-colors truncate">
                                {row.emp.fullName}
                              </p>
                              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
                                {row.emp.position}
                                {row.emp.department ? ` · ${row.emp.department}` : ''}
                              </p>
                              {row.gpsLog &&
                                row.gpsLog.latitude != null &&
                                row.gpsLog.longitude != null && (
                                  <a
                                    href={`https://www.google.com/maps?q=${row.gpsLog.latitude},${row.gpsLog.longitude}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 text-[11px] text-[#3C3C43] dark:text-white/75 hover:underline mt-0.5 font-mono tabular-nums"
                                  >
                                    <MapPin className="w-3 h-3 shrink-0" />
                                    GPS: {row.gpsLog.latitude.toFixed(4)}, {row.gpsLog.longitude.toFixed(4)}
                                  </a>
                                )}
                              {!row.gpsLog && row.noLocLog && (
                                <p className="inline-flex items-start gap-1 text-[11px] text-[#FF3B30] dark:text-[#FF453A] mt-0.5 max-w-[230px]">
                                  <MapPinOff className="w-3 h-3 shrink-0 mt-0.5" />
                                  <span className="truncate">
                                    Lokatsiyasiz: {row.noLocLog.locationDeniedReason}
                                  </span>
                                </p>
                              )}
                              {row.primaryLog?.note && (
                                <p className="text-xs text-[#3C3C43] dark:text-white/70 mt-0.5 truncate max-w-[230px]">
                                  {row.primaryLog.note}
                                </p>
                              )}
                            </div>
                          </button>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                          {row.emp.workStart} – {row.emp.workEnd}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-sm whitespace-nowrap">
                          {row.firstCheckIn ? formatTimeHM(row.firstCheckIn.checkInMs) : '—'}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-sm whitespace-nowrap text-[#6E6E73] dark:text-[#98989D]">
                          {row.lastCompleted?.checkOutMs != null
                            ? formatTimeHM(row.lastCompleted.checkOutMs)
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-sm font-medium whitespace-nowrap">
                          {row.totalWorkedMs > 0
                            ? formatDurationCompact(row.totalWorkedMs)
                            : '—'}
                        </td>
                        <td className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${status.cls}`}>
                          {status.text}
                        </td>
                        <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {row.state === 'absent' && isToday && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void runBusy(row.emp.id, () => onCheckInEmployee(row.emp))
                                }
                                className="apple-btn-green-soft min-h-[34px] px-3 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                <LogIn className="w-3.5 h-3.5" />
                                {isToday && busyId === row.emp.id ? 'GPS...' : 'Keldi'}
                              </button>
                            )}
                            {row.state === 'absent' && !isToday && (
                              <button
                                type="button"
                                onClick={() => onAddEmployeeLog(row.emp, selectedDate)}
                                className="apple-btn-blue-soft min-h-[34px] px-3 rounded-[10px] text-xs font-medium inline-flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Kiritish
                              </button>
                            )}
                            {row.state === 'active' && row.activeLog && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void runBusy(row.activeLog!.id, () =>
                                      onStartEmployeeBreak(row.activeLog!)
                                    )
                                  }
                                  className="apple-btn-orange min-h-[34px] px-2.5 rounded-[10px] text-xs font-medium inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <Coffee className="w-3.5 h-3.5" />
                                  Tanaffus
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void runBusy(row.activeLog!.id, () =>
                                      onCheckOutEmployee(row.activeLog!)
                                    )
                                  }
                                  className="apple-btn-dark min-h-[34px] px-3 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <LogOut className="w-3.5 h-3.5" />
                                  Ketdi
                                </button>
                              </>
                            )}
                            {row.state === 'on_break' && row.activeLog && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void runBusy(row.activeLog!.id, () =>
                                      onEndEmployeeBreak(row.activeLog!)
                                    )
                                  }
                                  className="apple-btn-green-soft min-h-[34px] px-2.5 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                  Qaytdi
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void runBusy(row.activeLog!.id, () =>
                                      onCheckOutEmployee(row.activeLog!)
                                    )
                                  }
                                  className="apple-btn-dark min-h-[34px] px-3 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <LogOut className="w-3.5 h-3.5" />
                                  Ketdi
                                </button>
                              </>
                            )}
                            {(row.primaryLog || isToday) && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenNote(row.emp, row.primaryLog, selectedDate)
                                }
                                className="apple-btn-glass min-h-[34px] px-2.5 rounded-[10px] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                {isToday ? 'Bugun nimalar qildim' : 'Nimalar qilindi'}
                              </button>
                            )}
                            {row.primaryLog && (
                              <button
                                type="button"
                                onClick={() => onEditEmployeeLog(row.primaryLog!, row.emp)}
                                aria-label="Vaqtni tahrirlash"
                                className="apple-btn-glass min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-full"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Tappable Rows */}
            <div className="md:hidden divide-y divide-[#E5E5EA] dark:divide-[#2C2C2E]">
              {rows.map((row) => {
                const status = renderStatus(row);
                const isBusy = busyId === row.emp.id || busyId === row.activeLog?.id;
                return (
                  <div key={row.emp.id} className="px-4 py-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectEmployee(row.emp)}
                        className="text-left min-w-0"
                      >
                        <p className="text-[15px] font-semibold truncate">
                          {row.emp.fullName}
                        </p>
                        <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5 truncate">
                          {row.emp.position} · {row.emp.workStart}–{row.emp.workEnd}
                        </p>
                      </button>
                      <span className={`text-xs font-medium whitespace-nowrap ${status.cls}`}>
                        {status.text}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-[#6E6E73] dark:text-[#98989D]">
                      <span>
                        Keldi: {row.firstCheckIn ? formatTimeHM(row.firstCheckIn.checkInMs) : '—'}
                      </span>
                      <span>
                        Ketdi:{' '}
                        {row.lastCompleted?.checkOutMs != null
                          ? formatTimeHM(row.lastCompleted.checkOutMs)
                          : '—'}
                      </span>
                      <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {row.totalWorkedMs > 0
                          ? formatDurationCompact(row.totalWorkedMs)
                          : '—'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {row.state === 'absent' && isToday && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void runBusy(row.emp.id, () => onCheckInEmployee(row.emp))
                          }
                          className="apple-btn-green-soft flex-1 min-h-[42px] rounded-[12px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <LogIn className="w-4 h-4" />
                          {isToday && busyId === row.emp.id ? 'GPS...' : 'Keldi'}
                        </button>
                      )}
                      {row.state === 'absent' && !isToday && (
                        <button
                          type="button"
                          onClick={() => onAddEmployeeLog(row.emp, selectedDate)}
                          className="apple-btn-blue-soft flex-1 min-h-[42px] rounded-[12px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <Plus className="w-4 h-4" />
                          Vaqtni kiritish
                        </button>
                      )}
                      {row.state === 'active' && row.activeLog && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runBusy(row.activeLog!.id, () =>
                                onStartEmployeeBreak(row.activeLog!)
                              )
                            }
                            className="apple-btn-orange flex-1 min-h-[42px] rounded-[12px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <Coffee className="w-4 h-4" />
                            Tanaffus
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runBusy(row.activeLog!.id, () =>
                                onCheckOutEmployee(row.activeLog!)
                              )
                            }
                            className="apple-btn-dark flex-1 min-h-[42px] rounded-[12px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <LogOut className="w-4 h-4" />
                            Ketdi
                          </button>
                        </>
                      )}
                      {row.state === 'on_break' && row.activeLog && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runBusy(row.activeLog!.id, () =>
                                onEndEmployeeBreak(row.activeLog!)
                              )
                            }
                            className="apple-btn-green-soft flex-1 min-h-[42px] rounded-[12px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <Play className="w-4 h-4" />
                            Qaytdi
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runBusy(row.activeLog!.id, () =>
                                onCheckOutEmployee(row.activeLog!)
                              )
                            }
                            className="apple-btn-dark flex-1 min-h-[42px] rounded-[12px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <LogOut className="w-4 h-4" />
                            Ketdi
                          </button>
                        </>
                      )}
                      {row.primaryLog && (
                        <button
                          type="button"
                          onClick={() => onEditEmployeeLog(row.primaryLog!, row.emp)}
                          aria-label="Vaqtni tahrirlash"
                          className="apple-btn-glass min-h-[42px] min-w-[42px] flex items-center justify-center rounded-[12px]"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {row.gpsLog &&
                      row.gpsLog.latitude != null &&
                      row.gpsLog.longitude != null && (
                        <a
                          href={`https://www.google.com/maps?q=${row.gpsLog.latitude},${row.gpsLog.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#3C3C43] dark:text-white/75 hover:underline font-mono tabular-nums"
                        >
                          <MapPin className="w-3 h-3 shrink-0" />
                          GPS: {row.gpsLog.latitude.toFixed(4)}, {row.gpsLog.longitude.toFixed(4)}
                        </a>
                      )}
                    {!row.gpsLog && row.noLocLog && (
                      <p className="flex items-start gap-1 text-[11px] text-[#FF3B30] dark:text-[#FF453A] leading-relaxed">
                        <MapPinOff className="w-3 h-3 shrink-0 mt-0.5" />
                        <span>Lokatsiyasiz: {row.noLocLog.locationDeniedReason}</span>
                      </p>
                    )}

                    {row.primaryLog?.note && (
                      <p className="text-xs text-[#3C3C43] dark:text-white/75 line-clamp-2 leading-relaxed">
                        {row.primaryLog.note}
                      </p>
                    )}

                    {(row.primaryLog || isToday) && (
                      <button
                        type="button"
                        onClick={() => onOpenNote(row.emp, row.primaryLog, selectedDate)}
                        className="apple-btn-glass w-full min-h-[40px] px-3.5 rounded-[12px] text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        {isToday ? 'Bugun nimalar qildim' : 'Nimalar qilindi'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
