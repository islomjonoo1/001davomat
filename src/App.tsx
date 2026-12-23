import { useCallback, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BarChart3,
  Clock,
  History,
  Moon,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  checkInShift,
  checkOutShift,
  createManualShift,
  deleteShift,
  endBreak,
  ensureUserProfile,
  startBreak,
  subscribeAttendanceRecords,
  updateManualShift,
  updateShiftNoteOrLocation,
  updateUserSchedule,
} from './services/attendanceService';
import {
  checkInEmployee,
  checkOutEmployee,
  createEmployee,
  createManualEmployeeLog,
  deleteEmployee,
  deleteEmployeeLog,
  endEmployeeBreak,
  requestCurrentLocation,
  startEmployeeBreak,
  subscribeEmployeeLogs,
  subscribeEmployees,
  updateEmployee,
  updateEmployeeLogNote,
  updateManualEmployeeLog,
} from './services/employeeService';
import type {
  AppTab,
  AttendanceRecord,
  Employee,
  EmployeeInput,
  EmployeeLog,
  ManualShiftInput,
  ThemeMode,
  UserProfile,
  UserScheduleInput,
  WorkLocation,
} from './types/attendance';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { TodayView } from './components/TodayView';
import { HistoryView } from './components/HistoryView';
import { StatsView } from './components/StatsView';
import { EmployeesView } from './components/EmployeesView';
import { SettingsView } from './components/SettingsView';
import { RecordModal } from './components/RecordModal';
import { EmployeeModal } from './components/EmployeeModal';
import { EmployeeDetailModal } from './components/EmployeeDetailModal';
import { EmployeeNoteModal } from './components/EmployeeNoteModal';
import { CheckInLocationModal } from './components/CheckInLocationModal';
import { ConfirmModal } from './components/ConfirmModal';
import { WinterBackdrop } from './components/WinterBackdrop';
import { OfflineIndicator } from './components/OfflineIndicator';
import { formatUzShortDate, getDateKey } from './lib/dateUtils';

const THEME_STORAGE_KEY = 'davomat_theme';

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Clock }[] = [
  { id: 'today', label: 'Bugun', icon: Clock },
  { id: 'history', label: 'Tarix', icon: History },
  { id: 'stats', label: 'Statistika', icon: BarChart3 },
  { id: 'employees', label: 'Ishchilar', icon: Users },
  { id: 'settings', label: 'Sozlamalar', icon: Settings },
];

type DeleteTarget =
  | { kind: 'personal'; record: AttendanceRecord }
  | { kind: 'employee'; employee: Employee }
  | { kind: 'employeeLog'; log: EmployeeLog };

interface EmployeeLogModalState {
  open: boolean;
  employee: Employee | null;
  log: EmployeeLog | null;
  initialDate?: string;
}

interface EmployeeNoteModalState {
  open: boolean;
  employee: Employee | null;
  log: EmployeeLog | null;
  dateKey: string;
}

interface PendingLocationCheckIn {
  open: boolean;
  employee: Employee | null;
  pendingNote: string;
  geoMessage: string;
  retrying: boolean;
}

function getInitialTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function getInitialTab(): AppTab {
  if (typeof window === 'undefined') return 'today';
  const param = new URLSearchParams(window.location.search).get('tab');
  if (
    param === 'today' ||
    param === 'history' ||
    param === 'stats' ||
    param === 'employees' ||
    param === 'settings'
  ) {
    return param;
  }
  return 'today';
}

function DavomatShell() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeLogs, setEmployeeLogs] = useState<EmployeeLog[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>(getInitialTab);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Personal record modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);

  // Employee modals
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [empLogModal, setEmpLogModal] = useState<EmployeeLogModalState>({
    open: false,
    employee: null,
    log: null,
  });
  const [empNoteModal, setEmpNoteModal] = useState<EmployeeNoteModalState>({
    open: false,
    employee: null,
    log: null,
    dateKey: getDateKey(Date.now()),
  });
  const [locCheckInModal, setLocCheckInModal] = useState<PendingLocationCheckIn>({
    open: false,
    employee: null,
    pendingNote: '',
    geoMessage: '',
    retrying: false,
  });

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Live clock tick (1s) for smooth active timer display
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Auth Readiness Gate (+ handle redirect result for mobile standalone / TWA)
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      const code = (err as { code?: string })?.code ?? '';
      if (code && code !== 'auth/popup-closed-by-user') {
        console.error(err);
        setAuthError('Google bilan kirish amalga oshmadi. Qaytadan urinib ko‘ring.');
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (nextUser) {
        setDataLoading(true);
        try {
          const loadedProfile = await ensureUserProfile(nextUser);
          setProfile(loadedProfile);
        } catch (err) {
          console.error(err);
          setAuthError('Profilni yuklashda xatolik yuz berdi. Qayta urinib ko‘ring.');
        } finally {
          setDataLoading(false);
        }
      } else {
        setProfile(null);
        setRecords([]);
        setEmployees([]);
        setEmployeeLogs([]);
        setDataLoading(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Real-time listeners (gated on authReady && uid)
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubAttendance = subscribeAttendanceRecords(
      uid,
      (items) => {
        setRecords(items);
        setActionError(null);
      },
      (err) => {
        console.error(err);
        setActionError('Yozuvlarni yuklashda xatolik yuz berdi.');
      }
    );
    const unsubEmployees = subscribeEmployees(
      uid,
      (items) => {
        setEmployees(items);
        setSelectedEmployee((prev) =>
          prev ? items.find((i) => i.id === prev.id) ?? null : null
        );
      },
      (err) => {
        console.error(err);
        setActionError('Ishchilar ro‘yxatini yuklashda xatolik yuz berdi.');
      }
    );
    const unsubEmployeeLogs = subscribeEmployeeLogs(
      uid,
      (items) => {
        setEmployeeLogs(items);
      },
      (err) => {
        console.error(err);
        setActionError('Ishchilar keldi-ketdi yozuvlarini yuklashda xatolik yuz berdi.');
      }
    );

    return () => {
      unsubAttendance();
      unsubEmployees();
      unsubEmployeeLogs();
    };
  }, [authReady, uid]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        return;
      }
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          console.error(redirectErr);
        }
      }
      setAuthError('Google bilan kirish amalga oshmadi. Qaytadan urinib ko‘ring.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('today');
  };

  // Personal attendance handlers
  const handleCheckIn = async (location: WorkLocation, note: string) => {
    if (!user || !profile) return;
    setActionError(null);
    try {
      await checkInShift(
        user.uid,
        location,
        profile.workStart,
        profile.graceMinutes,
        note
      );
    } catch (err) {
      console.error(err);
      setActionError('Ishga kelishni saqlashda xatolik yuz berdi.');
    }
  };

  const handleStartBreak = async (record: AttendanceRecord) => {
    setActionError(null);
    try {
      await startBreak(record);
    } catch (err) {
      console.error(err);
      setActionError('Tanaffusni boshlashda xatolik yuz berdi.');
    }
  };

  const handleEndBreak = async (record: AttendanceRecord) => {
    setActionError(null);
    try {
      await endBreak(record);
    } catch (err) {
      console.error(err);
      setActionError('Tanaffusdan qaytishni saqlashda xatolik yuz berdi.');
    }
  };

  const handleCheckOut = async (record: AttendanceRecord, note: string) => {
    setActionError(null);
    try {
      await checkOutShift(record, note);
    } catch (err) {
      console.error(err);
      setActionError('Ishdan ketishni saqlashda xatolik yuz berdi.');
    }
  };

  const handleSaveNoteOrLocation = async (
    recordId: string,
    note: string,
    location: WorkLocation
  ) => {
    setActionError(null);
    try {
      await updateShiftNoteOrLocation(recordId, note, location);
    } catch (err) {
      console.error(err);
      setActionError('Izohni saqlashda xatolik yuz berdi.');
    }
  };

  const handleSaveManual = async (input: ManualShiftInput) => {
    if (!user || !profile) return;
    setActionError(null);
    if (editingRecord) {
      await updateManualShift(editingRecord, input, profile.workStart, profile.graceMinutes);
    } else {
      await createManualShift(user.uid, input, profile.workStart, profile.graceMinutes);
    }
  };

  // Employee management handlers
  const handleSaveEmployee = async (
    input: EmployeeInput,
    existing: Employee | null
  ) => {
    if (!user) return;
    setActionError(null);
    if (existing) {
      await updateEmployee(existing.id, input);
    } else {
      await createEmployee(user.uid, input);
    }
  };

  const handleCheckInEmployee = async (emp: Employee, pendingNote = '') => {
    if (!user) return;
    setActionError(null);
    try {
      const geoResult = await requestCurrentLocation();
      if (geoResult.ok) {
        await checkInEmployee(user.uid, emp, 'office', pendingNote, geoResult.geo);
      } else {
        setLocCheckInModal({
          open: true,
          employee: emp,
          pendingNote,
          geoMessage: geoResult.message,
          retrying: false,
        });
      }
    } catch (err) {
      console.error(err);
      setActionError('Ishchi kelishini saqlashda xatolik yuz berdi.');
    }
  };

  const handleRetryCheckInLocation = async () => {
    if (!user || !locCheckInModal.employee) return;
    setLocCheckInModal((prev) => ({ ...prev, retrying: true }));
    try {
      const geoResult = await requestCurrentLocation();
      if (geoResult.ok) {
        await checkInEmployee(
          user.uid,
          locCheckInModal.employee,
          'office',
          locCheckInModal.pendingNote,
          geoResult.geo
        );
        setLocCheckInModal({
          open: false,
          employee: null,
          pendingNote: '',
          geoMessage: '',
          retrying: false,
        });
      } else {
        setLocCheckInModal((prev) => ({
          ...prev,
          retrying: false,
          geoMessage: geoResult.message,
        }));
      }
    } catch (err) {
      console.error(err);
      setLocCheckInModal((prev) => ({ ...prev, retrying: false }));
      setActionError('Ishchi kelishini saqlashda xatolik yuz berdi.');
    }
  };

  const handleConfirmCheckInWithoutLocation = async (reason: string) => {
    if (!user || !locCheckInModal.employee) return;
    setActionError(null);
    await checkInEmployee(
      user.uid,
      locCheckInModal.employee,
      'office',
      locCheckInModal.pendingNote,
      {
        locationGranted: false,
        latitude: null,
        longitude: null,
        locationAccuracy: null,
        locationDeniedReason: reason,
      }
    );
  };

  const handleStartEmpBreak = async (log: EmployeeLog) => {
    setActionError(null);
    try {
      await startEmployeeBreak(log);
    } catch (err) {
      console.error(err);
      setActionError('Ishchi tanaffusini saqlashda xatolik yuz berdi.');
    }
  };

  const handleEndEmpBreak = async (log: EmployeeLog) => {
    setActionError(null);
    try {
      await endEmployeeBreak(log);
    } catch (err) {
      console.error(err);
      setActionError('Tanaffusdan qaytishni saqlashda xatolik yuz berdi.');
    }
  };

  const handleCheckOutEmployee = async (log: EmployeeLog) => {
    setActionError(null);
    try {
      await checkOutEmployee(log);
    } catch (err) {
      console.error(err);
      setActionError('Ishchi ketishini saqlashda xatolik yuz berdi.');
    }
  };

  const handleSaveEmployeeLog = async (input: ManualShiftInput) => {
    if (!user || !empLogModal.employee) return;
    setActionError(null);
    if (empLogModal.log) {
      await updateManualEmployeeLog(empLogModal.log, empLogModal.employee, input);
    } else {
      await createManualEmployeeLog(user.uid, empLogModal.employee, input);
    }
  };

  const handleSaveEmployeeNote = async (note: string) => {
    if (!user || !empNoteModal.employee) return;
    setActionError(null);
    if (empNoteModal.log) {
      await updateEmployeeLogNote(empNoteModal.log.id, note);
    } else {
      await handleCheckInEmployee(empNoteModal.employee, note);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      if (deleteTarget.kind === 'personal') {
        await deleteShift(deleteTarget.record.id);
      } else if (deleteTarget.kind === 'employee') {
        await deleteEmployee(deleteTarget.employee.id);
        setSelectedEmployee(null);
      } else {
        await deleteEmployeeLog(deleteTarget.log.id);
      }
      setDeleteTarget(null);
    } catch (err) {
      console.error(err);
      setActionError('O‘chirishda xatolik yuz berdi.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveSchedule = async (input: UserScheduleInput) => {
    if (!user || !profile) return;
    await updateUserSchedule(user.uid, input);
    setProfile({ ...profile, ...input });
  };

  if (!authReady || (user && dataLoading && !profile)) {
    return (
      <div className="min-h-screen relative flex items-center justify-center">
        <WinterBackdrop theme={theme} />
        <div className="text-center bg-white/70 dark:bg-[#1C1C1E]/70 backdrop-blur-2xl rounded-[24px] px-8 py-6 border border-white/70 dark:border-white/15">
          <div className="w-7 h-7 border-2 border-[#007AFF] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-[#1D1D1F] dark:text-[#F5F5F7]">Yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <SignInView
        onSignIn={handleSignIn}
        error={authError}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const deleteTitle =
    deleteTarget?.kind === 'employee'
      ? 'Ishchini o‘chirish'
      : 'Yozuvni o‘chirish';

  const deleteDescription =
    deleteTarget?.kind === 'employee'
      ? `${deleteTarget.employee.fullName} ro‘yxatdan o‘chiriladi.`
      : deleteTarget?.kind === 'personal'
        ? `${formatUzShortDate(deleteTarget.record.date)} sanasidagi smena yozuvi butunlay o‘chiriladi.`
        : deleteTarget?.kind === 'employeeLog'
          ? `${formatUzShortDate(deleteTarget.log.date)} sanasidagi ishchi yozuvi butunlay o‘chiriladi.`
          : '';

  return (
    <div className="min-h-screen relative text-[#1D1D1F] dark:text-[#F5F5F7] flex flex-col">
      <WinterBackdrop theme={theme} />
      {/* Sticky Apple Translucent Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-white/55 dark:bg-[#0D1321]/55 backdrop-blur-2xl backdrop-saturate-[190%] border-b border-white/60 dark:border-white/[0.12]">
        <div className="w-full max-w-6xl mx-auto h-full px-5 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="text-lg font-semibold tracking-tight whitespace-nowrap shrink-0"
          >
            Davomat
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            aria-label="Asosiy navigatsiya"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-[#1D1D1F] dark:text-white border-[#1D1D1F] dark:border-white'
                      : 'text-[#6E6E73] dark:text-[#98989D] border-transparent hover:text-[#1D1D1F] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single translucent glass utility action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Yorug‘ rejim' : 'Qorong‘u rejim'}
              className="apple-btn-glass min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full"
            >
              {theme === 'dark' ? (
                <Sun className="w-[17px] h-[17px]" />
              ) : (
                <Moon className="w-[17px] h-[17px]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-9 pb-24 md:pb-12">
        {actionError && (
          <div className="mb-5 px-4 py-3 rounded-[14px] bg-[#FF3B30]/12 backdrop-blur-xl border border-[#FF3B30]/20 text-[#D70015] dark:text-[#FF6961] text-sm flex items-center justify-between gap-4">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-xs font-medium underline whitespace-nowrap"
            >
              Yopish
            </button>
          </div>
        )}

        {activeTab === 'today' && (
          <TodayView
            profile={profile}
            records={records}
            employees={employees}
            employeeLogs={employeeLogs}
            nowMs={nowMs}
            onCheckIn={handleCheckIn}
            onStartBreak={handleStartBreak}
            onEndBreak={handleEndBreak}
            onCheckOut={handleCheckOut}
            onSaveNoteOrLocation={handleSaveNoteOrLocation}
            onEditRecord={(rec) => {
              setEditingRecord(rec);
              setModalOpen(true);
            }}
            onOpenManualCreate={() => {
              setEditingRecord(null);
              setModalOpen(true);
            }}
            onOpenEmployees={() => setActiveTab('employees')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            records={records}
            nowMs={nowMs}
            dailyGoalMinutes={profile.dailyGoalMinutes}
            onEditRecord={(rec) => {
              setEditingRecord(rec);
              setModalOpen(true);
            }}
            onDeleteRecord={(rec) => setDeleteTarget({ kind: 'personal', record: rec })}
            onOpenManualCreate={() => {
              setEditingRecord(null);
              setModalOpen(true);
            }}
          />
        )}

        {activeTab === 'stats' && (
          <StatsView
            records={records}
            employees={employees}
            employeeLogs={employeeLogs}
            nowMs={nowMs}
            dailyGoalMinutes={profile.dailyGoalMinutes}
          />
        )}

        {activeTab === 'employees' && (
          <EmployeesView
            employees={employees}
            employeeLogs={employeeLogs}
            nowMs={nowMs}
            onAddEmployee={() => {
              setEditingEmployee(null);
              setEmployeeModalOpen(true);
            }}
            onSelectEmployee={(emp) => setSelectedEmployee(emp)}
            onCheckInEmployee={handleCheckInEmployee}
            onStartEmployeeBreak={handleStartEmpBreak}
            onEndEmployeeBreak={handleEndEmpBreak}
            onCheckOutEmployee={handleCheckOutEmployee}
            onEditEmployeeLog={(log, emp) =>
              setEmpLogModal({ open: true, employee: emp, log })
            }
            onAddEmployeeLog={(emp, dateKey) =>
              setEmpLogModal({ open: true, employee: emp, log: null, initialDate: dateKey })
            }
            onOpenNote={(emp, log, dateKey) =>
              setEmpNoteModal({ open: true, employee: emp, log, dateKey })
            }
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            profile={profile}
            theme={theme}
            onToggleTheme={toggleTheme}
            onSaveSchedule={handleSaveSchedule}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Mobile iOS-Style Frosted Bottom Tab Bar */}
      <nav
        aria-label="Mobil navigatsiya"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/62 dark:bg-[#0D1321]/64 backdrop-blur-2xl backdrop-saturate-[200%] border-t border-white/70 dark:border-white/[0.12] pb-safe"
      >
        <div className="grid grid-cols-5 h-[64px] px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 transition-all ${
                  active
                    ? 'text-[#111827] dark:text-white'
                    : 'text-[#6E6E73] dark:text-[#98A4B8]'
                }`}
              >
                <span
                  className={`w-10 h-7 rounded-full flex items-center justify-center transition-all ${
                    active ? 'apple-glass-icon apple-glass-icon-blue' : ''
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.75} />
                </span>
                <span className="text-[10px] font-medium tracking-tight leading-none truncate max-w-full px-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Personal Manual Entry / Edit Modal */}
      <RecordModal
        open={modalOpen}
        editingRecord={editingRecord}
        defaultLocation={profile.defaultLocation}
        defaultWorkStart={profile.workStart}
        defaultWorkEnd={profile.workEnd}
        onSave={handleSaveManual}
        onClose={() => {
          setModalOpen(false);
          setEditingRecord(null);
        }}
      />

      {/* Employee Attendance Log Modal */}
      <RecordModal
        open={empLogModal.open}
        title={
          empLogModal.log
            ? 'Ishchi vaqtini tahrirlash'
            : 'Ishchi vaqtini kiritish'
        }
        subtitle={empLogModal.employee?.fullName}
        initialDate={empLogModal.initialDate}
        editingRecord={empLogModal.log}
        defaultLocation="office"
        defaultWorkStart={empLogModal.employee?.workStart || profile.workStart}
        defaultWorkEnd={empLogModal.employee?.workEnd || profile.workEnd}
        onSave={handleSaveEmployeeLog}
        onClose={() => setEmpLogModal({ open: false, employee: null, log: null })}
      />

      {/* Add / Edit Employee Modal */}
      <EmployeeModal
        open={employeeModalOpen}
        editingEmployee={editingEmployee}
        defaultWorkStart={profile.workStart}
        defaultWorkEnd={profile.workEnd}
        defaultGraceMinutes={profile.graceMinutes}
        onSave={handleSaveEmployee}
        onClose={() => {
          setEmployeeModalOpen(false);
          setEditingEmployee(null);
        }}
      />

      {/* Employee History Detail Modal */}
      <EmployeeDetailModal
        employee={selectedEmployee}
        logs={employeeLogs}
        nowMs={nowMs}
        onEditEmployee={(emp) => {
          setEditingEmployee(emp);
          setEmployeeModalOpen(true);
        }}
        onDeleteEmployee={(emp) => setDeleteTarget({ kind: 'employee', employee: emp })}
        onAddLog={(emp) => setEmpLogModal({ open: true, employee: emp, log: null })}
        onEditLog={(log, emp) => setEmpLogModal({ open: true, employee: emp, log })}
        onDeleteLog={(log) => setDeleteTarget({ kind: 'employeeLog', log })}
        onOpenNote={(emp, log, dateKey) =>
          setEmpNoteModal({ open: true, employee: emp, log, dateKey })
        }
        onClose={() => setSelectedEmployee(null)}
      />

      {/* Employee Daily Tasks ("Bugun nimalar qildim") Modal */}
      <EmployeeNoteModal
        open={empNoteModal.open}
        employee={empNoteModal.employee}
        log={empNoteModal.log}
        dateKey={empNoteModal.dateKey}
        onSave={handleSaveEmployeeNote}
        onClose={() =>
          setEmpNoteModal((prev) => ({ ...prev, open: false, employee: null, log: null }))
        }
      />

      {/* Mandatory Reason Modal When GPS Location Is Off/Denied */}
      <CheckInLocationModal
        open={locCheckInModal.open}
        employee={locCheckInModal.employee}
        geoMessage={locCheckInModal.geoMessage}
        retrying={locCheckInModal.retrying}
        onRetryLocation={handleRetryCheckInLocation}
        onConfirmWithoutLocation={handleConfirmCheckInWithoutLocation}
        onClose={() =>
          setLocCheckInModal({
            open: false,
            employee: null,
            pendingNote: '',
            geoMessage: '',
            retrying: false,
          })
        }
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={deleteTarget != null}
        title={deleteTitle}
        description={deleteDescription}
        confirmLabel="O‘chirish"
        destructive
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DavomatShell />
    </ErrorBoundary>
  );
}
