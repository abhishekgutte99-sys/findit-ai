# FindIt AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Private Memory):** Every collection lives under `/users/{userId}` and carries an immutable `ownerId` matching both `{userId}` and `request.auth.uid` with `request.auth.token.email_verified == true`.
2. **Master Gate Relational Sync:** Subcollection documents (`items`, `connectors`, `activity`) verify the parent `/users/{userId}` document exists and belongs to `request.auth.uid`.
3. **Strict Schema & Size Guards:** Every string enforces `.size()` limits matching `firebase-blueprint.json`; every array enforces `.size() <= MAX` plus first-element type verification; unknown shadow fields are blocked via `hasOnly()`.
4. **Server Timestamp Integrity:** `createdAt` and `updatedAt` MUST equal `request.time`; `createdAt` and `ownerId` are immutable after creation.
5. **No Blanket List Reads:** All `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid` alongside `userId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read:** `GET /users/userA/items/item1` with `auth == null`.
2. **Cross-user PII read:** `GET /users/userA` signed in as `userB`.
3. **Unverified email write:** `CREATE /users/userA` with `email_verified: false`.
4. **Identity spoofing on create:** `CREATE /users/userA/items/item1` with `ownerId: "userB"`.
5. **Shadow field injection:** `CREATE /users/userA` including ghost field `isAdmin: true`.
6. **ID poisoning:** `CREATE /users/userA/items/<150-char-invalid-id!@#>` violating `isValidId()`.
7. **Denial-of-wallet string overflow:** `CREATE /users/userA/items/item1` with 200KB `visualSummary`.
8. **Unbounded array injection:** `CREATE /users/userA/items/item1` with 25 tags (max 12).
9. **Wrong array element type:** `CREATE /users/userA/items/item1` with `tags: [12345]`.
10. **Immortal field mutation:** `UPDATE /users/userA/items/item1` attempting to alter `ownerId` or `createdAt`.
11. **Client-spoofed timestamp:** `CREATE /users/userA/activity/act1` with hardcoded past `createdAt` instead of `request.time`.
12. **Activity log tampering:** `UPDATE /users/userA/activity/act1` (audit logs are append-only / delete-only, never editable).
