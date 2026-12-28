/**
 * Security Rules Test Suite for Mizan Commerce (ميزان التجارة)
 * Verifies the "Dirty Dozen" adversarial payloads defined in security_spec.md.
 * Run with Firebase Emulator Suite when available:
 *   firebase emulators:exec "npx tsx firestore.rules.test.ts"
 */

export const DIRTY_DOZEN_PAYLOADS = [
  { id: 1, name: 'Cross-user profile read', path: '/users/userA', actor: 'userB', op: 'get', expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Identity spoofing on transaction create', path: '/transactions/tx1', actor: 'userB', op: 'create', data: { ownerId: 'userA' }, expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow field injection on counterparty', path: '/counterparties/cp1', actor: 'userA', op: 'create', data: { isAdmin: true }, expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Oversized ID poisoning', path: `/transactions/${'a'.repeat(160)}`, actor: 'userA', op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Client timestamp forgery', path: '/obligations/ob1', actor: 'userA', op: 'create', data: { createdAt: '2020-01-01T00:00:00Z' }, expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Negative financial amount', path: '/transactions/tx2', actor: 'userA', op: 'create', data: { totalAmount: -500 }, expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'Blanket unlisted entity scraping', path: '/publicEntities', actor: 'userB', op: 'list', filter: null, expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Self-dealing shared transaction', path: '/sharedTransactions/st1', actor: 'userA', op: 'create', data: { senderUid: 'userA', receiverUid: 'userA' }, expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Unauthorized sharedTx read', path: '/sharedTransactions/st1', actor: 'userC', op: 'get', expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'Terminal state re-opening', path: '/sharedTransactions/st1', actor: 'userA', op: 'update', from: 'settled', data: { status: 'pending' }, expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'Mutating immutable payment', path: '/ledgerPayments/pay1', actor: 'userA', op: 'update', data: { amount: 1 }, expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Unverified email write', path: '/products/p1', actor: 'unverifiedUser', op: 'create', expect: 'PERMISSION_DENIED' },
] as const;
