import { useMemo, useState } from 'react';
import { MapPinOff } from 'lucide-react';
import {
  LOCATION_LABELS,
  type AttendanceRecord,
  type Employee,
  type EmployeeLog,
  type WorkLocation,
} from '../types/attendance';
import {
  formatDurationCompact,
  formatHoursDecimal,
  formatTimeHM,
  formatUzShortDate,
  getLastNDaysKeys,
  getNetWorkedMs,
  getStartOfMonthDateKey,
  getStartOfWeekDateKey,
  getTotalBreakMs,
  parseDateKey,
  UZ_WEEKDAYS_SHORT,
} from '../lib/dateUtils';

interface StatsViewProps {
  records: AttendanceRecord[];
  employees: Employee[];
  employeeLogs: EmployeeLog[];
  nowMs: number;
  dailyGoalMinutes: number;
}

type RangeMode = '7d' | 'month';

export function StatsView({
  records,
  employees,
  employeeLogs,
  nowMs,
  dailyGoalMinutes,
}: StatsViewProps) {
  const [range, setRange] = useState<RangeMode>('7d');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const dailyGoalHours = dailyGoalMinutes / 60;

  const { rangeRecords, totalWorkedMs, totalBreakMs, workedDaysCount, onTimeRate, overtimeMs, chartDays, locationBreakdown } =
    useMemo(() => {
      const nowDate = new Date(nowMs);
      const startKey =
        range === '7d'
          ? getLastNDaysKeys(7, nowDate)[0]
          : getStartOfMonthDateKey(nowDate);
      const weekStart = getStartOfWeekDateKey(nowDate);

      const scoped = records.filter((r) => r.date >= startKey);
      const totalsByDay = new Map<string, number>();

      let workedSum = 0;
      let breakSum = 0;
      let onTimeCount = 0;
      const locCounts: Record<WorkLocation, number> = {
        office: 0,
        remote: 0,
        field: 0,
      };

      for (const r of scoped) {
        const net = getNetWorkedMs(r, nowMs);
        workedSum += net;
        breakSum += getTotalBreakMs(r, nowMs);
        totalsByDay.set(r.date, (totalsByDay.get(r.date) ?? 0) + net);
        if (!r.isLate) onTimeCount += 1;
        locCounts[r.location] += 1;
      }

      let overtime = 0;
      for (const ms of totalsByDay.values()) {
        const goalMs = dailyGoalMinutes * 60_000;
        if (ms > goalMs) {
          overtime += ms - goalMs;
        }
      }

      const days =
        range === '7d'
          ? getLastNDaysKeys(7, nowDate)
          : getLastNDaysKeys(Math.max(14, Math.min(31, nowDate.getDate())), nowDate).filter(
              (k) => k >= startKey || k >= weekStart
            );

      const chart = days.map((key) => {
        const ms = totalsByDay.get(key) ?? 0;
        const d = parseDateKey(key);
        return {
          key,
          label: range === '7d' ? UZ_WEEKDAYS_SHORT[d.getDay()] : String(d.getDate()),
          fullDate: formatUzShortDate(key),
          hours: ms / 3_600_000,
          ms,
        };
      });

      const totalShifts = scoped.length;
      const locList: { id: WorkLocation; label: string; count: number; pct: number }[] = (
        ['office', 'remote', 'field'] as WorkLocation[]
      ).map((id) => ({
        id,
        label: LOCATION_LABELS[id],
        count: locCounts[id],
        pct: totalShifts > 0 ? Math.round((locCounts[id] / totalShifts) * 100) : 0,
      }));

      return {
        rangeRecords: scoped,
        totalWorkedMs: workedSum,
        totalBreakMs: breakSum,
        workedDaysCount: totalsByDay.size,
        onTimeRate: totalShifts > 0 ? Math.round((onTimeCount / totalShifts) * 100) : null,
        overtimeMs: overtime,
        chartDays: chart,
        locationBreakdown: locList,
      };
    }, [records, range, nowMs, dailyGoalMinutes]);

  const avgDailyMs = workedDaysCount > 0 ? totalWorkedMs / workedDaysCount : 0;
  const maxChartHours = Math.max(
    dailyGoalHours + 2,
    ...chartDays.map((d) => d.hours),
    4
  );
  const goalLinePercent = Math.min(95, (dailyGoalHours / maxChartHours) * 100);
  const hoveredDay = chartDays.find((d) => d.key === hoveredKey) ?? null;

  const teamStats = useMemo(() => {
    const nowDate = new Date(nowMs);
    const startKey =
      range === '7d'
        ? getLastNDaysKeys(7, nowDate)[0]
        : getStartOfMonthDateKey(nowDate);
    const scoped = employeeLogs.filter((l) => l.date >= startKey);
    const empMap = new Map(employees.map((e) => [e.id, e]));

    let withGps = 0;
    let withoutGps = 0;
    let lateShifts = 0;
    let totalMs = 0;

    const perEmp = new Map<
      string,
      {
        emp: Employee;
        shifts: number;
        late: number;
        withGps: number;
        withoutGps: number;
        workedMs: number;
      }
    >();

    for (const log of scoped) {
      const emp = empMap.get(log.employeeId);
      const net = getNetWorkedMs(log, nowMs);
      totalMs += net;
      if (log.isLate) lateShifts += 1;
      if (log.locationGranted === true) withGps += 1;
      if (log.locationGranted === false) withoutGps += 1;

      if (emp) {
        const entry = perEmp.get(emp.id) ?? {
          emp,
          shifts: 0,
          late: 0,
          withGps: 0,
          withoutGps: 0,
          workedMs: 0,
        };
        entry.shifts += 1;
        if (log.isLate) entry.late += 1;
        if (log.locationGranted === true) entry.withGps += 1;
        if (log.locationGranted === false) entry.withoutGps += 1;
        entry.workedMs += net;
        perEmp.set(emp.id, entry);
      }
    }

    const totalGeoChecked = withGps + withoutGps;
    const gpsRate =
      totalGeoChecked > 0 ? Math.round((withGps / totalGeoChecked) * 100) : null;
    const lateRate =
      scoped.length > 0 ? Math.round((lateShifts / scoped.length) * 100) : null;

    const noLocationExceptions = scoped
      .filter((l) => l.locationGranted === false)
      .slice(0, 10)
      .map((l) => ({
        log: l,
        empName: empMap.get(l.employeeId)?.fullName ?? 'Ishchi',
      }));

    const employeeRows = Array.from(perEmp.values()).sort(
      (a, b) => b.workedMs - a.workedMs
    );

    return {
      totalShifts: scoped.length,
      totalMs,
      withGps,
      withoutGps,
      lateShifts,
      gpsRate,
      lateRate,
      employeeRows,
      noLocationExceptions,
    };
  }, [employees, employeeLogs, range, nowMs]);

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.025em]">
            Statistika
          </h1>
          <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mt-1">
            {range === '7d' ? 'So‘nggi 7 kunlik ko‘rsatkichlar' : 'Joriy oydagi umumiy holat'}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-[12px] apple-segmented self-start sm:self-auto">
          {(
            [
              ['7d', '7 kun'],
              ['month', 'Shu oy'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`min-h-[36px] px-4 rounded-[9px] text-xs font-medium transition-all whitespace-nowrap ${
                range === key
                  ? 'apple-segmented-active'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
            Jami ishlangan
          </p>
          <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight">
            {formatHoursDecimal(totalWorkedMs)}
            <span className="text-sm font-sans font-normal text-[#6E6E73] dark:text-[#98989D] ml-1">
              soat
            </span>
          </p>
        </div>

        <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
            Ish kunlari
          </p>
          <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight">
            {workedDaysCount}
            <span className="text-sm font-sans font-normal text-[#6E6E73] dark:text-[#98989D] ml-1">
              kun
            </span>
          </p>
        </div>

        <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
            O‘rtacha kunlik
          </p>
          <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight">
            {workedDaysCount > 0 ? formatHoursDecimal(avgDailyMs) : '0.0'}
            <span className="text-sm font-sans font-normal text-[#6E6E73] dark:text-[#98989D] ml-1">
              soat
            </span>
          </p>
        </div>

        <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
            Vaqtida kelish
          </p>
          <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight">
            {onTimeRate != null ? `${onTimeRate}%` : '—'}
          </p>
        </div>
      </section>

      {/* Main Chart + Breakdown Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Screen Time Style Vertical Bar Chart */}
        <section className="lg:col-span-8 bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] p-6 sm:p-7 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">
                Kunlik ish vaqti
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5 tabular-nums">
                {hoveredDay
                  ? `${hoveredDay.fullDate} · ${formatDurationCompact(hoveredDay.ms)}`
                  : `Kunlik maqsad: ${dailyGoalHours} soat`}
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs text-[#6E6E73] dark:text-[#98989D]">
              Maks {maxChartHours.toFixed(0)} s
            </span>
          </div>

          <div className="relative h-56 mt-auto flex items-end justify-between gap-1.5 sm:gap-3 pt-4">
            {/* Daily Goal Dashed Reference Line */}
            <div
              className="absolute inset-x-0 border-t border-dashed border-[#007AFF]/45 pointer-events-none"
              style={{ bottom: `calc(${goalLinePercent}% + 24px)` }}
              aria-hidden="true"
            />

            {chartDays.map((day) => {
              const heightPct =
                day.hours > 0 ? Math.max(4, Math.min(100, (day.hours / maxChartHours) * 100)) : 2;
              const metGoal = day.hours >= dailyGoalHours;
              const isHovered = hoveredKey === day.key;

              return (
                <button
                  key={day.key}
                  type="button"
                  onMouseEnter={() => setHoveredKey(day.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onFocus={() => setHoveredKey(day.key)}
                  onBlur={() => setHoveredKey(null)}
                  aria-label={`${day.fullDate}: ${formatDurationCompact(day.ms)}`}
                  className="flex-1 h-full flex flex-col justify-end items-center gap-2 group focus:outline-none"
                >
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[36px] rounded-t-[8px] rounded-b-[4px] transition-all duration-200 apple-ease ${
                        day.hours === 0
                          ? 'bg-[#F2F2F7] dark:bg-[#2C2C2E]'
                          : metGoal
                            ? 'bg-[#34C759]'
                            : 'bg-[#007AFF]'
                      } ${isHovered ? 'opacity-100 scale-x-[1.06]' : day.hours > 0 ? 'opacity-90' : 'opacity-80'}`}
                    />
                  </div>
                  <span
                    className={`font-mono tabular-nums text-[11px] leading-none h-4 transition-colors ${
                      isHovered
                        ? 'text-[#1D1D1F] dark:text-white font-semibold'
                        : 'text-[#86868B]'
                    }`}
                  >
                    {day.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Secondary Breakdown */}
        <section className="lg:col-span-4 bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] p-6 sm:p-7 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight mb-4">
              Ish joyi bo‘yicha taqsimot
            </h2>
            <div className="space-y-4">
              {locationBreakdown.map((loc) => (
                <div key={loc.id}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium">{loc.label}</span>
                    <span className="font-mono tabular-nums text-[#6E6E73] dark:text-[#98989D]">
                      {loc.count} smena · {loc.pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#007AFF] transition-all duration-300"
                      style={{ width: `${loc.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-5 border-t border-[#E5E5EA] dark:border-[#2C2C2E] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6E6E73] dark:text-[#98989D]">Ortiqcha ish vaqti</span>
              <span className="font-mono tabular-nums font-medium">
                {overtimeMs > 0 ? formatDurationCompact(overtimeMs) : '0 daq'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6E6E73] dark:text-[#98989D]">Jami tanaffus</span>
              <span className="font-mono tabular-nums font-medium">
                {totalBreakMs > 0 ? formatDurationCompact(totalBreakMs) : '0 daq'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6E6E73] dark:text-[#98989D]">Jami smenalar</span>
              <span className="font-mono tabular-nums font-medium">
                {rangeRecords.length}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Boss & Manager Team Audit Statistics */}
      <div className="pt-4 space-y-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Boshliq va menedjer nazorati
          </h2>
          <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mt-1">
            Xodimlar davomati, lokatsiya bilan kirishlar va izohli istisnolar statistikasi
          </p>
        </div>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
            <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
              Xodim smenalari
            </p>
            <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight">
              {teamStats.totalShifts}
            </p>
          </div>

          <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
            <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
              Lokatsiya bilan
            </p>
            <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight">
              {teamStats.withGps}
              {teamStats.gpsRate != null && (
                <span className="text-sm font-sans font-normal text-[#6E6E73] dark:text-[#98989D] ml-1.5">
                  {teamStats.gpsRate}%
                </span>
              )}
            </p>
          </div>

          <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
            <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
              Lokatsiyasiz (izoh bilan)
            </p>
            <p
              className={`font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight ${
                teamStats.withoutGps > 0 ? 'text-[#FF3B30] dark:text-[#FF453A]' : ''
              }`}
            >
              {teamStats.withoutGps}
            </p>
          </div>

          <div className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[22px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E]">
            <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
              Kechikishlar
            </p>
            <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight">
              {teamStats.lateShifts}
              {teamStats.lateRate != null && (
                <span className="text-sm font-sans font-normal text-[#6E6E73] dark:text-[#98989D] ml-1.5">
                  {teamStats.lateRate}%
                </span>
              )}
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Per-Employee Summary Table */}
          <section className="lg:col-span-7 bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E5EA] dark:border-[#2C2C2E] flex items-center justify-between">
              <h3 className="text-[15px] font-semibold tracking-tight">
                Ishchilar kesimida
              </h3>
              <span className="font-mono tabular-nums text-xs text-[#6E6E73] dark:text-[#98989D]">
                {formatHoursDecimal(teamStats.totalMs)} soat jami
              </span>
            </div>

            {teamStats.employeeRows.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-[#6E6E73] dark:text-[#98989D]">
                Tanlangan davr uchun ishchilar yozuvlari hali yo‘q.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5EA] dark:border-[#2C2C2E] text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                      <th className="py-3 pl-6 pr-3">Ishchi</th>
                      <th className="py-3 px-3 text-right">Smena</th>
                      <th className="py-3 px-3 text-right">Kech</th>
                      <th className="py-3 px-3 text-right">GPS</th>
                      <th className="py-3 px-3 text-right">GPSsiz</th>
                      <th className="py-3 pl-3 pr-6 text-right">Soat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#2C2C2E]">
                    {teamStats.employeeRows.map((row) => (
                      <tr key={row.emp.id} className="text-sm">
                        <td className="py-3 pl-6 pr-3">
                          <p className="font-medium truncate max-w-[180px]">
                            {row.emp.fullName}
                          </p>
                          <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate max-w-[180px]">
                            {row.emp.position}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {row.shifts}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {row.late}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {row.withGps}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums ${
                            row.withoutGps > 0
                              ? 'text-[#FF3B30] dark:text-[#FF453A] font-semibold'
                              : 'text-[#86868B]'
                          }`}
                        >
                          {row.withoutGps}
                        </td>
                        <td className="py-3 pl-3 pr-6 text-right font-mono tabular-nums font-medium">
                          {formatHoursDecimal(row.workedMs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Missing-Location Reasons Audit Feed */}
          <section className="lg:col-span-5 bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E5EA] dark:border-[#2C2C2E] flex items-center justify-between">
              <h3 className="text-[15px] font-semibold tracking-tight">
                Lokatsiyasiz kirishlar
              </h3>
              <span className="font-mono tabular-nums text-xs text-[#6E6E73] dark:text-[#98989D]">
                {teamStats.noLocationExceptions.length}
              </span>
            </div>

            {teamStats.noLocationExceptions.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-[#6E6E73] dark:text-[#98989D]">
                Bu davrda lokatsiyasiz kirishlar qayd etilmagan.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E5EA] dark:divide-[#2C2C2E]">
                {teamStats.noLocationExceptions.map(({ log, empName }) => (
                  <div key={log.id} className="px-6 py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium truncate inline-flex items-center gap-1.5">
                        <MapPinOff className="w-3.5 h-3.5 text-[#FF3B30] dark:text-[#FF453A] shrink-0" />
                        {empName}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                        {formatUzShortDate(log.date)} · {formatTimeHM(log.checkInMs)}
                      </span>
                    </div>
                    <p className="text-xs text-[#3C3C43] dark:text-white/75 leading-relaxed">
                      Sabab: {log.locationDeniedReason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
