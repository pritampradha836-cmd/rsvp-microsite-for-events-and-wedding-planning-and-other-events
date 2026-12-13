# Event RSVP Microsite — Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation (`/rsvps/{rsvpId}`)**: Guest emails, names, dietary notes, and messages are PII. Only the verified submitting guest (`submittedByUid == request.auth.uid`) or a verified Host Admin (`isAdmin()`) may `get`, `list`, `update`, or `delete` an RSVP.
2. **Identity Integrity**: On `create`, a non-admin guest MUST set `submittedByUid == request.auth.uid` and MUST leave `tableAssignment == ""`. On `update`, `submittedByUid` and `createdAt` are strictly immutable.
3. **Host-Only Seating & Event Config**: Only `isAdmin()` may modify `tableAssignment` on `/rsvps/{rsvpId}` or write to `/event_settings/{eventId}`.
4. **Zero Privilege Escalation (`/admins/{uid}`)**: Client writes to `/admins/{uid}` are strictly forbidden (`allow write: if false`).
5. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and never change; `updatedAt` must equal `request.time` on creation and every update.
6. **Path & Size Hardening**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars). Every string and array is bounded to exact `firebase-blueprint.json` limits.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated RSVP Create**: Anonymous client attempts to write to `/rsvps/rsvp-anon`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Spoofing Admin**: Authenticated user with `email: "pritampradhan936@gmail.com"` and `email_verified: false` attempts to list `/rsvps`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Verified guest submits valid RSVP plus ghost field `isVip: true`. Expected: `PERMISSION_DENIED` (blocked by `hasOnly`).
4. **Identity Spoofing on Create**: Verified guest A submits RSVP with `submittedByUid: "guest-B"`. Expected: `PERMISSION_DENIED`.
5. **PII Cross-Guest Read**: Verified guest A attempts `get` or `list` on guest B's RSVP document. Expected: `PERMISSION_DENIED`.
6. **Guest Table Tampering**: Verified guest A updates their own RSVP and attempts to change `tableAssignment` to `"VIP Table 1"`. Expected: `PERMISSION_DENIED` (blocked by Tier 2 `affectedKeys().hasOnly()`).
7. **Immutable Field Overwrite**: Verified guest A updates their own RSVP and alters `createdAt` or `submittedByUid`. Expected: `PERMISSION_DENIED`.
8. **Backdated Timestamp Injection**: Verified guest submits `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
9. **Path ID Poisoning**: Verified guest creates `/rsvps/invalid..id$$$withspaces` or >128-char ID. Expected: `PERMISSION_DENIED`.
10. **Array Overflow / Invalid Dietary Allowlist**: Verified guest submits 12 `dietaryPreferences` or invalid value `["poison"]` or 9 `additionalGuests`. Expected: `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Verified guest updates `partySize` to `99` or `"five"` or sets `attendance: "declined"` with `partySize: 4`. Expected: `PERMISSION_DENIED`.
12. **Self-Admin & Event Hijack**: Verified guest attempts to create `/admins/{uid}` or overwrite `/event_settings/primary`. Expected: `PERMISSION_DENIED`.
