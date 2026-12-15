// Security verification assertions for the Dirty Dozen payloads defined in security_spec.md.
// Note: Designed for Firebase Rules Unit Testing when emulator is active.

export const DIRTY_DOZEN_SECURITY_CASES = [
  { id: 1, name: 'Unauthenticated student list', collection: 'students', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email admin spoof', collection: 'users', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Self-privilege escalation to super_admin', collection: 'users', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Observer writing student record', collection: 'students', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Observer reading confidential certificateFiles', collection: 'certificateFiles', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Curator self-approving certificate', collection: 'certificates', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Curator deleting certificate', collection: 'certificates', op: 'delete', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Shadow field injection on student', collection: 'students', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Document ID poisoning', collection: 'students', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Client timestamp forgery', collection: 'students', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Audit log update or deletion', collection: 'auditLogs', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Commission modifying criteriaConfig', collection: 'criteriaConfig', op: 'update', expected: 'PERMISSION_DENIED' },
] as const;
