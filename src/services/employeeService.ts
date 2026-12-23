import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  type CheckInGeoData,
  type Employee,
  type EmployeeInput,
  type EmployeeLog,
  type ManualShiftInput,
  type WorkLocation,
} from '../types/attendance';
import { calculateLateInfo, combineDateAndTime, getDateKey } from '../lib/dateUtils';

const EMPLOYEES_COL = 'employees';
const EMPLOYEE_LOGS_COL = 'employeeLogs';

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function sanitizeText(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function genId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function subscribeEmployees(
  uid: string,
  onData: (employees: Employee[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, EMPLOYEES_COL),
    where('ownerId', '==', uid),
    limit(150)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Employee[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          fullName: String(data.fullName ?? ''),
          position: String(data.position ?? ''),
          department: String(data.department ?? ''),
          phone: String(data.phone ?? ''),
          workStart: String(data.workStart ?? '08:00'),
          workEnd: String(data.workEnd ?? '18:00'),
          graceMinutes: Number(data.graceMinutes ?? 10),
          isActive: Boolean(data.isActive ?? true),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      items.sort((a, b) => a.fullName.localeCompare(b.fullName, 'uz'));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, EMPLOYEES_COL);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeEmployeeLogs(
  uid: string,
  onData: (logs: EmployeeLog[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, EMPLOYEE_LOGS_COL),
    where('ownerId', '==', uid),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: EmployeeLog[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          employeeId: String(data.employeeId ?? ''),
          date: String(data.date ?? ''),
          checkInMs: Number(data.checkInMs ?? 0),
          checkOutMs: data.checkOutMs == null ? null : Number(data.checkOutMs),
          status: data.status as EmployeeLog['status'],
          location: data.location as WorkLocation,
          breakStartMs: data.breakStartMs == null ? null : Number(data.breakStartMs),
          totalBreakMs: Number(data.totalBreakMs ?? 0),
          breakCount: Number(data.breakCount ?? 0),
          note: String(data.note ?? ''),
          isLate: Boolean(data.isLate),
          lateMinutes: Number(data.lateMinutes ?? 0),
          isManual: Boolean(data.isManual),
          ...(typeof data.locationGranted === 'boolean'
            ? { locationGranted: data.locationGranted }
            : {}),
          latitude:
            typeof data.latitude === 'number' && Number.isFinite(data.latitude)
              ? data.latitude
              : null,
          longitude:
            typeof data.longitude === 'number' && Number.isFinite(data.longitude)
              ? data.longitude
              : null,
          locationAccuracy:
            typeof data.locationAccuracy === 'number' && Number.isFinite(data.locationAccuracy)
              ? data.locationAccuracy
              : null,
          locationDeniedReason:
            typeof data.locationDeniedReason === 'string' ? data.locationDeniedReason : '',
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      items.sort((a, b) => b.checkInMs - a.checkInMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, EMPLOYEE_LOGS_COL);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function createEmployee(
  uid: string,
  input: EmployeeInput
): Promise<string> {
  const fullName = sanitizeText(input.fullName, BLUEPRINT_LIMITS.fullNameMaxLength);
  const position = sanitizeText(input.position, BLUEPRINT_LIMITS.positionMaxLength);
  if (!fullName || !position) {
    throw new Error('Ism-familiya va lavozim kiritilishi shart.');
  }
  if (
    !BLUEPRINT_LIMITS.timePattern.test(input.workStart) ||
    !BLUEPRINT_LIMITS.timePattern.test(input.workEnd)
  ) {
    throw new Error('Ish vaqti HH:MM formatida bo‘lishi kerak.');
  }

  const employeeId = genId('emp');
  const path = `${EMPLOYEES_COL}/${employeeId}`;

  try {
    await setDoc(doc(db, EMPLOYEES_COL, employeeId), {
      ownerId: uid,
      fullName,
      position,
      department: sanitizeText(input.department, BLUEPRINT_LIMITS.departmentMaxLength),
      phone: sanitizeText(input.phone, BLUEPRINT_LIMITS.phoneMaxLength),
      workStart: input.workStart,
      workEnd: input.workEnd,
      graceMinutes: clampNumber(
        input.graceMinutes,
        BLUEPRINT_LIMITS.graceMin,
        BLUEPRINT_LIMITS.graceMax
      ),
      isActive: Boolean(input.isActive),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return employeeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEmployee(
  employeeId: string,
  input: EmployeeInput
): Promise<void> {
  const fullName = sanitizeText(input.fullName, BLUEPRINT_LIMITS.fullNameMaxLength);
  const position = sanitizeText(input.position, BLUEPRINT_LIMITS.positionMaxLength);
  if (!fullName || !position) {
    throw new Error('Ism-familiya va lavozim kiritilishi shart.');
  }
  if (
    !BLUEPRINT_LIMITS.timePattern.test(input.workStart) ||
    !BLUEPRINT_LIMITS.timePattern.test(input.workEnd)
  ) {
    throw new Error('Ish vaqti HH:MM formatida bo‘lishi kerak.');
  }

  const path = `${EMPLOYEES_COL}/${employeeId}`;
  try {
    await updateDoc(doc(db, EMPLOYEES_COL, employeeId), {
      fullName,
      position,
      department: sanitizeText(input.department, BLUEPRINT_LIMITS.departmentMaxLength),
      phone: sanitizeText(input.phone, BLUEPRINT_LIMITS.phoneMaxLength),
      workStart: input.workStart,
      workEnd: input.workEnd,
      graceMinutes: clampNumber(
        input.graceMinutes,
        BLUEPRINT_LIMITS.graceMin,
        BLUEPRINT_LIMITS.graceMax
      ),
      isActive: Boolean(input.isActive),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmployee(employeeId: string): Promise<void> {
  const path = `${EMPLOYEES_COL}/${employeeId}`;
  try {
    await deleteDoc(doc(db, EMPLOYEES_COL, employeeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export type GeoRequestResult =
  | { ok: true; geo: CheckInGeoData }
  | { ok: false; message: string };

/**
 * Low-power one-shot geolocation lookup designed to avoid draining phone battery.
 */
export function requestCurrentLocation(): Promise<GeoRequestResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({
      ok: false,
      message: 'Ushbu qurilma yoki brauzer lokatsiyani qo‘llab-quvvatlamaydi.',
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc = Number.isFinite(pos.coords.accuracy)
          ? Math.min(BLUEPRINT_LIMITS.locationAccuracyMax, Math.max(0, Math.round(pos.coords.accuracy)))
          : null;
        resolve({
          ok: true,
          geo: {
            locationGranted: true,
            latitude: Math.min(90, Math.max(-90, lat)),
            longitude: Math.min(180, Math.max(-180, lng)),
            locationAccuracy: acc,
            locationDeniedReason: '',
          },
        });
      },
      (err) => {
        let message = 'Lokatsiyani aniqlab bo‘lmadi.';
        if (err.code === err.PERMISSION_DENIED) {
          message = 'Lokatsiya ruxsati berilmagan yoki o‘chirib qo‘yilgan.';
        } else if (err.code === err.TIMEOUT) {
          message = 'Lokatsiyani aniqlash vaqti tugadi (GPS signali kuchsiz).';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          message = 'Joylashuv ma’lumotini olib bo‘lmadi.';
        }
        resolve({ ok: false, message });
      },
      {
        enableHighAccuracy: false,
        timeout: 6500,
        maximumAge: 60_000,
      }
    );
  });
}

export async function checkInEmployee(
  uid: string,
  employee: Employee,
  location: WorkLocation = 'office',
  note = '',
  geo?: CheckInGeoData
): Promise<string> {
  const nowMs = Date.now();
  const dateKey = getDateKey(nowMs);
  const late = calculateLateInfo(nowMs, employee.workStart, employee.graceMinutes);
  const logId = genId(`el-${dateKey}`);
  const path = `${EMPLOYEE_LOGS_COL}/${logId}`;

  const geoPayload: Record<string, unknown> = {};
  if (geo) {
    if (geo.locationGranted && geo.latitude != null && geo.longitude != null) {
      geoPayload.locationGranted = true;
      geoPayload.latitude = Math.min(90, Math.max(-90, Number(geo.latitude.toFixed(6))));
      geoPayload.longitude = Math.min(180, Math.max(-180, Number(geo.longitude.toFixed(6))));
      geoPayload.locationAccuracy =
        geo.locationAccuracy != null
          ? clampNumber(geo.locationAccuracy, 0, BLUEPRINT_LIMITS.locationAccuracyMax)
          : null;
      geoPayload.locationDeniedReason = '';
    } else {
      const cleanReason = sanitizeText(
        geo.locationDeniedReason,
        BLUEPRINT_LIMITS.locationDeniedReasonMaxLength
      );
      if (!cleanReason) {
        throw new Error('Lokatsiyasiz kirish uchun izoh yozilishi shart.');
      }
      geoPayload.locationGranted = false;
      geoPayload.latitude = null;
      geoPayload.longitude = null;
      geoPayload.locationAccuracy = null;
      geoPayload.locationDeniedReason = cleanReason;
    }
  }

  try {
    await setDoc(doc(db, EMPLOYEE_LOGS_COL, logId), {
      ownerId: uid,
      employeeId: employee.id,
      date: dateKey,
      checkInMs: nowMs,
      checkOutMs: null,
      status: 'active',
      location,
      breakStartMs: null,
      totalBreakMs: 0,
      breakCount: 0,
      note: sanitizeText(note, BLUEPRINT_LIMITS.noteMaxLength),
      isLate: late.isLate,
      lateMinutes: late.lateMinutes,
      isManual: false,
      ...geoPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function startEmployeeBreak(log: EmployeeLog): Promise<void> {
  if (log.status !== 'active') return;
  const nowMs = Math.max(Date.now(), log.checkInMs);
  const path = `${EMPLOYEE_LOGS_COL}/${log.id}`;
  try {
    await updateDoc(doc(db, EMPLOYEE_LOGS_COL, log.id), {
      status: 'on_break',
      breakStartMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function endEmployeeBreak(log: EmployeeLog): Promise<void> {
  if (log.status !== 'on_break' || log.breakStartMs == null) return;
  const nowMs = Math.max(Date.now(), log.breakStartMs);
  const delta = Math.max(0, nowMs - log.breakStartMs);
  const nextTotalBreak = Math.min(
    BLUEPRINT_LIMITS.totalBreakMsMax,
    log.totalBreakMs + delta
  );
  const nextCount = Math.min(BLUEPRINT_LIMITS.breakCountMax, log.breakCount + 1);
  const path = `${EMPLOYEE_LOGS_COL}/${log.id}`;

  try {
    await updateDoc(doc(db, EMPLOYEE_LOGS_COL, log.id), {
      status: 'active',
      breakStartMs: null,
      totalBreakMs: nextTotalBreak,
      breakCount: nextCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function checkOutEmployee(log: EmployeeLog): Promise<void> {
  if (log.status === 'completed') return;
  const nowMs = Math.max(Date.now(), log.checkInMs);
  let nextTotalBreak = log.totalBreakMs;
  let nextCount = log.breakCount;

  if (log.status === 'on_break' && log.breakStartMs != null) {
    const delta = Math.max(0, nowMs - log.breakStartMs);
    nextTotalBreak = Math.min(BLUEPRINT_LIMITS.totalBreakMsMax, log.totalBreakMs + delta);
    nextCount = Math.min(BLUEPRINT_LIMITS.breakCountMax, log.breakCount + 1);
  }

  const path = `${EMPLOYEE_LOGS_COL}/${log.id}`;
  try {
    await updateDoc(doc(db, EMPLOYEE_LOGS_COL, log.id), {
      status: 'completed',
      checkOutMs: nowMs,
      breakStartMs: null,
      totalBreakMs: nextTotalBreak,
      breakCount: nextCount,
      note: sanitizeText(log.note, BLUEPRINT_LIMITS.noteMaxLength),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createManualEmployeeLog(
  uid: string,
  employee: Employee,
  input: ManualShiftInput
): Promise<void> {
  if (!BLUEPRINT_LIMITS.datePattern.test(input.date)) {
    throw new Error('Sana noto‘g‘ri formatda.');
  }
  const checkInMs = combineDateAndTime(input.date, input.checkInTime);
  const checkOutMs = input.checkOutTime
    ? combineDateAndTime(input.date, input.checkOutTime)
    : null;
  if (checkOutMs != null && checkOutMs < checkInMs) {
    throw new Error('Ketish vaqti kelish vaqtidan oldin bo‘lishi mumkin emas.');
  }
  const totalBreakMs = clampNumber(
    input.breakMinutes * 60_000,
    0,
    BLUEPRINT_LIMITS.totalBreakMsMax
  );
  const late = calculateLateInfo(checkInMs, employee.workStart, employee.graceMinutes);
  const logId = genId(`el-${input.date}`);
  const path = `${EMPLOYEE_LOGS_COL}/${logId}`;

  try {
    await setDoc(doc(db, EMPLOYEE_LOGS_COL, logId), {
      ownerId: uid,
      employeeId: employee.id,
      date: input.date,
      checkInMs,
      checkOutMs,
      status: checkOutMs != null ? 'completed' : 'active',
      location: input.location,
      breakStartMs: null,
      totalBreakMs,
      breakCount: totalBreakMs > 0 ? 1 : 0,
      note: sanitizeText(input.note, BLUEPRINT_LIMITS.noteMaxLength),
      isLate: late.isLate,
      lateMinutes: late.lateMinutes,
      isManual: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateManualEmployeeLog(
  log: EmployeeLog,
  employee: Employee,
  input: ManualShiftInput
): Promise<void> {
  if (!BLUEPRINT_LIMITS.datePattern.test(input.date)) {
    throw new Error('Sana noto‘g‘ri formatda.');
  }
  const checkInMs = combineDateAndTime(input.date, input.checkInTime);
  const hasCheckOut = input.checkOutTime.trim().length === 5;
  if (log.status === 'completed' && !hasCheckOut) {
    throw new Error('Yakunlangan smena uchun ketish vaqti kiritilishi kerak.');
  }
  const checkOutMs = hasCheckOut ? combineDateAndTime(input.date, input.checkOutTime) : null;
  if (checkOutMs != null && checkOutMs < checkInMs) {
    throw new Error('Ketish vaqti kelish vaqtidan oldin bo‘lishi mumkin emas.');
  }

  const totalBreakMs = clampNumber(
    input.breakMinutes * 60_000,
    0,
    BLUEPRINT_LIMITS.totalBreakMsMax
  );
  const late = calculateLateInfo(checkInMs, employee.workStart, employee.graceMinutes);
  const nextStatus =
    checkOutMs != null ? 'completed' : log.status === 'on_break' ? 'on_break' : 'active';
  const nextBreakStartMs =
    nextStatus === 'on_break' && log.breakStartMs != null
      ? Math.max(checkInMs, log.breakStartMs)
      : null;

  const path = `${EMPLOYEE_LOGS_COL}/${log.id}`;
  try {
    await updateDoc(doc(db, EMPLOYEE_LOGS_COL, log.id), {
      date: input.date,
      checkInMs,
      checkOutMs,
      status: nextStatus,
      location: input.location,
      breakStartMs: nextBreakStartMs,
      totalBreakMs,
      breakCount: totalBreakMs > 0 ? Math.max(1, log.breakCount) : 0,
      note: sanitizeText(input.note, BLUEPRINT_LIMITS.noteMaxLength),
      isLate: late.isLate,
      lateMinutes: late.lateMinutes,
      isManual: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateEmployeeLogNote(
  logId: string,
  note: string
): Promise<void> {
  const path = `${EMPLOYEE_LOGS_COL}/${logId}`;
  try {
    await updateDoc(doc(db, EMPLOYEE_LOGS_COL, logId), {
      note: sanitizeText(note, BLUEPRINT_LIMITS.noteMaxLength),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmployeeLog(logId: string): Promise<void> {
  const path = `${EMPLOYEE_LOGS_COL}/${logId}`;
  try {
    await deleteDoc(doc(db, EMPLOYEE_LOGS_COL, logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
