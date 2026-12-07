# Security Specification: Cadence Honours Voting Platform

## 1. Data Invariants
1. **Contestant-Only Registration**: Only authenticated, email-verified users (`request.auth != null && request.auth.token.email_verified == true`) can create, edit, or delete contestant profiles (`/nominees/{nomineeId}`) and their uploaded portraits (`/nomineePortraits/{nomineeId}`).
2. **Ownership Integrity**: Contestants must set `ownerId == request.auth.uid` and `votes == 0` on registration, and may only modify or withdraw their own entries.
3. **Login-Free Public Voting (+1 Only)**: Visitors can cast a `+1` vote on any active contestant without logging in, strictly limited to incrementing `votes` by `+1` and updating `updatedAt` to `request.time`.
4. **Compact Vote Writes (Portrait Separation)**: Uploaded `3:4` compressed portraits live in `/nomineePortraits/{nomineeId}` (strictly validated image MIME prefix and `<= 90,000` bytes) so frequent `+1` vote updates on `/nominees/{nomineeId}` never re-bill image payloads.
5. **Temporal & Schema Integrity**: Strict key allowlists, string length bounds, regex ID validation, and `request.time` timestamp enforcement apply on all writes.
