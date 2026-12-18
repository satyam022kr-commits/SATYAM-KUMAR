# Security Specification: Stepping Stone Academy

## 1. Data Invariants

1. **Strict Admin Whitelist**: Exactly three authorized Admin accounts are allowed. Admin access is strictly governed by records in `/admins/{adminUid}` or verified primary admin identity. No public user can create or modify admin documents without existing super-admin rights.
2. **Immutable Payment Ledger**: Fee payment documents in `/payments` can never be edited or deleted once recorded (`allow update: if false; allow delete: if false;`). Every transaction is permanent to maintain financial integrity.
3. **Student Record Permanence**: Academic history, promotion trails, and admission records are preserved across sessions.
4. **Parent Privacy Isolation**: Parents can only read records (student profile, attendance, fee payments, and report cards) for their explicitly linked children. Blanket reads across all students are rejected.
5. **Teacher Scoped Access**: Teachers can only view class attendance, input subject marks, and view circulars. They cannot modify fee structures or manage staff records.
6. **Audit Trail**: Every significant administrative mutation (admission, fee collection, student promotion) is appended to `/audit_logs` without deletion capability.

## 2. The "Dirty Dozen" Threat Payloads

1. **Payload 1 (Privilege Escalation via Self-Admin)**: An unauthenticated or standard parent user attempts to write to `/admins/{theirUid}` setting `"role": "admin"`.
   - *Expected*: `PERMISSION_DENIED`.
2. **Payload 2 (Payment Tampering / Overwrite)**: A user or compromised client attempts `update` on an existing `/payments/{paymentId}` to alter `amount: 0`.
   - *Expected*: `PERMISSION_DENIED` (Payments are write-once, immutable).
3. **Payload 3 (Payment Deletion)**: A user attempts `delete` on `/payments/{paymentId}` to erase transaction evidence.
   - *Expected*: `PERMISSION_DENIED`.
4. **Payload 4 (Parent Cross-Student Peeking)**: Parent of Student A attempts `get` or `list` on `/students/{studentBId}`.
   - *Expected*: `PERMISSION_DENIED`.
5. **Payload 5 (Unauthenticated Admission Injection)**: Anonymous user posts a new student directly into `/students`.
   - *Expected*: `PERMISSION_DENIED`.
6. **Payload 6 (Teacher Modifying School Fees)**: A teacher account attempts to update `/system_config/fees`.
   - *Expected*: `PERMISSION_DENIED`.
7. **Payload 7 (Audit Log Destruction)**: A user attempts to delete documents in `/audit_logs`.
   - *Expected*: `PERMISSION_DENIED`.
8. **Payload 8 (Resource Poisoning via 1MB ID)**: An attacker sends a document ID of 5000 characters to `/students/{oversizedId}`.
   - *Expected*: `PERMISSION_DENIED` (`isValidId` check fails).
9. **Payload 9 (Ghost Field Injection)**: A user attempts to write a student record with an injected backdoor field `isAdmin: true` or `bypassFees: true`.
   - *Expected*: `PERMISSION_DENIED` (`hasOnly` strict key validation).
10. **Payload 10 (Direct Modification of Examination Max Marks by Parent)**: A parent tries to update `/examinations/{examId}`.
    - *Expected*: `PERMISSION_DENIED`.
11. **Payload 11 (Fabricated Result Submission by Student)**: Non-teacher/non-admin attempts to create `/results/{resultId}` with 100% marks.
    - *Expected*: `PERMISSION_DENIED`.
12. **Payload 12 (Blanket Query Scraping)**: A client issues a global `collection('students')` query without admin authorization.
    - *Expected*: `PERMISSION_DENIED`.
