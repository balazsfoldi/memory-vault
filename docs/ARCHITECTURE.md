# Initial architecture

Design baseline only. See local SPEC.md §§5–10 for the model, endpoint inventory and deployment parameters. Specified defaults remain tunable. Review versions, compatibility and support in MV-001.

## Runtime and dependency direction

Caddy serves the Vite shell and proxies /api/v1 over one HTTPS origin. Only the proxy publishes ports. apps/web organizes React Router routes around feature folders and reusable accessible components. TanStack Query manages server state. Clear sensitive state on identity and access changes. Prefer Tailwind and selected shadcn/ui components. Add Motion only when needed. Hungarian first, translation keys ready for English.

apps/api routes validate contracts, services apply policy and transaction boundaries, repositories execute parameterized queries. Auth owns identities and sessions. Collections owns membership and jar transitions. Memories owns entries and collection-scoped metadata. Media owns staging and byte retrieval. Search, export and later discovery features consume authorized projections. Mutations check the resource and current capability inside the transaction. No cross-app imports.

apps/worker runs scheduled jobs against the same schema. packages/contracts exports browser-safe schemas and DTOs only. packages/db owns connections, schema and migrations. packages/config validates server settings at startup. Keep reusable policy logic in one implementation. Before a second process needs it, extract only the shared rules with parity tests and document the boundary. Never let a worker assume the requester's original access still holds.

## Save and reveal

1. Authenticate, check CSRF and validate input. Resolve one collection and current write policy.
2. Within a short transaction check actor-scoped idempotency, payload hash, server time and staging ownership. Reject mismatches. Link media, record immutable author and creation instant, update FTS and persist the receipt atomically.
3. Return only authorized fields. A sealed save yields a receipt without content. Replays must not bypass revocation or disclose new data.
4. Calculate reveal eligibility on each request. Preserve a local event day separately from UTC instants. Use an injectable clock, collection zone and real calendar weeks. Store reveal progress per user. See [policy](SECURITY.md) and [unresolved transitions](OPEN_QUESTIONS.md).

## Storage and failure recovery

Use a single API replica, local WAL storage, foreign keys on every connection and bounded busy timeout. Use the §6 indexes and composite constraints to prevent cross-collection links. Apply ordered migrations once before startup. See [migration rules](CONVENTIONS.md).

Keep original bytes under random keys outside the web root. Expose put, read, stat and delete operations only as needed. Stage validated uploads before attachment. Generate stripped thumbnails with Sharp and optional video posters later. Checksum originals. Reconcile stale staging after 24 hours. Queue idempotent file deletion with the transactional trash purge. Alert at 80% disk use and reject writes safely when full.

## PWA and scheduling

F1 uses a manifest and versioned static asset allowlist through Workbox. Exclude personalized HTML, invitation URLs, APIs and media. F2 uses Dexie for per-account draft UUIDs, blobs and known collection references. Persist LOCAL_DRAFT → QUEUED → UPLOADING → SYNCED, retaining FAILED for retry and BLOCKED for intervention. Resume interrupted uploads on start, reconnect or manual request. Background Sync is optional. Reuse keys, honor Retry-After and back off with jitter. Reauthenticate on 401. On 403/409 preserve and offer export or explicit permitted destination. Warn before logout and on quota risk.

Worker claims due jobs with expiring leases, bounded attempts and safe error codes. Use unique occurrence keys in local calendar time. Clamp short months, shift nonexistent times forward and run repeated times once. In-app reminders remain available without push. F2 adds opt-in VAPID delivery, generic payloads and 404/410 subscription cleanup. Delivery is best effort. Reveal requires no job.

## Operations

Validate APP_ORIGIN, DATABASE_PATH, MEDIA_PATH, DEFAULT_TIMEZONE, LOG_LEVEL, BACKUP_PATH and applicable size limits. Mount SESSION_SECRET and private VAPID material as restricted files. Expose only approved public configuration. Fail closed on missing required values. Track request duration, status, worker backlog, disk headroom and last successful backup without sensitive labels. Liveness checks process health and readiness verifies dependencies without exposing paths.

Compose uses proxy, api and worker with least-privilege db, media and caddy_data volumes, non-root users, read-only roots where possible, health checks, restart policies and resource limits. Build both target architectures. Provision volumes, migrate once, bootstrap once, start, verify readiness and HTTPS installation. Back up before upgrades and smoke test afterward. Restore a compatible snapshot for incompatible schema rollbacks.

Daily, quiesce writers for a consistent SQLite online backup and matching media snapshot. Checksum a manifest, encrypt off-host copies and protect configuration and secrets separately. Alert on failure. Proposed retention is 7 daily, 4 weekly and 12 monthly. Quarterly restore into isolation, verify hashes, secrets, migration state, integrity_check, sample files and login before cutover. Document executable procedures in runbooks when tested.

User ZIPs follow FR-14 with versioned UTF-8 JSON, ISO dates, relative media paths and hashes. Recheck visibility at generation and download, invalidating stale exports. Warn about sealed omissions. Import uses validated staging, dry-run, explicit collision handling and rollback. Never import credentials or memberships.

## Decisions

- [ADR-0001 — Process boundaries](decisions/ADR-0001.md)
- [ADR-0002 — Workspace](decisions/ADR-0002.md)
- [ADR-0003 — Application stack](decisions/ADR-0003.md)
- [ADR-0004 — Persistence](decisions/ADR-0004.md)
- [ADR-0005 — Contracts](decisions/ADR-0005.md)
- [ADR-0006 — Sessions](decisions/ADR-0006.md)
- [ADR-0007 — Access policy](decisions/ADR-0007.md)
- [ADR-0008 — Media](decisions/ADR-0008.md)
- [ADR-0009 — Jobs](decisions/ADR-0009.md)
- [ADR-0010 — Offline capture](decisions/ADR-0010.md)
- [ADR-0011 — Deployment](decisions/ADR-0011.md)
- [ADR-0012 — Preservation](decisions/ADR-0012.md)

## Preview implementation notes

The first installable slice runs the proxy and API. Job infrastructure waits for the first scheduled workload. The API uses Fastify static for standalone local serving, rate-limit for login and Swagger for contract inspection. Node 24 supplies Argon2id and SQLite directly. Drizzle builds access predicates over explicit SQL migrations. Initial schema is applied once under a write transaction on startup. Revisit migration orchestration before adding a worker. Session records use hashed random opaque tokens and a token-derived CSRF value without a separate signing key. Sharp generates install icons at build time. Workbox precaches the public shell. React state suffices for the single-screen preview. Node test runs integration checks and Playwright handles Chromium. The workspace pins the transitive static-serving glob dependency to a patched release pending upstream adoption.
