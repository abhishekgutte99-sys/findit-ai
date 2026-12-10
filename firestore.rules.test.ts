/**
 * Phase 0 Security Rules Test Specification for FindIt AI.
 * Verifies the 12 adversarial "Dirty Dozen" payloads against firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: "get" | "list" | "create" | "update" | "delete";
  path: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: "PERMISSION_DENIED";
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: "Unauthenticated item read",
    operation: "get",
    path: "/users/userA/items/item_1",
    auth: null,
    expected: "PERMISSION_DENIED",
  },
  {
    id: 2,
    name: "Cross-user profile PII read",
    operation: "get",
    path: "/users/userA",
    auth: { uid: "userB", emailVerified: true },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Unverified email profile create",
    operation: "create",
    path: "/users/userA",
    auth: { uid: "userA", emailVerified: false },
    payload: { ownerId: "userA", displayName: "Test", email: "a@b.com" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "Identity spoofing ownerId mismatch",
    operation: "create",
    path: "/users/userA/items/item_1",
    auth: { uid: "userA", emailVerified: true },
    payload: { ownerId: "userB", title: "Spoofed" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Shadow field injection (isAdmin)",
    operation: "create",
    path: "/users/userA",
    auth: { uid: "userA", emailVerified: true },
    payload: { ownerId: "userA", isAdmin: true },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "Path ID poisoning with invalid chars",
    operation: "create",
    path: "/users/userA/items/bad!id$with*chars",
    auth: { uid: "userA", emailVerified: true },
    payload: { ownerId: "userA", title: "Poisoned" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "Denial-of-wallet oversized visualSummary",
    operation: "create",
    path: "/users/userA/items/item_big",
    auth: { uid: "userA", emailVerified: true },
    payload: { ownerId: "userA", visualSummary: "x".repeat(10000) },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Unbounded tags array (>12)",
    operation: "create",
    path: "/users/userA/items/item_tags",
    auth: { uid: "userA", emailVerified: true },
    payload: { ownerId: "userA", tags: Array.from({ length: 20 }, (_, i) => `t${i}`) },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 9,
    name: "Wrong type in tags array",
    operation: "create",
    path: "/users/userA/items/item_badtag",
    auth: { uid: "userA", emailVerified: true },
    payload: { ownerId: "userA", tags: [12345] },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 10,
    name: "Mutating immutable ownerId on update",
    operation: "update",
    path: "/users/userA/items/item_1",
    auth: { uid: "userA", emailVerified: true },
    payload: { ownerId: "userB" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Client-forged createdAt timestamp",
    operation: "create",
    path: "/users/userA/activity/act_1",
    auth: { uid: "userA", emailVerified: true },
    payload: { ownerId: "userA", type: "search", title: "Test", detail: "Test", createdAt: "2020-01-01T00:00:00Z" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 12,
    name: "Mutating immutable audit log",
    operation: "update",
    path: "/users/userA/activity/act_1",
    auth: { uid: "userA", emailVerified: true },
    payload: { detail: "Altered audit trail" },
    expected: "PERMISSION_DENIED",
  },
];
