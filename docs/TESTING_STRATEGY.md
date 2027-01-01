# Verification strategy

Use [scenario mapping](REQUIREMENTS_MATRIX.md) and local §11. Establish these gates incrementally with implementation. No checks for a missing framework count as passing.

1. Frozen install, dependency scan, formatting, lint and strict type checking across workspaces.
2. Vitest units for every role × ownership × jar state decision branch, date validation, DST, ISO 53, leap days, retries and deterministic aggregation. Inject server clock. Test minus one, exact and plus one millisecond.
3. Fastify inject against real migrations, isolated SQLite and temporary media per suite. Verify FK, FTS including Hungarian accents, concurrency, rollback and safe errors. Inject busy DB, full disk, API restart, worker crash, timeouts and 429/5xx. Check durable state after retry.
4. Build app and check generated OpenAPI and browser bundles for private imports. Run Playwright in Chromium, Firefox and WebKit. Save and reopen on mobile. Exercise forbidden IDs, direct bytes, offline restart, account switching and stale browser history as applicable.
5. Build and scan both images. Exercise Compose health, migration and restoration in disposable volumes. Keep logs and traces synthetic. Block release on failing gates or known critical security issues.

## Release evidence

For every new read channel seed a unique fictional sealed value. Assert absence in bodies, metadata, headers, caches, downloads and logs before reveal and after membership removal. Verify authorized results afterward using a permitted account. Check denied writes leave storage unchanged.

Run Android Chrome and iOS Safari installation smoke tests and push acceptance and refusal in F2. Check keyboard, screen reader, contrast, zoom, reduced motion and responsive states alongside automated accessibility checks. Start layout and policy testing in F1.

Record host, network shaping, data shape, cold/warm runs, sample size and percentile results against NFR targets. For recovery record snapshot age, elapsed restoration time, integrity checks and matched sample hashes. Never claim an SLA from a design target.
