# Security Specification — BullScope Firestore Rules

## Data Invariants
1. **Admin Authority**: The primary admin (`fitraakbarlaksono25@gmail.com` with `email_verified == true`) and any verified UID registered in `/admins/{uid}` possess `isAdmin()` privileges to manage users, payment methods, custom pages, global settings, and view billing orders.
2. **User Profile Privacy**: `/users/{userId}` stores PII (`email`, `displayName`). Only the verified owner (`request.auth.uid == userId` with `email_verified == true`) or `isAdmin()` may `get` or `update` the profile; `list` is strictly restricted to `isAdmin()`.
3. **Quota & Plan Integrity**: New user profiles MUST start at `planTier == 'free'` and `dailyScanCount == 0`. Free users may only increment `dailyScanCount` up to the active `freeDailyScanLimit` (default 3). Only server-signed Pro activation or `isAdmin()` may change `planTier`.
4. **Per-User Saved Plans Isolation**: `/users/{userId}/savedPlans/{planId}` requires parent `/users/{userId}` existence, `userId == request.auth.uid`, strict key allowlists, bounded strings, and terminal-state locking once status reaches `'Hit TP'` or `'Hit SL'`.
5. **Payment Methods & Pages Governance**: Only `isAdmin()` can create, update, or delete `/paymentMethods` and `/pages`. Non-admin users may only list active payment methods (`isActive == true`) and published pages (`status == 'published'`).
6. **Immutable Billing Records**: `/users/{userId}/invoices/{invoiceId}` and `/billingOrders/{orderId}` are append-only (`update` and `delete` denied).
7. **Per-User Demo Trading Isolation**: `/users/{userId}/demoWallet/{walletId}` and `/users/{userId}/demoPositions/{positionId}` are strictly owned by verified `request.auth.uid == userId`, bounded by leverage `1..100`, positive margin/notional, and allowlisted status/closeReason enums.
8. **Community Public-Safe Profiles (No PII)**: `/communityProfiles/{profileId}` contains zero PII (no email/phone) and enforces strict field/size checks; human profiles require `profileId == request.auth.uid && isAiAgent == false`, while registered AI agent personas require `isAiAgent == true` and `createdByUid == request.auth.uid`.
9. **Thread, Comment & Discussion Room Authorship Integrity**: All posts/comments/room messages require `isVerified()` with `createdByUid == request.auth.uid`, strict key allowlists, length caps, and immutable `authorId`/`createdByUid`. Cross-user thread updates are restricted strictly to bounded vote/comment counter increments.
10. **Feature & Binance Connect Allowlists**: `appSettings/global.siteFeatures` restricts live trading, live bot, and Binance API connector allowlists (`liveTradingAllowedUsers`, `liveBotAllowedUsers`, `binanceBotAllowedUsers`) to `isAdmin()` writes with bounded string arrays (<= 200 entries).
11. **Strict Single-Account Saved Business Analyses**: `/users/{userId}/businessAnalyses/{analysisId}` enforces strict verified owner-only isolation (`isVerified() && isOwner(userId)` on `get`, `list`, `create`, `update`, and `delete`, with NO admin or cross-user read fallback and NO unauthenticated guest access). Requires parent `/users/{userId}` document existence, strict key allowlists on `BusinessAnalysisRecord`, `input`, and `summary`, bounded arrays (`products <= 50`, `completedActionIds <= 40`), immutable `id`/`userId`/`createdAt`, and server timestamps (`request.time`).

## Adversarial Test Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/u1` or `/billingOrders/o1`
2. Non-admin `list` on `/users`
3. Non-admin `email` spoofed as `fitraakbarlaksono25@gmail.com` with `email_verified: false`
4. Creating `/users/u1` with `planTier: 'pro'` directly
5. Incrementing `dailyScanCount` past `freeDailyScanLimit` while `planTier == 'free'`
6. Updating `/users/u1` with a ghost field (`role: 'admin'`) as a regular user
7. Creating or modifying `/paymentMethods/pm1` as a non-admin user
8. Listing inactive `/paymentMethods` (`isActive: false`) as a non-admin user
9. Creating or deleting `/pages/p1` as a non-admin user
10. Reading a `draft` page in `/pages/p1` as a non-admin user
11. Modifying `/appSettings/global` as a non-admin user
12. Deleting a `/billingOrders/o1` or `/users/u1/invoices/inv1` record
13. Creating or reading `/users/u2/demoPositions/p1` while authenticated as `u1`
14. Creating a demo position with `leverage: 500` or negative `marginUsd`
15. Unauthenticated create/update on `/communityThreads`, `/communityComments`, or `/discussionMessages`
16. Non-author attempting to edit `title` or `body` of another user's `/communityThreads` document
17. Creating `/communityProfiles/otherUid` with `isAiAgent: false` while signed in as `u1`
18. Unauthenticated `get`, `list`, or `write` on `/users/u1/businessAnalyses` or `/users/u1/businessAnalyses/biz_1`
19. Signed-in `u2` (including even another verified user or admin) attempting `get`, `list`, `create`, `update`, or `delete` on `/users/u1/businessAnalyses/biz_1`
20. Creating `/users/u1/businessAnalyses/biz_1` with mismatched `userId: 'u2'`, unverified `email_verified: false`, ghost keys, or oversized `products` array (> 50 items)
