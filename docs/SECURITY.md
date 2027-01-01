# Privacy and security design

Treat the browser, supplied IDs, uploads, archives and external providers as untrusted. Protect originals, metadata, keys, sessions, derived indexes and backups. An infrastructure administrator can inspect plaintext. Sealing is an application rule. Previously downloaded files cannot be recalled.

## Identity and visibility

Bootstrap one owner atomically. Use salted Argon2id with reviewed cost, per-account and IP login throttles, rotated Secure HttpOnly SameSite cookies, server expiry and revocation. Require CSRF tokens and Origin checks on mutations. Hash one-time tokens, bind invitations to role and collection, expire after 48 hours and consume transactionally. Suppress token-bearing URLs from logs, referrers and analytics. No third-party invitation scripts.

Anonymous users may log in or accept invitations. Only owner accesses private archive and manages members. Editors create in eligible collections and modify only their own eligible entries. Viewers read only. Owner cannot edit another author's text. Check membership on each request. Hide invisible resources with 404, use 403 for denied actions on visible resources and 423 only for locked content of a known jar. Use 401 when authentication is required.

Apply seal and deletion predicates before joins, counts, pagination, snippets, catalog suggestions, favorites, maps, summaries or exports. Permit only count and covered periods for sealed history. Enforce server-time checks on save and byte delivery including thumbnails and Range. Never echo sealed content. Check uploader and destination together. Test direct identifiers and stale job downloads.

## Threats and controls

- Escape plain text, prohibit raw HTML, use CSP with frame-ancestors none, nosniff, HTTPS and HSTS. Set private responses to no-store.
- Parameterize SQL. Reject untrusted file paths and archive escapes, bound decompression and verify hashes before committing. Inspect bytes, enforce limits and keep originals private. Strip GPS from derivatives. Never silently publish EXIF.
- Avoid server fetches of user links. Require explicit HTTPS link activation and GPS consent. Explain tile and push metadata exposure. Keep push payloads generic.
- Keep secrets out of Git, logs and bundles. Use dummy examples only. Ignore rules are incomplete safeguards. Inspect staged content and redact review evidence. If exposed, restrict access, revoke affected secrets and report scope without repeating data.
- Log request ID, status, latency and technical code only. Exclude content, precise locations, query strings, tokens, cookies, passwords and subscription endpoints. Audit auth, invitations, membership, deletion and exports with minimal IDs and outcomes.
- Protect off-host backups and separate keys. Recommend host disk encryption. Explain owner access, retention, deletion delays and revoked access limits to guests. Review privacy obligations before public service expansion.
