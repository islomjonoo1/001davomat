# Security Specification — Davomat

## 1. Data Invariants
- `/users/{userId}` stores private employee profile data (PII including `email`). Only the authenticated, email-verified owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their own document. Listing `/users` is forbidden.
- `/attendance/{recordId}` stores shift check-in/check-out records. Every document belongs strictly to `ownerId == request.auth.uid`.
- List queries on `/attendance` are enforced server-side via `resource.data.ownerId == request.auth.uid`.
- `ownerId`, `uid`, and `createdAt` are immutable once created.
- `createdAt` and `updatedAt` must equal `request.time`.
- All document IDs (`userId`, `recordId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
- All string fields have strict `.size()` bounds matching `firebase-blueprint.json` (`displayName <= 120`, `email <= 160`, `photoUrl <= 500`, `note <= 500`).
- All numeric fields have strict type and range bounds (`dailyGoalMinutes` 60–960, `graceMinutes` 0–120, `totalBreakMs` 0–86400000, `breakCount` 0–50, `lateMinutes` 0–720).
- Every update uses an explicit action branch with `affectedKeys().hasOnly(...)` and runs `isValidUserProfile()` / `isValidAttendanceRecord()`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/attendance/abc123`.
2. Authenticated user reading another user's `/users/otherUid` (PII leak attempt).
3. Listing `/users` collection to enumerate emails.
4. Unverified email user (`email_verified: false`) attempting to create `/attendance/rec1`.
5. Identity spoofing: User A creating `/attendance/rec1` with `ownerId: "userB"`.
6. Shadow field injection on create: adding `isAdmin: true` to `/users/{uid}`.
7. Shadow field injection on update: adding `approved: true` to `/attendance/rec1`.
8. Immutable field tampering: changing `ownerId` or `createdAt` on `/attendance/rec1`.
9. Temporal forgery: setting `createdAt` or `updatedAt` to a past client timestamp instead of `request.time`.
10. ID poisoning: creating `/attendance/` with a 200-character or invalid-character ID (`bad$id`).
11. Value poisoning: setting `note` to a 600-character string or `totalBreakMs` to `-100` or `"invalid"`.
12. Unscoped list query: listing `/attendance` without `where('ownerId', '==', uid)`.
