# Security Specification & Red-Team TDD Matrix

## Data Invariants
1. Every document in `/users/{userId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Every transaction in `/users/{userId}/transactions/{transactionId}` and budget in `/users/{userId}/budgets/{budgetId}` cannot exist without an existing parent `/users/{userId}` document (`exists(...)` Master Gate) and must carry `userId == userId == request.auth.uid`.
3. `uid`, `userId`, and `createdAt` are immutable after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. All string fields enforce bounded `.size()` limits, all document path variables enforce `isValidId()`, and all writes enforce exact `keys().hasAll(...) && keys().hasOnly(...)` plus `affectedKeys().hasOnly(...)` on update.
5. No user can list `/users` or read/list/write another user's `/users/{otherId}/transactions` or `/users/{otherId}/budgets`.

## Dirty Dozen Attack Payloads (All Must Result in PERMISSION_DENIED)
1. **Cross-User Transaction Read**: User B attempts `get` / `list` on `/users/{userA}/transactions`.
2. **Identity Spoofing on Create**: User A creates `/users/{userA}/transactions/tx1` with `{ userId: userB }`.
3. **Orphaned Subcollection Write**: User A creates `/users/{userA}/transactions/tx1` before `/users/{userA}` profile document exists.
4. **Shadow / Ghost Field Injection**: User A creates `/users/{userA}` with an extra `{ isAdmin: true }` or `{ role: "admin" }` field.
5. **Unverified Email Write**: Authenticated user with `token.email_verified == false` attempts to write `/users/{uid}` or a transaction.
6. **ID Poisoning Attack**: User A attempts to create `/users/{userA}/transactions/` with a 500-character or special-character document ID (`tx$bad`).
7. **Negative / Zero Amount Fraud**: User A creates a transaction with `amount: -500` or `amount: 0` to corrupt ledger totals.
8. **Type Confusion / Value Poisoning on Update**: User A updates a transaction `amount` to `"100"` (string) or `title` to a 500-char string.
9. **Immutable Ownership Hijack on Update**: User A updates `/users/{userA}/transactions/tx1` trying to change `userId` or `createdAt`.
10. **Client-Forged Timestamp**: User A creates or updates a transaction with a backdated `createdAt` or `updatedAt` not equal to `request.time`.
11. **Oversized Notes Resource Exhaustion**: User A submits `notes` of 10,000 characters (`> 300` maxLength).
12. **Blanket Collection Listing**: User A attempts `list` on `/users` or queries `/users/{userA}/transactions` without `where('userId', '==', userA)` matching `resource.data.userId == request.auth.uid`.
