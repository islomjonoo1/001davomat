import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  LOCATION_LABELS,
  type ManualShiftInput,
  type ShiftStatus,
  type WorkLocation,
} from '../types/attendance';
import { formatTimeHM, getDateKey } from '../lib/dateUtils';

export interface EditableShiftData {
  id: string;
  date: string;
  checkInMs: number;
  checkOutMs: number | null;
  status: ShiftStatus;
  location: WorkLocation;
  totalBreakMs: number;
  note: string;
}

interface RecordModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  initialDate?: string;
  editingRecord: EditableShiftData | null;
  defaultLocation: WorkLocation;
  defaultWorkStart: string;
  defaultWorkEnd: string;
  onSave: (input: ManualShiftInput) => Promise<void>;
  onClose: () => void;
}

const LOCATIONS: WorkLocation[] = ['office', 'remote', 'field'];

export function RecordModal({
  open,
  title,
  subtitle,
  initialDate,
  editingRecord,
  defaultLocation,
  defaultWorkStart,
  defaultWorkEnd,
  onSave,
  onClose,
}: RecordModalProps) {
  const [date, setDate] = useState(initialDate || getDateKey());
  const [checkInTime, setCheckInTime] = useState(defaultWorkStart);
  const [checkOutTime, setCheckOutTime] = useState(defaultWorkEnd);
  const [breakMinutes, setBreakMinutes] = useState('30');
  const [location, setLocation] = useState<WorkLocation>(defaultLocation);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingRecord) {
      setDate(editingRecord.date);
      setCheckInTime(formatTimeHM(editingRecord.checkInMs));
      setCheckOutTime(
        editingRecord.checkOutMs != null ? formatTimeHM(editingRecord.checkOutMs) : ''
      );
      setBreakMinutes(String(Math.round(editingRecord.totalBreakMs / 60_000)));
      setLocation(editingRecord.location);
      setNote(editingRecord.note);
    } else {
      setDate(initialDate || getDateKey());
      setCheckInTime(defaultWorkStart);
      setCheckOutTime(defaultWorkEnd);
      setBreakMinutes('30');
      setLocation(defaultLocation);
      setNote('');
    }
  }, [open, editingRecord, initialDate, defaultLocation, defaultWorkStart, defaultWorkEnd]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isActiveEdit = editingRecord != null && editingRecord.status !== 'completed';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!BLUEPRINT_LIMITS.datePattern.test(date)) {
      setError('Iltimos, to‘g‘ri sanani tanlang.');
      return;
    }
    if (!BLUEPRINT_LIMITS.timePattern.test(checkInTime)) {
      setError('Kelish vaqtini kiriting.');
      return;
    }
    if (!isActiveEdit && !BLUEPRINT_LIMITS.timePattern.test(checkOutTime)) {
      setError('Ketish vaqtini kiriting.');
      return;
    }
    if (checkOutTime && !BLUEPRINT_LIMITS.timePattern.test(checkOutTime)) {
      setError('Ketish vaqti noto‘g‘ri formatda.');
      return;
    }
    if (checkOutTime && checkOutTime < checkInTime) {
      setError('Ketish vaqti kelish vaqtidan oldin bo‘lishi mumkin emas.');
      return;
    }
    const parsedBreak = Number(breakMinutes);
    if (!Number.isFinite(parsedBreak) || parsedBreak < 0 || parsedBreak > 720) {
      setError('Tanaffus 0 dan 720 daqiqagacha bo‘lishi kerak.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        date,
        checkInTime,
        checkOutTime,
        breakMinutes: Math.round(parsedBreak),
        location,
        note: note.slice(0, BLUEPRINT_LIMITS.noteMaxLength),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 apple-glass-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md apple-glass-sheet rounded-t-[28px] sm:rounded-[24px] p-6 pb-8 sm:pb-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/75 dark:bg-white/35 mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-3 mb-6">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              {title || (editingRecord ? 'Smenani tahrirlash' : 'Qo‘lda yozuv qo‘shish')}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#3C3C43] dark:text-white/75 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="apple-btn-glass min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
              Sana
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full min-h-[44px] px-3.5 rounded-[12px] apple-glass-input text-sm font-mono tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
                Kelish vaqti
              </label>
              <input
                type="time"
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-[12px] apple-glass-input text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
                Ketish vaqti {isActiveEdit ? '(ixtiyoriy)' : ''}
              </label>
              <input
                type="time"
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                required={!isActiveEdit}
                className="w-full min-h-[44px] px-3.5 rounded-[12px] apple-glass-input text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
              Jami tanaffus (daqiqa)
            </label>
            <input
              type="number"
              min={0}
              max={720}
              step={5}
              value={breakMinutes}
              onChange={(e) => setBreakMinutes(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-[12px] apple-glass-input text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
              Ish joyi
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-[12px] apple-segmented">
              {LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocation(loc)}
                  className={`min-h-[38px] px-2 rounded-[9px] text-xs font-medium transition-all whitespace-nowrap ${
                    location === loc
                      ? 'apple-segmented-active'
                      : 'text-[#3C3C43] dark:text-white/75 hover:text-[#1D1D1F] dark:hover:text-white'
                  }`}
                >
                  {LOCATION_LABELS[loc]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#3C3C43] dark:text-white/75">
                Izoh (ixtiyoriy)
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#86868B]">
                {note.length}/{BLUEPRINT_LIMITS.noteMaxLength}
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={BLUEPRINT_LIMITS.noteMaxLength}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Bugungi vazifalar yoki sabab..."
              className="w-full px-3.5 py-2.5 rounded-[12px] apple-glass-input text-sm resize-none"
            />
          </div>

          {error && (
            <p className="text-xs text-[#FF3B30] dark:text-[#FF453A]">{error}</p>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="apple-btn-glass flex-1 min-h-[46px] rounded-[14px] text-sm font-medium"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving}
              className="apple-btn-primary flex-1 min-h-[46px] rounded-[14px] text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
