# Security Specification — 화영검무 (HwaYeong Duel)

## 1. Data Invariants
- `/playerProfiles/{uid}` is strictly owner-only (`request.auth.uid == uid`). Contains no PII (no email/phone/address). `ownerId` and `createdAt` are immutable.
- `/leaderboard/{uid}` contains strictly public, non-PII combat metadata (`nickname`, `rating`, `tier`, `wins`, `losses`, `streak`, `maxCombo`, `mainFighterId`, `updatedAt`). Anyone may read the ladder (`get` / `list`), while only the verified owner (`request.auth.uid == uid`) may create/update their own entry. Initial rating is constrained to `[800, 1200]`, and per-update rating delta is capped (`<= 60`) to deter arbitrary score spoofing.
- `/matches/{matchId}` is append-only (`allow update, delete: if false`). Only the verified owner can create a match with `ownerId == request.auth.uid` and `createdAt == request.time`, and `allow list` strictly enforces `resource.data.ownerId == request.auth.uid`.
- All write operations require `request.auth != null && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Attack Payloads
1. Unauthenticated write to `/playerProfiles/u1` → DENIED.
2. Unverified email user writing `/leaderboard/u1` → DENIED.
3. User `u1` creating `/playerProfiles/u2` (identity spoofing) → DENIED.
4. User `u1` injecting shadow field `isAdmin: true` into `/playerProfiles/u1` → DENIED.
5. User `u1` setting `rating: 99999` on `/leaderboard/u1` create → DENIED.
6. User `u1` jumping `rating` by `+500` in a single update on `/leaderboard/u1` → DENIED.
7. User `u1` setting invalid fighter ID `"dragon"` → DENIED.
8. User `u1` passing client timestamp instead of `request.time` for `createdAt` → DENIED.
9. User `u1` injecting 1KB string into `nickname` (max 20 chars) → DENIED.
10. User `u1` mutating immutable `ownerId` on `/playerProfiles/u1` update → DENIED.
11. User `u1` reading `/playerProfiles/u2` → DENIED.
12. User `u1` updating or deleting an existing `/matches/{matchId}` record → DENIED.
