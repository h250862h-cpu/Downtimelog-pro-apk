# Security Specification for LG PLAST Plant Operations System

## 1. Data Invariants
1. **Default-Deny & Explicit Collection Coverage**: Unlisted collections/documents are strictly denied (`allow read, write: if false`). All 23 active operational, dispatch, SOP, planning, attendance, QC, special-order, scrap-sale, utility, and directory collections enforce `isActiveStaff()` (or `isAdmin()` for directory writes, historical dispatch uploads, and machinery config).
2. **PII Isolation & Non-Admin Directory Scoping**: `plant_users` and `plant_user_invites` restrict non-admin reads strictly to the caller's own UID/email document. Invite claiming by unverified email/password sign-in requires explicit `authMethod == 'password'` on the admin-issued invite (or an internal `@plant.co.zw`/`@plant.com` ID) and never permits external unverified domain claiming.
3. **Immutable Operational Audit Trails**: All 23 collections enforce `allow delete: if false` and `isNotSoftDeleted(incoming())` (`deleted != true` and `del != 1`) so production, QC, special-order, downtime, scrap sale, and dispatch logs cannot be deleted or soft-deleted from any device.
4. **Live Multi-Device Session & Cache Hygiene**: Signing out flushes pending outbox records while Auth is active and clears cached directory PII (`dt_plant_users`), session state (`plant_active_session`), and reporter identity (`dtuser`) to prevent cross-account leakage on shared shop-floor devices.
5. **Bounded Payloads & Document IDs**: Document IDs must match `^[a-zA-Z0-9_.-]+$` (`size 1..160`), payloads must stay under `100` root keys, and validated numeric totals (`totalScrapQntyKg`, `totalNetKg`, `totalCost`) must be non-negative.

## 2. The "Dirty Dozen" Payloads (Must be Denied)
1. **Unauthenticated Write**: Creating or reading any collection document when `request.auth == null`.
2. **External Unverified Invite Claim**: Registering an unverified password account matching an external email invite marked `google_only` or missing `authMethod == 'password'`.
3. **Cross-User PII Enumeration**: Non-admin issuing a `get` or `list` query against another staff member's `plant_users/{otherUid}` document.
4. **Client-Side Privilege Escalation**: Non-admin attempting `create` or `update` on `plant_users/{uid}` with `role: "Plant Administrator"` without a matching admin invite.
5. **Suspended Account Read/Write**: Active Firebase Auth user whose `plant_users/{uid}` has `status == 'suspended'` or `revoked == true` reading or writing any operational collection.
6. **Hard Deletion**: Issuing `deleteDoc` against any collection (`downtime_entries`, `special_order_production`, `scrap_sales_invoices`, `plant_users`, etc.).
7. **Soft-Delete Tampering**: Writing `deleted: true` or `del: 1` into `scrap_sales_invoices`, `sop_production_logs`, `qc_inspections`, `monthly_production_plans`, or `special_order_production`.
8. **Invalid Document ID Injection**: Writing to `/downtime_entries/../../etc/passwd` or IDs exceeding 160 characters or invalid characters.
9. **Undeclared Shadow Collection Write**: Writing to unlisted collections such as `/admin_overrides/root`.
10. **Negative Financial / Weight Totals**: Writing `totalCost: -50` or `totalNetKg: -10` to `scrap_sales_invoices`.
11. **Type Confusion on Scrap Receipt / Status**: Sending `receiptNo: 12345` (non-string) or `status: "BYPASSED"` to `scrap_sales_invoices`.
12. **Payload Key Flooding**: Submitting an oversized document exceeding `100` root keys or `authMethod: "untrusted"` on `plant_users`.

## 3. Rule Validation
Verified via `npx eslint firestore.rules` using `@firebase/eslint-plugin-security-rules`.

