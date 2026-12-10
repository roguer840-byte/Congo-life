# CONGO LIFE — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Account Isolation**: Only the authenticated, verified owner (`request.auth.uid == userId`) or the verified bootstrap owner/admin (`request.auth.token.email == 'chijiokemagnusokorie@gmail.com' && request.auth.token.email_verified == true`) can read `/users/{userId}`, `/users/{userId}/saves/{saveId}`, or `/users/{userId}/backups/{backupId}`.
2. **PII Isolation**: Emails and account metadata stay strictly inside `/users/{userId}` with `allow list: if false` and owner-only `allow get`. Non-PII public display fields live in `/publicProfiles/{userId}` with `allow list: if isSignedIn() && resource.data.uid == request.auth.uid`.
3. **Accidental Deletion Protection**: Client SDK deletes are denied (`allow delete: if false`) on `/users/{userId}`, `/users/{userId}/saves/{saveId}`, `/users/{userId}/backups/{backupId}`, and `/publicProfiles/{userId}`.
4. **Immutable Audit Backups**: `/users/{userId}/backups/{backupId}` supports `create` only by the verified owner (`request.time` timestamp) and forbids `update` and `delete`.
5. **No Ghost Fields or Spoofed Ownership**: Every create and update enforces exact allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), `uid == userId == request.auth.uid`, `createdAt == request.time` on create (immutable on update), `updatedAt == request.time` on update, and `.size()` bounds on every string and array.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated read** on `/users/uid_alice/saves/current`.
2. **Cross-user read** by `uid_bob` on `/users/uid_alice/saves/current`.
3. **Cross-user backup read** by `uid_bob` on `/users/uid_alice/backups/bkp_1`.
4. **Unverified email write** (`email_verified: false`) creating `/users/uid_alice`.
5. **Shadow / ghost field injection** (`isAdmin: true` or `role: 'admin'`) when creating `/users/uid_alice`.
6. **UID spoofing** (`uid: 'uid_alice'`) by `uid_bob` creating `/users/uid_bob/saves/current`.
7. **PII collection list scraping** (`list /users`) by an authenticated non-admin user.
8. **Accidental save deletion** (`delete /users/uid_alice/saves/current`) by `uid_alice`.
9. **Backup tampering / deletion** (`update` or `delete` on `/users/uid_alice/backups/bkp_1`) by `uid_alice`.
10. **Oversized path ID poisoning** (`saveId` > 128 chars or containing invalid characters) on `/users/uid_alice/saves/{saveId}`.
11. **Forged server timestamp** (`createdAt` or `updatedAt` != `request.time`) on `/users/uid_alice/saves/current`.
12. **Admin email spoof without verification** (`email: 'chijiokemagnusokorie@gmail.com', email_verified: false`) reading `/users/uid_alice`.
