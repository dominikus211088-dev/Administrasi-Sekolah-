# Security Specification & Threat Model — SIAS-SD

## 1. Data Invariants
1. **Ownership & Isolation (PII Protection)**: Every document in `schoolProfiles`, `students`, `staff`, `attendanceRecords`, `assessments`, `p5Projects`, `bosTransactions`, `letters`, and `inventory` MUST have an immutable `ownerId` matching `request.auth.uid` on creation. Read (`get`, `list`), update, and delete access are strictly limited to the document owner (`resource.data.ownerId == request.auth.uid`) or a verified admin (`isAdmin()`).
2. **Verified Email Mandate**: All mutations (`create`, `update`, `delete`) require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity**: `attendanceRecords` and `assessments` MUST reference an existing `studentId` in `/students/{studentId}` owned by the same `ownerId` (checked via `exists()` and `get()`).
4. **Temporal Integrity**: `createdAt` MUST equal `request.time` on creation and remain immutable on update. `updatedAt` MUST equal `request.time` on creation and update.
5. **Path Variable Hardening**: Every document ID path parameter MUST pass `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
6. **Strict Schema & No Ghost Fields**: Every `create` enforces `hasAll(required)` and `hasOnly(allowed)`. Every `update` enforces `affectedKeys().hasOnly(...)` action allowlists and `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated List Scrape**: Unauthenticated `list` on `/students` -> Denied (`isSignedIn()` false).
2. **Cross-Tenant PII Read**: Authenticated User B performs `get` on `/students/{studentIdOwnedByA}` -> Denied (`ownerId != request.auth.uid`).
3. **Query Scraping Bypass**: Authenticated User B runs `list` on `/students` without `where('ownerId', '==', uidB)` -> Denied (`resource.data.ownerId == request.auth.uid` evaluated per document).
4. **Identity Spoofing on Create**: User A creates a `Student` with `ownerId: uidB` -> Denied (`incoming().ownerId == request.auth.uid` fails).
5. **Shadow / Ghost Field Injection**: User A creates a `Staff` doc with extra field `isAdmin: true` -> Denied (`keys().hasOnly(...)` rejects shadow fields).
6. **Privilege Escalation via Email Spoof**: User with `email: 'venybedi112@gmail.com'` and `email_verified: false` attempts admin read/write -> Denied (`email_verified == true` required).
7. **Orphaned Attendance Record**: User A creates an `AttendanceRecord` with non-existent `studentId: 'fake_id'` -> Denied (`exists(/databases/.../students/fake_id)` fails).
8. **Cross-Tenant Reference**: User A creates an `Assessment` referencing User B's `studentId` -> Denied (`get(.../students/studentId).data.ownerId == request.auth.uid` fails).
9. **ID Poisoning / Resource Exhaustion**: User A creates a document with a 500-char ID or invalid characters `../admin` -> Denied (`isValidId` fails).
10. **Client Timestamp Forgery**: User A creates a `BosTransaction` with backdated `createdAt` != `request.time` -> Denied (`incoming().createdAt == request.time` fails).
11. **Immutable Field Mutation**: User A updates a `Student` trying to change `ownerId` or `createdAt` -> Denied (`incoming().ownerId == existing().ownerId` and `affectedKeys()` block it).
12. **Type / Boundary Poisoning on Update**: User A updates `BosTransaction.nominal` to `-50000` or string `"malicious"` -> Denied (`isValidBosTransaction(incoming())` rejects non-number or `<= 0`).
