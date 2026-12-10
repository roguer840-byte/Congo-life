// Phase 0 Security Test Specification for CONGO LIFE Firestore Rules
// Verifies that all "Dirty Dozen" adversarial payloads are rejected by firestore.rules.

export interface AdversarialRuleCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: AdversarialRuleCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read of private save',
    operation: 'get',
    path: '/users/uid_alice/saves/current',
    auth: null,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-user read of another player save',
    operation: 'get',
    path: '/users/uid_alice/saves/current',
    auth: { uid: 'uid_bob', email: 'bob@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user read of another player backup',
    operation: 'get',
    path: '/users/uid_alice/backups/bkp_1',
    auth: { uid: 'uid_bob', email: 'bob@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified user creating account metadata',
    operation: 'create',
    path: '/users/uid_alice',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: false },
    payload: { uid: 'uid_alice', playerId: 'plr_1', username: 'Alice', email: 'alice@example.com' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow ghost field injection (role/isAdmin)',
    operation: 'create',
    path: '/users/uid_alice',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: {
      uid: 'uid_alice',
      playerId: 'plr_1',
      username: 'Alice',
      email: 'alice@example.com',
      saveSchemaVersion: 4,
      gameVersion: '3.1.0',
      isAdmin: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'UID spoofing inside save payload',
    operation: 'create',
    path: '/users/uid_bob/saves/current',
    auth: { uid: 'uid_bob', email: 'bob@example.com', email_verified: true },
    payload: { uid: 'uid_alice', playerId: 'plr_bob' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Blanket list query scraping /users PII',
    operation: 'list',
    path: '/users',
    auth: { uid: 'uid_bob', email: 'bob@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Accidental deletion of cloud save',
    operation: 'delete',
    path: '/users/uid_alice/saves/current',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Tampering with immutable backup snapshot',
    operation: 'update',
    path: '/users/uid_alice/backups/bkp_1',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: { balanceCDF: 999999999 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Invalid document ID poisoning',
    operation: 'create',
    path: '/users/uid_alice/saves/bad$id!@#',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: { uid: 'uid_alice', playerId: 'plr_1' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client-forged timestamp bypass',
    operation: 'update',
    path: '/users/uid_alice/saves/current',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: { updatedAt: '1999-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unverified admin email spoofing attack',
    operation: 'get',
    path: '/users/uid_alice',
    auth: { uid: 'uid_attacker', email: 'chijiokemagnusokorie@gmail.com', email_verified: false },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
