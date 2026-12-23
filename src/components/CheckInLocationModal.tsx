import { useEffect, useState, type FormEvent } from 'react';
import { MapPinOff, RotateCw, X } from 'lucide-react';
import { BLUEPRINT_LIMITS, type Employee } from '../types/attendance';

interface CheckInLocationModalProps {
  open: boolean;
  employee: Employee | null;
  geoMessage: string;
  retrying: boolean;
  onRetryLocation: () => Promise<void>;
  onConfirmWithoutLocation: (reason: string) => Promise<void>;
  onClose: () => void;
}

export function CheckInLocationModal({
  open,
  employee,
  geoMessage,
  retrying,
  onRetryLocation,
  onConfirmWithoutLocation,
  onClose,
}: CheckInLocationModalProps) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setReason('');
    setError(null);
  }, [open, employee?.id]);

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
    const cleaned = reason.trim();
    if (cleaned.length < 3) {
      setError('Kamida 3 ta harfdan iborat sabab (izoh) kiriting.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onConfirmWithoutLocation(cleaned);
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
          <div className="flex items-start gap-3 min-w-0">
            <div className="apple-glass-icon w-10 h-10 rounded-[12px] shrink-0 mt-0.5">
              <MapPinOff className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight">
                Lokatsiya talab qilinadi
              </h2>
              <p className="text-xs text-[#3C3C43] dark:text-white/75 mt-0.5 truncate">
                {employee.fullName}
              </p>
            </div>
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

        <div className="mb-4 px-3.5 py-3 rounded-[14px] bg-white/22 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 space-y-2.5">
          <p className="text-xs text-[#3C3C43] dark:text-white/80 leading-relaxed">
            {geoMessage} Lokatsiyani yoqib qayta urinishingiz yoki lokatsiyasiz kirish sababini (izoh) majburiy yozib kelishingizni belgilashingiz mumkin.
          </p>
          <button
            type="button"
            disabled={retrying || saving}
            onClick={() => void onRetryLocation()}
            className="apple-btn-glass min-h-[36px] px-3.5 rounded-[10px] text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <RotateCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
            {retrying ? 'Lokatsiya tekshirilmoqda...' : 'Lokatsiyani qayta tekshirish'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="location-denied-reason"
                className="text-xs font-medium text-[#3C3C43] dark:text-white/75"
              >
                Lokatsiyasiz kirish sababi (majburiy)
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#3C3C43]/80 dark:text-white/60">
                {reason.length}/{BLUEPRINT_LIMITS.locationDeniedReasonMaxLength}
              </span>
            </div>
            <textarea
              id="location-denied-reason"
              rows={3}
              required
              autoFocus
              maxLength={BLUEPRINT_LIMITS.locationDeniedReasonMaxLength}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Masalan: Telefon GPS ishlamadi, internet zaif, xizmat safaridaman..."
              className="w-full px-3.5 py-2.5 rounded-[12px] apple-glass-input text-sm leading-relaxed resize-none"
            />
          </div>

          {error && (
            <p className="text-xs text-[#FF3B30] dark:text-[#FF453A]">{error}</p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving || retrying}
              onClick={onClose}
              className="apple-btn-glass flex-1 min-h-[46px] rounded-[14px] text-sm font-medium"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving || retrying || reason.trim().length < 3}
              className="apple-btn-primary flex-1 min-h-[46px] rounded-[14px] text-sm font-semibold disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? 'Saqlanmoqda...' : 'Izoh bilan keldi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
