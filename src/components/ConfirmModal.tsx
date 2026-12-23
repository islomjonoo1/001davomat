import { useEffect } from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Bekor qilish',
  destructive = false,
  loading = false,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 apple-glass-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm apple-glass-sheet rounded-[24px] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold tracking-tight text-center mb-2">
          {title}
        </h2>
        <p className="text-sm text-[#3C3C43] dark:text-white/75 text-center leading-relaxed mb-6">
          {description}
        </p>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`w-full min-h-[46px] rounded-[14px] text-sm font-semibold disabled:opacity-60 ${
              destructive ? 'apple-btn-red' : 'apple-btn-primary'
            }`}
          >
            {loading ? 'Bajarilmoqda...' : confirmLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="apple-btn-glass w-full min-h-[46px] rounded-[14px] text-sm font-medium"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
