import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_SCHEDULE,
  type AttendanceRecord,
  type ManualShiftInput,
  type UserProfile,
  type UserScheduleInput,
  type WorkLocation,
} from '../types/attendance';
import { calculateLateInfo, combineDateAndTime, getDateKey } from '../lib/dateUtils';

const USERS_COL = 'users';
const ATTENDANCE_COL = 'attendance';

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function sanitizeNote(note: string): string {
  return note.trim().slice(0, BLUEPRINT_LIMITS.noteMaxLength);
}

function generateRecordId(dateKey: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `sh-${dateKey}-${Date.now()}-${rand}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `${USERS_COL}/${user.uid}`;
  const ref = doc(db, USERS_COL, user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      const safeDisplayName = (user.displayName || existing.displayName || 'Foydalanuvchi')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.displayNameMaxLength);
      const safePhoto = (user.photoURL || '').slice(0, BLUEPRINT_LIMITS.photoUrlMaxLength);

      if (
        safeDisplayName !== existing.displayName ||
        (safePhoto && safePhoto !== (existing.photoUrl || ''))
      ) {
        await updateDoc(ref, {
          displayName: safeDisplayName,
          ...(safePhoto ? { photoUrl: safePhoto } : {}),
          updatedAt: serverTimestamp(),
        });
        return {
          ...existing,
          displayName: safeDisplayName,
          photoUrl: safePhoto || existing.photoUrl,
        };
      }
      return existing;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Foydalanuvchi')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.displayNameMaxLength);
    const email = (user.email || '').trim().slice(0, BLUEPRINT_LIMITS.emailMaxLength);
    const photoUrl = (user.photoURL || '').slice(0, BLUEPRINT_LIMITS.photoUrlMaxLength);

    const payload = {
      uid: user.uid,
      displayName,
      email,
      ...(photoUrl ? { photoUrl } : {}),
      ...DEFAULT_SCHEDULE,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserSchedule(
  uid: string,
  input: UserScheduleInput
): Promise<void> {
  if (
    !BLUEPRINT_LIMITS.timePattern.test(input.workStart) ||
    !BLUEPRINT_LIMITS.timePattern.test(input.workEnd)
  ) {
    throw new Error('Ish vaqti HH:MM formatida bo‘lishi kerak.');
  }

  const path = `${USERS_COL}/${uid}`;
  try {
    await updateDoc(doc(db, USERS_COL, uid), {
      workStart: input.workStart,
      workEnd: input.workEnd,
      dailyGoalMinutes: clampNumber(
        input.dailyGoalMinutes,
        BLUEPRINT_LIMITS.dailyGoalMin,
        BLUEPRINT_LIMITS.dailyGoalMax
      ),
      graceMinutes: clampNumber(
        input.graceMinutes,
        BLUEPRINT_LIMITS.graceMin,
        BLUEPRINT_LIMITS.graceMax
      ),
      defaultLocation: input.defaultLocation,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAttendanceRecords(
  uid: string,
  onData: (records: AttendanceRecord[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, ATTENDANCE_COL),
    where('ownerId', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: AttendanceRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          date: String(data.date ?? ''),
          checkInMs: Number(data.checkInMs ?? 0),
          checkOutMs: data.checkOutMs == null ? null : Number(data.checkOutMs),
          status: data.status as AttendanceRecord['status'],
          location: data.location as WorkLocation,
          breakStartMs: data.breakStartMs == null ? null : Number(data.breakStartMs),
          totalBreakMs: Number(data.totalBreakMs ?? 0),
          breakCount: Number(data.breakCount ?? 0),
          note: String(data.note ?? ''),
          isLate: Boolean(data.isLate),
          lateMinutes: Number(data.lateMinutes ?? 0),
          isManual: Boolean(data.isManual),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });

      items.sort((a, b) => b.checkInMs - a.checkInMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ATTENDANCE_COL);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function checkInShift(
  uid: string,
  location: WorkLocation,
  workStart: string,
  graceMinutes: number,
  note = ''
): Promise<string> {
  const nowMs = Date.now();
  const dateKey = getDateKey(nowMs);
  const recordId = generateRecordId(dateKey);
  const late = calculateLateInfo(nowMs, workStart, graceMinutes);
  const path = `${ATTENDANCE_COL}/${recordId}`;

  try {
    await setDoc(doc(db, ATTENDANCE_COL, recordId), {
      ownerId: uid,
      date: dateKey,
      checkInMs: nowMs,
      checkOutMs: null,
      status: 'active',
      location,
      breakStartMs: null,
      totalBreakMs: 0,
      breakCount: 0,
      note: sanitizeNote(note),
      isLate: late.isLate,
      lateMinutes: late.lateMinutes,
      isManual: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return recordId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function startBreak(record: AttendanceRecord): Promise<void> {
  if (record.status !== 'active') return;
  const nowMs = Math.max(Date.now(), record.checkInMs);
  const path = `${ATTENDANCE_COL}/${record.id}`;
  try {
    await updateDoc(doc(db, ATTENDANCE_COL, record.id), {
      status: 'on_break',
      breakStartMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function endBreak(record: AttendanceRecord): Promise<void> {
  if (record.status !== 'on_break' || record.breakStartMs == null) return;
  const nowMs = Math.max(Date.now(), record.breakStartMs);
  const delta = Math.max(0, nowMs - record.breakStartMs);
  const nextTotalBreak = Math.min(
    BLUEPRINT_LIMITS.totalBreakMsMax,
    record.totalBreakMs + delta
  );
  const nextCount = Math.min(BLUEPRINT_LIMITS.breakCountMax, record.breakCount + 1);
  const path = `${ATTENDANCE_COL}/${record.id}`;

  try {
    await updateDoc(doc(db, ATTENDANCE_COL, record.id), {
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

export async function checkOutShift(
  record: AttendanceRecord,
  noteOverride?: string
): Promise<void> {
  if (record.status === 'completed') return;
  const nowMs = Math.max(Date.now(), record.checkInMs);
  let nextTotalBreak = record.totalBreakMs;
  let nextCount = record.breakCount;

  if (record.status === 'on_break' && record.breakStartMs != null) {
    const delta = Math.max(0, nowMs - record.breakStartMs);
    nextTotalBreak = Math.min(BLUEPRINT_LIMITS.totalBreakMsMax, record.totalBreakMs + delta);
    nextCount = Math.min(BLUEPRINT_LIMITS.breakCountMax, record.breakCount + 1);
  }

  const finalNote = sanitizeNote(noteOverride !== undefined ? noteOverride : record.note);
  const path = `${ATTENDANCE_COL}/${record.id}`;

  try {
    await updateDoc(doc(db, ATTENDANCE_COL, record.id), {
      status: 'completed',
      checkOutMs: nowMs,
      breakStartMs: null,
      totalBreakMs: nextTotalBreak,
      breakCount: nextCount,
      note: finalNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateShiftNoteOrLocation(
  recordId: string,
  note: string,
  location: WorkLocation
): Promise<void> {
  const path = `${ATTENDANCE_COL}/${recordId}`;
  try {
    await updateDoc(doc(db, ATTENDANCE_COL, recordId), {
      note: sanitizeNote(note),
      location,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createManualShift(
  uid: string,
  input: ManualShiftInput,
  workStart: string,
  graceMinutes: number
): Promise<void> {
  if (!BLUEPRINT_LIMITS.datePattern.test(input.date)) {
    throw new Error('Sana noto‘g‘ri formatda.');
  }
  const checkInMs = combineDateAndTime(input.date, input.checkInTime);
  const checkOutMs = combineDateAndTime(input.date, input.checkOutTime);
  if (checkOutMs < checkInMs) {
    throw new Error('Ketish vaqti kelish vaqtidan oldin bo‘lishi mumkin emas.');
  }
  const totalBreakMs = clampNumber(
    input.breakMinutes * 60_000,
    0,
    BLUEPRINT_LIMITS.totalBreakMsMax
  );
  const late = calculateLateInfo(checkInMs, workStart, graceMinutes);
  const recordId = generateRecordId(input.date);
  const path = `${ATTENDANCE_COL}/${recordId}`;

  try {
    await setDoc(doc(db, ATTENDANCE_COL, recordId), {
      ownerId: uid,
      date: input.date,
      checkInMs,
      checkOutMs,
      status: 'completed',
      location: input.location,
      breakStartMs: null,
      totalBreakMs,
      breakCount: totalBreakMs > 0 ? 1 : 0,
      note: sanitizeNote(input.note),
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

export async function updateManualShift(
  record: AttendanceRecord,
  input: ManualShiftInput,
  workStart: string,
  graceMinutes: number
): Promise<void> {
  if (!BLUEPRINT_LIMITS.datePattern.test(input.date)) {
    throw new Error('Sana noto‘g‘ri formatda.');
  }
  const checkInMs = combineDateAndTime(input.date, input.checkInTime);
  const hasCheckOut = input.checkOutTime.trim().length === 5;

  if (record.status === 'completed' && !hasCheckOut) {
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
  const late = calculateLateInfo(checkInMs, workStart, graceMinutes);
  const nextStatus = checkOutMs != null ? 'completed' : record.status === 'on_break' ? 'on_break' : 'active';
  const nextBreakStartMs =
    nextStatus === 'on_break' && record.breakStartMs != null
      ? Math.max(checkInMs, record.breakStartMs)
      : null;
  const path = `${ATTENDANCE_COL}/${record.id}`;

  try {
    await updateDoc(doc(db, ATTENDANCE_COL, record.id), {
      date: input.date,
      checkInMs,
      checkOutMs,
      status: nextStatus,
      location: input.location,
      breakStartMs: nextBreakStartMs,
      totalBreakMs,
      breakCount:
        totalBreakMs > 0 ? Math.max(1, record.breakCount) : 0,
      note: sanitizeNote(input.note),
      isLate: late.isLate,
      lateMinutes: late.lateMinutes,
      isManual: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteShift(recordId: string): Promise<void> {
  const path = `${ATTENDANCE_COL}/${recordId}`;
  try {
    await deleteDoc(doc(db, ATTENDANCE_COL, recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
