# Security Specification - GastosApp

## Data Invariants
1. **User Ownership Isolation**: No user can read, list, update, or delete any category, account, transaction, recurrent_movement, or mesada_log document that does not belong to them (`resource.data.user_id == request.auth.uid`).
2. **Immutable Identity**: When creating or updating any document, the payload's `user_id` field must match the authenticated user's UID (`request.resource.data.user_id == request.auth.uid`).
3. **Temporal Integrity**: Every document creation must enforce `created_at == request.time` and updates must enforce `updated_at == request.time`.
4. **Id Validation**: Document path IDs must be valid string IDs (`isValidId(id)`).

## The Dirty Dozen (Vulnerability Test Scenarios)
1. **Identity Theft: Category Hijack**: Read another user's category. Must return `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: Create a category with `user_id` set to "user_victim_123" while logged in as "user_hacker_1". Must return `PERMISSION_DENIED`.
3. **Write Pollution: Ghost Fields**: Attempt to write an unmapped field (e.g., `verifiedHacker: true`) inside a Transaction document. Must return `PERMISSION_DENIED`.
4. **Unauthorized Global Reads**: Attempt to perform a flat, unconstrained query on `/categories` without filtering by the authenticated user's owner ID. Must return `PERMISSION_DENIED`.
5. **PII Isolation Failure**: Attempt to read private user profiles or metadata by another user. Must return `PERMISSION_DENIED`.
6. **Immutable Field Tampering**: Attempt to modify the `created_at` timestamp or `user_id` field of an existing category on an update. Must return `PERMISSION_DENIED`.
7. **Malformed ID Injection**: Attempt to create a document with an ID containing shell characters or extreme length. Must return `PERMISSION_DENIED`.
8. **Negative / Ridiculous Amount**: Attempt to save a Transaction with `monto: -5000` or `monto: 'one-million'`. Must return `PERMISSION_DENIED`.
9. **Relational Sync Bypass**: Try to link an account with non-matching owner ID to a transaction. Must return `PERMISSION_DENIED`.
10. **Terminal State Manipulation**: Force a status field change on non-existant/archived items without validating bounds. Must return `PERMISSION_DENIED`.
11. **Type Spoofing**: Write a list field `gastos` containing integers instead of strings. Must return `PERMISSION_DENIED`.
12. **Denial of Wallet Range Attack**: Query list files without proper bounds or limits. Must return `PERMISSION_DENIED`.
