import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  LOCATION_LABELS,
  type AttendanceRecord,
  type WorkLocation,
} from '../types/attendance';
import {
  exportAttendanceCsv,
  formatDurationCompact,
  formatTimeHM,
  formatUzShortDate,
  formatUzWeekday,
  getNetWorkedMs,
  getStartOfMonthDateKey,
  getStartOfWeekDateKey,
  getTotalBreakMs,
} from '../lib/dateUtils';

interface HistoryViewProps {
  records: AttendanceRecord[];
  nowMs: number;
  dailyGoalMinutes: number;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (record: AttendanceRecord) => void;
  onOpenManualCreate: () => void;
}

type PeriodFilter = 'week' | 'month' | 'all';
type LocationFilter = 'all' | WorkLocation;

export function HistoryView({
  records,
  nowMs,
  dailyGoalMinutes,
  onEditRecord,
  onDeleteRecord,
  onOpenManualCreate,
}: HistoryViewProps) {
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [locationFilter, setLocationFilter] = useState<LocationFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const nowDate = new Date(nowMs);
    const weekStart = getStartOfWeekDateKey(nowDate);
    const monthStart = getStartOfMonthDateKey(nowDate);
    const q = query.trim().toLowerCase();

    return records.filter((r) => {
      if (period === 'week' && r.date < weekStart) return false;
      if (period === 'month' && r.date < monthStart) return false;
      if (locationFilter !== 'all' && r.location !== locationFilter) return false;
      if (q) {
        const hay = [
          r.date,
          formatUzShortDate(r.date),
          formatUzWeekday(r.date),
          LOCATION_LABELS[r.location],
          r.note,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, period, locationFilter, query, nowMs]);

  const totalFilteredMs = useMemo(
    () => filtered.reduce((acc, r) => acc + getNetWorkedMs(r, nowMs), 0),
    [filtered, nowMs]
  );

  const periodLabel =
    period === 'week' ? 'hafta' : period === 'month' ? 'oy' : 'barchasi';

  const getStatusLabel = (rec: AttendanceRecord) => {
    if (rec.status === 'active') return { text: 'Ishda', cls: 'text-[#248A3D] dark:text-[#30D158]' };
    if (rec.status === 'on_break')
      return { text: 'Tanaffusda', cls: 'text-[#D97706] dark:text-[#FF9F0A]' };
    if (rec.isLate)
      return { text: `Kechikdi (+${rec.lateMinutes} d)`, cls: 'text-[#FF3B30] dark:text-[#FF453A]' };
    const workedMs = getNetWorkedMs(rec, nowMs);
    if (workedMs >= (dailyGoalMinutes + 30) * 60_000) {
      return { text: 'Ortiqcha ish', cls: 'text-[#007AFF] dark:text-[#0A84FF]' };
    }
    return { text: 'Vaqtida', cls: 'text-[#248A3D] dark:text-[#30D158]' };
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.025em]">
            Tarix
          </h1>
          <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mt-1 tabular-nums">
            {filtered.length} ta yozuv · Jami {formatDurationCompact(totalFilteredMs)}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportAttendanceCsv(filtered, periodLabel)}
            className="apple-btn-glass min-h-[42px] px-4 rounded-[12px] disabled:opacity-40 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            CSV eksport
          </button>
          <button
            type="button"
            onClick={onOpenManualCreate}
            className="apple-btn-primary min-h-[42px] px-4 rounded-[12px] text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Qo‘shish
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-[12px] apple-segmented">
            {(
              [
                ['week', 'Hafta'],
                ['month', 'Oy'],
                ['all', 'Barchasi'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`min-h-[34px] px-3.5 rounded-[9px] text-xs font-medium transition-all whitespace-nowrap ${
                  period === key
                    ? 'apple-segmented-active'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="Ish joyi bo‘yicha filtrlash"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value as LocationFilter)}
            className="min-h-[42px] px-3.5 rounded-[12px] bg-white/70 dark:bg-[#1C1C1E]/70 backdrop-blur-xl text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] border border-white/70 dark:border-[#2C2C2E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
          >
            <option value="all">Barcha joylar</option>
            <option value="office">Ofis</option>
            <option value="remote">Masofadan</option>
            <option value="field">Xizmat safari</option>
          </select>
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Sana yoki izoh qidirish..."
            className="w-full min-h-[42px] pl-10 pr-3.5 rounded-[12px] bg-white/70 dark:bg-[#1C1C1E]/70 backdrop-blur-xl text-sm border border-white/70 dark:border-[#2C2C2E] focus:outline-none focus:ring-2 focus:ring-[#007AFF] placeholder:text-[#86868B]"
          />
        </div>
      </div>

      {/* Table / List Surface */}
      <section className="bg-white/66 dark:bg-[#111827]/58 backdrop-blur-2xl rounded-[24px] shadow-[0_8px_32px_rgba(0,0,0,0.04)] border border-white/70 dark:border-[#2C2C2E] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-[15px] font-medium mb-1">Yozuvlar topilmadi</p>
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mb-5">
              Tanlangan davr bo‘yicha smena yozuvi mavjud emas.
            </p>
            <button
              type="button"
              onClick={onOpenManualCreate}
              className="apple-btn-primary min-h-[44px] px-5 rounded-[12px] text-sm font-medium"
            >
              Birinchi yozuvni qo‘shish
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5EA] dark:border-[#2C2C2E] text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                    <th className="py-3.5 pl-6 pr-4">Sana</th>
                    <th className="py-3.5 px-4">Kelish</th>
                    <th className="py-3.5 px-4">Ketish</th>
                    <th className="py-3.5 px-4">Tanaffus</th>
                    <th className="py-3.5 px-4">Joy</th>
                    <th className="py-3.5 px-4">Holat</th>
                    <th className="py-3.5 px-4 text-right">Jami</th>
                    <th className="py-3.5 pl-4 pr-6 text-right">Amal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#2C2C2E]">
                  {filtered.map((rec) => {
                    const status = getStatusLabel(rec);
                    const brkMs = getTotalBreakMs(rec, nowMs);
                    const netMs = getNetWorkedMs(rec, nowMs);
                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-[#F9F9FB] dark:hover:bg-[#242426] transition-colors"
                      >
                        <td className="py-3.5 pl-6 pr-4 whitespace-nowrap">
                          <div className="text-sm font-medium">
                            {formatUzShortDate(rec.date)}
                          </div>
                          <div className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                            {formatUzWeekday(rec.date)}
                            {rec.isManual ? ' · Qo‘lda' : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-sm whitespace-nowrap">
                          {formatTimeHM(rec.checkInMs)}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-sm whitespace-nowrap text-[#6E6E73] dark:text-[#98989D]">
                          {rec.checkOutMs ? formatTimeHM(rec.checkOutMs) : '—'}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-sm whitespace-nowrap text-[#6E6E73] dark:text-[#98989D]">
                          {brkMs > 0 ? formatDurationCompact(brkMs) : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-sm whitespace-nowrap">
                          {LOCATION_LABELS[rec.location]}
                        </td>
                        <td className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${status.cls}`}>
                          {status.text}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-sm font-medium whitespace-nowrap">
                          {formatDurationCompact(netMs)}
                        </td>
                        <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onEditRecord(rec)}
                              aria-label="Tahrirlash"
                              className="apple-btn-glass min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRecord(rec)}
                              aria-label="O‘chirish"
                              className="apple-btn-red-soft min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
              {filtered.map((rec) => {
                const status = getStatusLabel(rec);
                const brkMs = getTotalBreakMs(rec, nowMs);
                const netMs = getNetWorkedMs(rec, nowMs);
                return (
                  <div key={rec.id} className="px-5 py-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-medium">
                          {formatUzShortDate(rec.date)}
                        </span>
                        <span className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                          {formatUzWeekday(rec.date)}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-xs text-[#6E6E73] dark:text-[#98989D] mt-1">
                        {formatTimeHM(rec.checkInMs)} →{' '}
                        {rec.checkOutMs ? formatTimeHM(rec.checkOutMs) : 'Davom etmoqda'}
                        {brkMs > 0 ? ` · ${formatDurationCompact(brkMs)} tanaffus` : ''}
                      </div>
                      <div className="flex items-center gap-2 text-xs mt-1">
                        <span className="text-[#6E6E73] dark:text-[#98989D]">
                          {LOCATION_LABELS[rec.location]}
                        </span>
                        <span aria-hidden="true" className="text-[#86868B]">·</span>
                        <span className={`font-medium ${status.cls}`}>{status.text}</span>
                      </div>
                      {rec.note && (
                        <p className="text-xs text-[#86868B] mt-1 truncate">{rec.note}</p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold">
                        {formatDurationCompact(netMs)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditRecord(rec)}
                          aria-label="Tahrirlash"
                          className="apple-btn-glass min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(rec)}
                          aria-label="O‘chirish"
                          className="apple-btn-red-soft min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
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
