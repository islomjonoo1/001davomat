import { LOCATION_LABELS, type AttendanceRecord } from '../types/attendance';

export const UZ_MONTHS = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
] as const;

export const UZ_WEEKDAYS = [
  'Yakshanba',
  'Dushanba',
  'Seshanba',
  'Chorshanba',
  'Payshanba',
  'Juma',
  'Shanba',
] as const;

export const UZ_WEEKDAYS_SHORT = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'] as const;

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function getDateKey(date: Date | number = new Date()): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function formatUzLongDate(date: Date = new Date()): string {
  const weekday = UZ_WEEKDAYS[date.getDay()];
  const day = date.getDate();
  const month = UZ_MONTHS[date.getMonth()];
  return `${weekday}, ${day}-${month}, ${date.getFullYear()}`;
}

export function formatUzShortDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}`;
}

export function formatUzWeekday(dateKey: string): string {
  return UZ_WEEKDAYS[parseDateKey(dateKey).getDay()];
}

export function formatClockFull(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function formatTimeHM(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function combineDateAndTime(dateKey: string, timeHM: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = timeHM.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

export function parseTimeToMinutes(timeHM: string): number {
  const [hh, mm] = timeHM.split(':').map(Number);
  return (hh || 0) * 60 + (mm || 0);
}

export function calculateLateInfo(
  checkInMs: number,
  workStartHM: string,
  graceMinutes: number
): { isLate: boolean; lateMinutes: number } {
  const d = new Date(checkInMs);
  const checkInMin = d.getHours() * 60 + d.getMinutes();
  const targetMin = parseTimeToMinutes(workStartHM);
  const diff = checkInMin - targetMin;
  if (diff <= graceMinutes) {
    return { isLate: false, lateMinutes: 0 };
  }
  return {
    isLate: true,
    lateMinutes: Math.min(720, Math.max(1, diff)),
  };
}

interface ShiftTimingLike {
  status: AttendanceRecord['status'];
  checkInMs: number;
  checkOutMs: number | null;
  breakStartMs: number | null;
  totalBreakMs: number;
}

export function getActiveBreakMs(record: ShiftTimingLike, nowMs: number): number {
  if (record.status === 'on_break' && record.breakStartMs != null) {
    return Math.max(0, nowMs - record.breakStartMs);
  }
  return 0;
}

export function getTotalBreakMs(record: ShiftTimingLike, nowMs: number): number {
  return record.totalBreakMs + getActiveBreakMs(record, nowMs);
}

export function getNetWorkedMs(record: ShiftTimingLike, nowMs: number): number {
  const endMs = record.checkOutMs ?? nowMs;
  const gross = Math.max(0, endMs - record.checkInMs);
  const totalBreak = getTotalBreakMs(record, nowMs);
  return Math.max(0, gross - totalBreak);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return getDateKey(d);
}

export function formatDurationCompact(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes} daq`;
  }
  if (minutes === 0) {
    return `${hours} soat`;
  }
  return `${hours} s ${minutes} d`;
}

export function formatDurationHMS(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatHoursDecimal(ms: number): string {
  return (Math.max(0, ms) / 3_600_000).toFixed(1);
}

export function getStartOfWeekDateKey(now: Date = new Date()): string {
  const copy = new Date(now);
  copy.setHours(0, 0, 0, 0);
  const day = copy.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diffToMonday);
  return getDateKey(copy);
}

export function getStartOfMonthDateKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-01`;
}

export function getLastNDaysKeys(days: number, endDate: Date = new Date()): string[] {
  const result: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endDate);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    result.push(getDateKey(d));
  }
  return result;
}

export function getGreetingUz(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return 'Xayrli tun';
  if (h < 12) return 'Xayrli tong';
  if (h < 18) return 'Xayrli kun';
  return 'Xayrli kech';
}

export function exportAttendanceCsv(records: AttendanceRecord[], fileLabel: string): void {
  const nowMs = Date.now();
  const headers = [
    'Sana',
    'Hafta kuni',
    'Kelish',
    'Ketish',
    'Tanaffus (daq)',
    'Ishlangan (soat)',
    'Ish joyi',
    'Holat',
    'Kechikish (daq)',
    'Izoh',
  ];

  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '');
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = records.map((r) => {
    const breakMin = Math.round(getTotalBreakMs(r, nowMs) / 60_000);
    const workedHours = formatHoursDecimal(getNetWorkedMs(r, nowMs));
    const statusText =
      r.status === 'completed'
        ? r.isLate
          ? 'Kechikdi'
          : 'Vaqtida'
        : r.status === 'on_break'
          ? 'Tanaffusda'
          : 'Ishda';

    return [
      r.date,
      formatUzWeekday(r.date),
      formatTimeHM(r.checkInMs),
      r.checkOutMs ? formatTimeHM(r.checkOutMs) : '',
      breakMin,
      workedHours,
      LOCATION_LABELS[r.location],
      statusText,
      r.lateMinutes,
      r.note,
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = `\uFEFF${headers.map(escapeCsv).join(',')}\n${rows.join('\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `davomat-${fileLabel}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface EmployeeCsvRow {
  fullName: string;
  position: string;
  date: string;
  schedule: string;
  checkIn: string;
  checkOut: string;
  breakMin: number;
  workedHours: string;
  location: string;
  status: string;
  lateMinutes: number;
  locationStatus: string;
  coordinates: string;
  locationDeniedReason: string;
  note: string;
}

export function exportEmployeeAttendanceCsv(rows: EmployeeCsvRow[], dateKey: string): void {
  const headers = [
    'Ishchi',
    'Lavozim',
    'Sana',
    'Jadval',
    'Keldi',
    'Ketdi',
    'Tanaffus (daq)',
    'Ishlangan (soat)',
    'Joy',
    'Holat',
    'Kechikish (daq)',
    'Lokatsiya holati',
    'Koordinatalar',
    'Lokatsiyasiz izoh',
    'Izoh',
  ];

  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '');
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const body = rows.map((r) =>
    [
      r.fullName,
      r.position,
      r.date,
      r.schedule,
      r.checkIn,
      r.checkOut,
      r.breakMin,
      r.workedHours,
      r.location,
      r.status,
      r.lateMinutes,
      r.locationStatus,
      r.coordinates,
      r.locationDeniedReason,
      r.note,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = `\uFEFF${headers.map(escapeCsv).join(',')}\n${body.join('\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ishchilar-davomat-${dateKey}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
