# Security Specification — ميزان التجارة (Mizan Commerce)

## 1. Data Invariants
1. **PII Isolation**: User emails and phone numbers live exclusively inside `users/{userId}`, readable and writable only by `request.auth.uid == userId`.
2. **Non-PII Public Directory**: `publicEntities/{entityId}` exposes only non-PII business identity (`platformCode`, `businessName`, `entityType`, `repMode`, `city`, `isListed`). Only opted-in records (`isListed == true`) are discoverable via `list`/`get`.
3. **Strict Owner Isolation**: Every private ledger record in `counterparties`, `transactions`, `obligations`, `products`, and `ledgerPayments` carries `ownerId == request.auth.uid`. Both `read`, `list`, `create`, `update`, and `delete` reject cross-user access.
4. **Immutable Audit & Ownership**: `ownerId` and `createdAt` cannot be modified after creation. `ledgerPayments` entries are immutable (no `update`).
5. **Cross-Entity Bridge Safety**: `sharedTransactions` require `senderUid == request.auth.uid` on create, `senderUid != receiverUid`, and strictly allow read/list only to `senderUid` or `receiverUid`. Updates follow strict action-based `affectedKeys().hasOnly(...)` branches and terminal state locking once `status` is `settled` or `cancelled`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`.
7. **Numeric Integrity**: Financial totals and quantities must be bounded non-negative numbers (`>= 0 && <= 1000000000`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B reads `/users/userA`.
2. **Identity Spoofing on Transaction Create**: User B creates `/transactions/tx1` with `ownerId: "userA"`.
3. **Shadow Field Injection on Counterparty**: User A creates `/counterparties/cp1` with extra field `isAdmin: true`.
4. **Oversized ID Poisoning**: User A writes `/transactions/${'a'.repeat(160)}`.
5. **Client Timestamp Forgery**: User A creates `/obligations/ob1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
6. **Negative Financial Amount**: User A creates `/transactions/tx2` with `totalAmount: -500`.
7. **Blanket Unlisted Entity Scraping**: User B queries `/publicEntities` without `where('isListed', '==', true)`.
8. **Self-Dealing Shared Transaction**: User A creates `/sharedTransactions/st1` with `senderUid == receiverUid`.
9. **Unauthorized SharedTx Read**: User C reads `/sharedTransactions/st1` belonging to User A & User B.
10. **Terminal State Re-opening**: User A updates `/sharedTransactions/st1` from `status: "settled"` back to `status: "pending"`.
11. **Mutating Immutable Payment**: User A updates `/ledgerPayments/pay1` to alter `amount`.
12. **Unverified Email Write**: User with `email_verified: false` attempts to create `/products/p1`.
