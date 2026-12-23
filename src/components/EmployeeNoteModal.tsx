import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  type Employee,
  type EmployeeLog,
} from '../types/attendance';
import { formatUzShortDate, formatUzWeekday, getDateKey } from '../lib/dateUtils';

interface EmployeeNoteModalProps {
  open: boolean;
  employee: Employee | null;
  log: EmployeeLog | null;
  dateKey: string;
  onSave: (note: string) => Promise<void>;
  onClose: () => void;
}

export function EmployeeNoteModal({
  open,
  employee,
  log,
  dateKey,
  onSave,
  onClose,
}: EmployeeNoteModalProps) {
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isToday = dateKey === getDateKey(Date.now());

  useEffect(() => {
    if (!open) return;
    setNote(log?.note ?? '');
    setError(null);
  }, [open, log]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !employee) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = note.trim();
    if (!log && !isToday) {
      setError('Bu sana uchun avval kelish vaqtini kiriting.');
      return;
    }
    setSaving(true);
    try {
      await onSave(trimmed);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Saqlashda xatolik yuz berdi. Qayta urinib ko‘ring.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 apple-glass-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md apple-glass-sheet rounded-t-[28px] sm:rounded-[24px] p-6 pb-8 sm:pb-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/75 dark:bg-white/35 mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">
              {isToday ? 'Bugun nimalar qildim' : 'Nimalar qilindi'}
            </h2>
            <p className="text-xs text-[#3C3C43] dark:text-white/75 mt-0.5 truncate">
              {employee.fullName} · {formatUzShortDate(dateKey)} · {formatUzWeekday(dateKey)}
            </p>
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
          {!log && isToday && (
            <p className="text-xs text-[#3C3C43] dark:text-white/75 leading-relaxed px-3.5 py-2.5 rounded-[12px] bg-white/22 dark:bg-white/[0.06] border border-white/60 dark:border-white/15">
              Hali kelish belgilanmagan. Saqlaganingizda ishchi keldi deb qayd etiladi va yozuv saqlanadi.
            </p>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="employee-daily-note"
                className="text-xs font-medium text-[#3C3C43] dark:text-white/75"
              >
                Bajarilgan ishlar
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#3C3C43]/80 dark:text-white/60">
                {note.length}/{BLUEPRINT_LIMITS.noteMaxLength}
              </span>
            </div>
            <textarea
              id="employee-daily-note"
              rows={5}
              autoFocus
              maxLength={BLUEPRINT_LIMITS.noteMaxLength}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Masalan: Mijozlar bilan uchrashuv o‘tkazdim, hisobotni tayyorladim..."
              className="w-full px-3.5 py-3 rounded-[14px] apple-glass-input text-sm leading-relaxed resize-none"
            />
          </div>

          {error && (
            <p className="text-xs text-[#FF3B30] dark:text-[#FF453A]">{error}</p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="apple-btn-glass flex-1 min-h-[46px] rounded-[14px] text-sm font-medium"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving || (!log && !isToday)}
              className="apple-btn-primary flex-1 min-h-[46px] rounded-[14px] text-sm font-semibold disabled:opacity-60 whitespace-nowrap"
            >
              {saving
                ? 'Saqlanmoqda...'
                : !log && isToday
                  ? 'Keldi va saqlash'
                  : 'Saqlash'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
