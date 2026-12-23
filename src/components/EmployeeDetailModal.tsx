import { useEffect, useMemo } from 'react';
import { FileText, MapPin, MapPinOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  LOCATION_LABELS,
  type Employee,
  type EmployeeLog,
} from '../types/attendance';
import {
  formatDurationCompact,
  formatHoursDecimal,
  formatTimeHM,
  formatUzShortDate,
  formatUzWeekday,
  getDateKey,
  getNetWorkedMs,
  getTotalBreakMs,
} from '../lib/dateUtils';

interface EmployeeDetailModalProps {
  employee: Employee | null;
  logs: EmployeeLog[];
  nowMs: number;
  onEditEmployee: (emp: Employee) => void;
  onDeleteEmployee: (emp: Employee) => void;
  onAddLog: (emp: Employee) => void;
  onEditLog: (log: EmployeeLog, emp: Employee) => void;
  onDeleteLog: (log: EmployeeLog) => void;
  onOpenNote: (emp: Employee, log: EmployeeLog | null, dateKey: string) => void;
  onClose: () => void;
}

export function EmployeeDetailModal({
  employee,
  logs,
  nowMs,
  onEditEmployee,
  onDeleteEmployee,
  onAddLog,
  onEditLog,
  onDeleteLog,
  onOpenNote,
  onClose,
}: EmployeeDetailModalProps) {
  useEffect(() => {
    if (!employee) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [employee, onClose]);

  const empLogs = useMemo(() => {
    if (!employee) return [];
    return logs.filter((l) => l.employeeId === employee.id).slice(0, 60);
  }, [employee, logs]);

  const stats = useMemo(() => {
    const totalMs = empLogs.reduce((acc, l) => acc + getNetWorkedMs(l, nowMs), 0);
    const lateCount = empLogs.filter((l) => l.isLate).length;
    const withGps = empLogs.filter((l) => l.locationGranted === true).length;
    const withoutGps = empLogs.filter((l) => l.locationGranted === false).length;
    const uniqueDays = new Set(empLogs.map((l) => l.date)).size;
    return { totalMs, lateCount, withGps, withoutGps, uniqueDays };
  }, [empLogs, nowMs]);

  if (!employee) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 apple-glass-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl apple-glass-sheet rounded-t-[28px] sm:rounded-[26px] p-6 pb-8 sm:pb-6 max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/75 dark:bg-white/35 mx-auto mb-4 sm:hidden shrink-0" />

        <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/45 dark:border-white/15 shrink-0">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight truncate">
              {employee.fullName}
            </h2>
            <p className="text-sm text-[#3C3C43] dark:text-white/75 mt-0.5">
              {employee.position}
              {employee.department ? ` · ${employee.department}` : ''}
              {` · ${employee.workStart} – ${employee.workEnd}`}
            </p>
            {employee.phone && (
              <p className="text-xs font-mono tabular-nums text-[#86868B] mt-1">
                {employee.phone}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="apple-btn-glass min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 border-b border-white/45 dark:border-white/15 text-center shrink-0">
          <div>
            <p className="text-[11px] text-[#3C3C43] dark:text-white/75">Ishlangan</p>
            <p className="font-mono tabular-nums text-lg font-semibold mt-0.5">
              {formatHoursDecimal(stats.totalMs)} s
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#3C3C43] dark:text-white/75">Ish kunlari</p>
            <p className="font-mono tabular-nums text-lg font-semibold mt-0.5">
              {stats.uniqueDays} kun
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#3C3C43] dark:text-white/75">Kechikish</p>
            <p className="font-mono tabular-nums text-lg font-semibold mt-0.5">
              {stats.lateCount} marta
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#3C3C43] dark:text-white/75">GPS / GPSsiz</p>
            <p className="font-mono tabular-nums text-lg font-semibold mt-0.5">
              {stats.withGps} /{' '}
              <span className={stats.withoutGps > 0 ? 'text-[#FF3B30] dark:text-[#FF453A]' : ''}>
                {stats.withoutGps}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 py-4 shrink-0">
          <span className="text-xs font-medium text-[#3C3C43] dark:text-white/75">
            Keldi-ketdi tarixi ({empLogs.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const todayKey = getDateKey(nowMs);
                const todayLogs = empLogs.filter((l) => l.date === todayKey);
                const targetLog =
                  todayLogs.find((l) => l.status !== 'completed') ?? todayLogs[0] ?? null;
                onOpenNote(employee, targetLog, todayKey);
              }}
              className="apple-btn-glass min-h-[36px] px-3 rounded-[10px] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Bugun nimalar qildim
            </button>
            <button
              type="button"
              onClick={() => onAddLog(employee)}
              className="apple-btn-blue-soft min-h-[36px] px-3 rounded-[10px] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Yozuv qo‘shish
            </button>
            <button
              type="button"
              onClick={() => onEditEmployee(employee)}
              className="apple-btn-glass min-h-[36px] px-3 rounded-[10px] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              Tahrirlash
            </button>
            <button
              type="button"
              onClick={() => onDeleteEmployee(employee)}
              className="apple-btn-red-soft min-h-[36px] px-3 rounded-[10px] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              O‘chirish
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/40 dark:divide-white/12 -mx-1 px-1">
          {empLogs.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#3C3C43] dark:text-white/75">
              Bu ishchi bo‘yicha hali keldi-ketdi yozuvlari yo‘q.
            </div>
          ) : (
            empLogs.map((log) => {
              const netMs = getNetWorkedMs(log, nowMs);
              const brkMs = getTotalBreakMs(log, nowMs);
              return (
                <div
                  key={log.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <span>{formatUzShortDate(log.date)}</span>
                      <span className="text-xs font-normal text-[#3C3C43] dark:text-white/75">
                        {formatUzWeekday(log.date)}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-xs text-[#3C3C43] dark:text-white/75 mt-0.5">
                      {formatTimeHM(log.checkInMs)} →{' '}
                      {log.checkOutMs ? formatTimeHM(log.checkOutMs) : 'Davom etmoqda'}
                      {brkMs > 0 ? ` · ${formatDurationCompact(brkMs)} tanaffus` : ''}
                    </div>
                    <div className="flex items-center gap-2 text-xs mt-0.5">
                      <span className="text-[#86868B]">{LOCATION_LABELS[log.location]}</span>
                      {log.isLate && (
                        <>
                          <span aria-hidden="true" className="text-[#86868B]">·</span>
                          <span className="text-[#FF3B30] dark:text-[#FF453A] font-medium">
                            +{log.lateMinutes} daq kech
                          </span>
                        </>
                      )}
                    </div>
                    {log.locationGranted === true &&
                      log.latitude != null &&
                      log.longitude != null && (
                        <a
                          href={`https://www.google.com/maps?q=${log.latitude},${log.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#3C3C43] dark:text-white/75 hover:underline mt-1 font-mono tabular-nums"
                        >
                          <MapPin className="w-3 h-3 shrink-0" />
                          GPS: {log.latitude.toFixed(4)}, {log.longitude.toFixed(4)}
                          {log.locationAccuracy != null ? ` (±${log.locationAccuracy} m)` : ''}
                        </a>
                      )}
                    {log.locationGranted === false && (
                      <p className="flex items-start gap-1 text-[11px] text-[#FF3B30] dark:text-[#FF453A] mt-1 leading-relaxed">
                        <MapPinOff className="w-3 h-3 shrink-0 mt-0.5" />
                        <span>Lokatsiyasiz: {log.locationDeniedReason}</span>
                      </p>
                    )}
                    {log.note && (
                      <p className="text-xs text-[#3C3C43] dark:text-white/80 mt-1.5 leading-relaxed whitespace-pre-wrap break-words">
                        {log.note}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-medium">
                      {formatDurationCompact(netMs)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditLog(log, employee)}
                      aria-label="Yozuvni tahrirlash"
                      className="apple-btn-glass min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(log)}
                      aria-label="Yozuvni o‘chirish"
                      className="apple-btn-red-soft min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
