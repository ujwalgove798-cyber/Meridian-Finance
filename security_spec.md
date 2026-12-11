# Security Specification & Red-Team TDD Matrix

## Data Invariants
1. Every document in `/users/{userId}` belongs to the user with `request.auth.uid == userId`; only verified admins (`isAdmin()`) may list `/users` or change `status`, `statusUpdatedAt`, `statusUpdatedBy`, or `statusReason`.
2. Self-registered accounts MUST initialize with `role == 'user'` and `status == 'pending'`. Only verified bootstrapped admins (`ujwalgove798@gmail.com`, `vishwasvreddy04@gmail.com` with `email_verified == true`) or accounts listed in `/admins/{uid}` may hold `role == 'admin'` and `status == 'approved'`.
3. Every transaction in `/users/{userId}/transactions/{transactionId}` and budget in `/users/{userId}/budgets/{budgetId}` requires `request.auth.uid == userId`, an existing parent `/users/{userId}` document, and approved account status (`status == 'approved'`). Neither other users nor administrators may read or mutate another user's private financial ledger.
4. `loginActivity` records are append-only (`update, delete: false`), never contain password fields, and may only be read/listed by verified administrators or the owning `userId == request.auth.uid`.
5. `adminActivityLogs` records are append-only (`update, delete: false`), readable and writable strictly by verified administrators with `adminId == request.auth.uid` and server timestamps (`request.time`).
6. `/siteConfig/branding` is readable for displaying the user-provided college logo on the About page and writable strictly by verified administrators.

## Dirty Dozen Attack Payloads (All Must Result in PERMISSION_DENIED)
1. **Self-Assigned Admin Escalation**: Standard user creates `/users/{userA}` with `{ role: 'admin', status: 'approved' }`.
2. **Self-Approval Status Bypass**: Pending user updates `/users/{userA}` trying to set `status: 'approved'`.
3. **Unapproved Ledger Access**: Pending, Rejected, or Suspended user attempts to create or list `/users/{userA}/transactions`.
4. **Cross-User Transaction Read**: User B (even if approved) attempts `get` or `list` on `/users/{userA}/transactions`.
5. **Email Spoofing Admin Bypass**: Unverified user (`email_verified == false`) attempts to claim bootstrapped admin email privileges.
6. **Unauthorized Admin Marker Creation**: Standard user attempts to write `/admins/{userA}`.
7. **Unauthorized User Directory Scraping**: Non-admin user attempts `list` on `/users` or `/adminActivityLogs`.
8. **Shadow / Ghost Field Injection**: User creates `/users/{userA}` with an unexpected `passwordHash` or `isSuperAdmin: true` field.
9. **Login History Tampering**: User attempts to `update` or `delete` a record in `/loginActivity` or spoof another `userId`.
10. **Admin Audit Trail Forgery**: Admin A attempts to create `/adminActivityLogs/log1` with `adminId: adminB` or backdated `createdAt`.
11. **ID Poisoning & Oversized Payload**: User attempts to write a 500-char document ID or a 10,000-char `statusReason` / `notes`.
12. **Blanket Login Activity Read**: Non-admin user queries `/loginActivity` without matching `resource.data.userId == request.auth.uid`.
