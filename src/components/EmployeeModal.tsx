import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  type Employee,
  type EmployeeInput,
} from '../types/attendance';

interface EmployeeModalProps {
  open: boolean;
  editingEmployee: Employee | null;
  defaultWorkStart: string;
  defaultWorkEnd: string;
  defaultGraceMinutes: number;
  onSave: (input: EmployeeInput, existing: Employee | null) => Promise<void>;
  onClose: () => void;
}

export function EmployeeModal({
  open,
  editingEmployee,
  defaultWorkStart,
  defaultWorkEnd,
  defaultGraceMinutes,
  onSave,
  onClose,
}: EmployeeModalProps) {
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [workStart, setWorkStart] = useState(defaultWorkStart);
  const [workEnd, setWorkEnd] = useState(defaultWorkEnd);
  const [graceMinutes, setGraceMinutes] = useState(String(defaultGraceMinutes));
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingEmployee) {
      setFullName(editingEmployee.fullName);
      setPosition(editingEmployee.position);
      setDepartment(editingEmployee.department);
      setPhone(editingEmployee.phone);
      setWorkStart(editingEmployee.workStart);
      setWorkEnd(editingEmployee.workEnd);
      setGraceMinutes(String(editingEmployee.graceMinutes));
      setIsActive(editingEmployee.isActive);
    } else {
      setFullName('');
      setPosition('');
      setDepartment('');
      setPhone('');
      setWorkStart(defaultWorkStart);
      setWorkEnd(defaultWorkEnd);
      setGraceMinutes(String(defaultGraceMinutes));
      setIsActive(true);
    }
  }, [open, editingEmployee, defaultWorkStart, defaultWorkEnd, defaultGraceMinutes]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Ishchining ism-familiyasini kiriting.');
      return;
    }
    if (!position.trim()) {
      setError('Lavozimini kiriting.');
      return;
    }
    if (
      !BLUEPRINT_LIMITS.timePattern.test(workStart) ||
      !BLUEPRINT_LIMITS.timePattern.test(workEnd)
    ) {
      setError('Ish vaqtini to‘g‘ri HH:MM formatida kiriting.');
      return;
    }
    const grace = Math.round(Number(graceMinutes));
    if (
      !Number.isFinite(grace) ||
      grace < BLUEPRINT_LIMITS.graceMin ||
      grace > BLUEPRINT_LIMITS.graceMax
    ) {
      setError('Kechikish chegarasi 0 dan 120 daqiqagacha bo‘lishi kerak.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          fullName: fullName.trim().slice(0, BLUEPRINT_LIMITS.fullNameMaxLength),
          position: position.trim().slice(0, BLUEPRINT_LIMITS.positionMaxLength),
          department: department.trim().slice(0, BLUEPRINT_LIMITS.departmentMaxLength),
          phone: phone.trim().slice(0, BLUEPRINT_LIMITS.phoneMaxLength),
          workStart,
          workEnd,
          graceMinutes: grace,
          isActive,
        },
        editingEmployee
      );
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
        className="w-full sm:max-w-md apple-glass-sheet rounded-t-[28px] sm:rounded-[24px] p-6 pb-8 sm:pb-6 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/75 dark:bg-white/35 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold tracking-tight">
            {editingEmployee ? 'Ishchini tahrirlash' : 'Yangi ishchi qo‘shish'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="apple-btn-glass min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
              Ism va familiya
            </label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.fullNameMaxLength}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Masalan: Jasur Karimov"
              className="w-full min-h-[44px] px-3.5 rounded-[12px] apple-glass-input text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
                Lavozim
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.positionMaxLength}
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="Sotuvchi, Dasturchi..."
                className="w-full min-h-[44px] px-3.5 rounded-[12px] apple-glass-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
                Bo‘lim (ixtiyoriy)
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.departmentMaxLength}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Savdo, IT..."
                className="w-full min-h-[44px] px-3.5 rounded-[12px] apple-glass-input text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
              Telefon (ixtiyoriy)
            </label>
            <input
              type="tel"
              maxLength={BLUEPRINT_LIMITS.phoneMaxLength}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998 90 123 45 67"
              className="w-full min-h-[44px] px-3.5 rounded-[12px] apple-glass-input text-sm font-mono tabular-nums"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
                Kelish
              </label>
              <input
                type="time"
                required
                value={workStart}
                onChange={(e) => setWorkStart(e.target.value)}
                className="w-full min-h-[44px] px-2.5 rounded-[12px] apple-glass-input text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
                Ketish
              </label>
              <input
                type="time"
                required
                value={workEnd}
                onChange={(e) => setWorkEnd(e.target.value)}
                className="w-full min-h-[44px] px-2.5 rounded-[12px] apple-glass-input text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3C3C43] dark:text-white/75 mb-1.5">
                Ruxsat (daq)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={graceMinutes}
                onChange={(e) => setGraceMinutes(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[12px] apple-glass-input text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          {editingEmployee && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-sm font-medium">Faol ishchi</span>
              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                onClick={() => setIsActive((prev) => !prev)}
                className={`w-12 h-7 rounded-full transition-colors p-0.5 border border-white/70 dark:border-white/25 backdrop-blur-md ${
                  isActive
                    ? 'bg-[#1D1D1F]/70 dark:bg-white/75'
                    : 'bg-white/40 dark:bg-white/15'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full shadow transition-transform ${
                    isActive
                      ? 'translate-x-5 bg-white dark:bg-[#111827]'
                      : 'translate-x-0 bg-white'
                  }`}
                />
              </button>
            </div>
          )}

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
