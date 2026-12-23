import type { Timestamp } from 'firebase/firestore';

export type WorkLocation = 'office' | 'remote' | 'field';
export type ShiftStatus = 'active' | 'on_break' | 'completed';
export type AppTab = 'today' | 'history' | 'stats' | 'employees' | 'settings';
export type ThemeMode = 'light' | 'dark';

/**
 * Validation constants synchronized verbatim with firebase-blueprint.json
 * and firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  idMaxLength: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  displayNameMaxLength: 120,
  fullNameMaxLength: 120,
  positionMaxLength: 100,
  departmentMaxLength: 80,
  phoneMaxLength: 40,
  emailMaxLength: 160,
  photoUrlMaxLength: 500,
  timePattern: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  dailyGoalMin: 60,
  dailyGoalMax: 960,
  graceMin: 0,
  graceMax: 120,
  totalBreakMsMax: 86_400_000,
  breakCountMax: 50,
  noteMaxLength: 500,
  locationDeniedReasonMaxLength: 300,
  locationAccuracyMax: 100_000,
  lateMinutesMax: 720,
  minEpochMs: 1_577_836_800_000, // 2020-01-01
  maxEpochMs: 4_102_444_800_000, // 2100-01-01
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  workStart: string;
  workEnd: string;
  dailyGoalMinutes: number;
  graceMinutes: number;
  defaultLocation: WorkLocation;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserScheduleInput {
  workStart: string;
  workEnd: string;
  dailyGoalMinutes: number;
  graceMinutes: number;
  defaultLocation: WorkLocation;
}

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  date: string;
  checkInMs: number;
  checkOutMs: number | null;
  status: ShiftStatus;
  location: WorkLocation;
  breakStartMs: number | null;
  totalBreakMs: number;
  breakCount: number;
  note: string;
  isLate: boolean;
  lateMinutes: number;
  isManual: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Employee {
  id: string;
  ownerId: string;
  fullName: string;
  position: string;
  department: string;
  phone: string;
  workStart: string;
  workEnd: string;
  graceMinutes: number;
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface EmployeeInput {
  fullName: string;
  position: string;
  department: string;
  phone: string;
  workStart: string;
  workEnd: string;
  graceMinutes: number;
  isActive: boolean;
}

export interface EmployeeLog {
  id: string;
  ownerId: string;
  employeeId: string;
  date: string;
  checkInMs: number;
  checkOutMs: number | null;
  status: ShiftStatus;
  location: WorkLocation;
  breakStartMs: number | null;
  totalBreakMs: number;
  breakCount: number;
  note: string;
  isLate: boolean;
  lateMinutes: number;
  isManual: boolean;
  locationGranted?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  locationAccuracy?: number | null;
  locationDeniedReason?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CheckInGeoData {
  locationGranted: boolean;
  latitude: number | null;
  longitude: number | null;
  locationAccuracy: number | null;
  locationDeniedReason: string;
}

export interface ManualShiftInput {
  date: string;
  checkInTime: string;
  checkOutTime: string;
  breakMinutes: number;
  location: WorkLocation;
  note: string;
}

export const DEFAULT_SCHEDULE: UserScheduleInput = {
  workStart: '08:00',
  workEnd: '18:00',
  dailyGoalMinutes: 600,
  graceMinutes: 10,
  defaultLocation: 'office',
};

export const LOCATION_LABELS: Record<WorkLocation, string> = {
  office: 'Ofis',
  remote: 'Masofadan',
  field: 'Xizmat safari',
};

export const STATUS_LABELS: Record<ShiftStatus, string> = {
  active: 'Ishda',
  on_break: 'Tanaffusda',
  completed: 'Yakunlangan',
};
