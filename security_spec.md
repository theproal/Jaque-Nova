# Security Specification — Gran Maestro Ajedrez (Firestore)

## 1. Data Invariants & Relational Ownership

1. **Private User Profile (`/users/{userId}`)**:
   - Only the authenticated Google user whose `request.auth.uid == userId` and `email_verified == true` may create or update their profile.
   - `uid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
   - `read` (`get`/`list`) is strictly restricted to the owner (`request.auth.uid == userId` / `resource.data.uid == request.auth.uid`) to prevent cross-user profile enumeration.
   - All numeric ELO/match counters are bounded to prevent overflow or negative corruption, and string lengths are bounded (`displayName` 1..40, `photoURL` <= 512).

2. **Saved Games Subcollection (`/users/{userId}/savedGames/{gameId}`)**:
   - **Master Gate**: Every `get`, `create`, and `delete` must confirm the parent `/users/{userId}` document exists (`exists(...)`) and belongs to `request.auth.uid`.
   - `list` strictly enforces `resource.data.userId == request.auth.uid` with zero `get()`/`exists()` calls to avoid O(n) read amplification.
   - `moves` is strictly capped (`<= 500`) and type-checked (`is list` with map elements when non-empty).
   - Saved games are immutable records once written (`allow update: if false;`), and may only be deleted by their verified owner.

3. **Public Club Leaderboard (`/leaderboard/{userId}`)**:
   - Contains **zero PII** (no email, phone, photoURL, or address).
   - Writes (`create`, `update`) are strictly restricted to the verified owner (`request.auth.uid == userId`) with strict schema key allowlists and `request.time` timestamps.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)

1. **Unauthenticated Profile Creation**: Unauthenticated client attempts `setDoc('/users/attacker', { uid: 'attacker', ... })`.
2. **Unverified Email Spoofing**: Authenticated token with `email_verified: false` attempts to create `/users/{uid}`.
3. **Cross-User Identity Spoofing (Profile)**: User A writes `/users/userB` or sets `data.uid = 'userB'`.
4. **Shadow/Ghost Field Injection**: Verified owner creates `/users/{uid}` with extra field `{ isAdmin: true }`.
5. **ID Poisoning (Oversized / Invalid Path ID)**: Client creates `/users/{uid}/savedGames/invalid!@#...1500chars`.
6. **Client Timestamp Forgery**: Verified owner writes `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`.
7. **Immutable `createdAt` / `uid` Mutation**: Verified owner updates `/users/{uid}` changing `createdAt` or `uid`.
8. **Cross-User Saved Game Read/List**: User A attempts to `get` or `list` `/users/userB/savedGames`.
9. **Orphaned Subcollection Write**: Verified user attempts to create `/users/{uid}/savedGames/g1` before `/users/{uid}` exists.
10. **Unbounded Array Exhaustion ("Denial of Wallet")**: Verified owner submits `moves` array with `501` elements or non-map items `[ "bad" ]`.
11. **Value Poisoning on Leaderboard**: Verified owner updates `/leaderboard/{uid}` with `elo: 999999` or `displayName` exceeding 40 chars.
12. **Unauthorized Saved Game Deletion**: User A attempts `deleteDoc('/users/userB/savedGames/g1')`.
