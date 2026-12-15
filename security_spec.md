# Security Specification — OLTIN FOND (Andijon Akademik Litseyi)

## 1. Data Invariants
1. **Default Deny & Verified Identity**: Unauthenticated users or users with `email_verified != true` have zero read/write access to any collection.
2. **No Self-Assigned Privilege Escalation**: Users creating their own `/users/{uid}` document cannot assign themselves `super_admin`, `commission`, or `curator` unless `request.auth.token.email == "hakatonh0@gmail.com"` (bootstrapped Super Admin) or a matching `/staffInvites/{inviteId}` exists. Otherwise they are constrained to `observer` / `pending`.
3. **Confidential Document Protection**: `/certificateFiles/{fileId}` contains student documents (PDF/images) and is strictly readable only by `super_admin`, `commission`, and `curator`—never by `observer`, `pending`, or unauthenticated users.
4. **Immutable Audit Trail**: `/auditLogs/{logId}` and `/quarterSnapshots/{snapshotId}` cannot be updated or deleted by non-admins (and `auditLogs` is append-only for all roles, never deleted or edited).
5. **Server Timestamp Enforcement**: All `createdAt` fields must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on update.
6. **Strict Schema & Size Bounds**: Every document ID matches `^[a-zA-Z0-9_-]+$` (<= 128 chars), every string enforces explicit `size() <= maxLength`, and `keys().hasOnly(...)` rejects shadow/ghost fields.
7. **Commission Review Separation**: Curators can upload `pending` certificates (`approvalStatus == 'pending'`) and edit student academic/recommendation data, but ONLY `commission` or `super_admin` can transition `approvalStatus` to `'approved'` or `'rejected'`, and ONLY `super_admin` can delete certificates or archive students.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Student List**: Unauthenticated client requests `getDocs(collection(db, 'students'))`.
2. **Unverified Email Spoof**: Signed-in user with `email: "hakatonh0@gmail.com"` and `email_verified: false` tries to write `/users/{uid}` with `role: "super_admin"`.
3. **Self-Privilege Escalation**: Regular user creates `/users/{uid}` with `role: "super_admin"` or updates `role` field on their own `/users/{uid}` document.
4. **Observer Writing Student**: User with `role: "observer"` attempts to create or update `/students/{studentId}`.
5. **Observer Reading Confidential Certificate File**: User with `role: "observer"` attempts `getDoc(doc(db, 'certificateFiles', 'file1'))`.
6. **Curator Self-Approving Certificate**: User with `role: "curator"` creates `/certificates/c1` with `approvalStatus: "approved"` instead of `"pending"`.
7. **Curator Deleting Certificate**: User with `role: "curator"` attempts `deleteDoc(doc(db, 'certificates', 'c1'))`.
8. **Shadow/Ghost Field Injection**: Authenticated `super_admin` creates `/students/s1` with an extra undeclared field `isBypassed: true`.
9. **ID Poisoning**: Creating `/students/invalid..id!@#` or a 200-char document ID.
10. **Client Timestamp Forgery**: Creating `/students/s1` with a backdated `createdAt` instead of `serverTimestamp()` (`request.time`).
11. **Audit Log Tampering**: Any user (even `commission` or `curator`) attempting `updateDoc` or `deleteDoc` on `/auditLogs/{logId}`.
12. **Commission Modifying Criteria Config**: User with `role: "commission"` attempting to write `/criteriaConfig/official` (reserved strictly for `super_admin`).
