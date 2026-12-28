# EcoScan Security Specification

## Data Invariants
1. Private user profile (`/users/{userId}`) containing `email` is readable only by the owner or verified admin.
2. Public leaderboard (`/leaderboard/{userId}`) contains zero PII (only display name, org unit, points, verified count).
3. A scan record (`/scans/{scanId}`), point transaction (`/pointTransactions/{txId}`), or report (`/pointReports/{reportId}`) must have `userId` / `reporterUid == request.auth.uid` on create and remain immutable.
4. Catalog collections (`materials`, `collectionPoints`, `partners`, `vouchers`) are publicly readable and writable only by verified admins.
5. Voucher redemption tickets (`voucherRedemptions`) transition strictly from `issued` -> `used` (terminal state locked).
6. Users cannot escalate their own `role` field in `/users/{userId}` on create or update (must stay `user` unless admin).
7. Every document ID passes `isValidId()` regex validation on single-doc operations, every string enforces `.size()` limits, and all server timestamps validate against `request.time`.

## Red Team Adversarial Checks
- Identity spoofing on `scans` / `pointTransactions` / `pointReports` -> denied (`userId == request.auth.uid`).
- Shadow field injection (`isVerified: true`) -> denied via `hasAll` + `hasOnly`.
- Email spoofing with `email_verified: false` -> denied via `isVerified()`.
- Cross-user PII read on `/users/{otherUid}` -> denied.
- Unscoped `allow list` on `/scans` or `/pointTransactions` -> denied (`resource.data.userId == request.auth.uid || isAdmin()`).
- Value poisoning (1MB string in ID/name/reason) -> denied via `.size()` checks.
- Terminal state reversal (`voucherRedemptions.status` from `used` to `issued`) -> denied.
