# Implementation progress

2027-01-01 · First installable preview authorized. See the latest evidence below.

| Task | Status | Evidence |
|---|---|---|
| INIT-001 Structure | DONE | Workspace roots and dependency-free configuration |
| INIT-002 Documentation | DONE | README navigation and contribution workflow |
| INIT-003 Architecture | DONE | Design and ADR-0001 through ADR-0012 |
| INIT-004 Traceability | DONE | FR, NFR and scenario matrix |
| INIT-005 Backlog | DONE | Ordered [tasks](DEVELOPMENT_PLAN.md) |
| INIT-006 Agents | DONE | Root instructions and six scopes |
| INIT-007 Skills | DONE | Thirteen repository SKILL.md files |
| INIT-008 Standards | DONE | Conventions, security and testing strategy |
| INIT-009 Validation | DONE | Hash, exclusions, links, IDs, dependency order and file checks passed |

All 75 MV child tasks default to PLANNED until recorded below.

## Update protocol

Add a dated entry for each task transition with ID, status, acceptance evidence, commands and results, remaining risks and next action. Preserve prior evidence. Use PLANNED, READY (approved with dependencies verified), IN_PROGRESS, BLOCKED, IN_REVIEW, DONE or DEFERRED. Only use DONE after all applicable acceptance checks pass. Link unresolved decisions to [the register](OPEN_QUESTIONS.md).

## Initialization verification

2027-01-01 · Compared the original and renamed specification SHA-256, checked git check-ignore and git diff --check, parsed JSON, checked workspace globs, resolved Markdown links and counted six markers, seven instruction files and twelve ADRs. Verified 75 unique tasks with earlier prerequisites and 14 FR, 9 NFR and 22 scenario mappings. Checked the 13 skill names, simple frontmatter, paths and workflow structure directly with Python. The bundled quick_validate.py requires unavailable PyYAML. Skill invocation behavior remains untested. No packages installed.

## 2027-01-01 · Installable preview 0.1.0

| Tasks | Status | Verification and remaining work |
|---|---|---|
| MV-001.01 | DONE | Node 24.22.1 and pnpm 11.25.0, Docker frozen installation and workspace build |
| MV-001.02–03 | IN_REVIEW | Local lint, typecheck, build and production audit passed. GitHub CI and deliberate negative fixtures unverified |
| MV-002.01–02 | IN_PROGRESS | Compose API and proxy run on loopback. No worker until jobs exist. Trusted phone HTTPS still requires a host |
| MV-003.01, MV-004.01 | DONE | pnpm test verifies WAL, FK, FTS, reopen and concurrent owner creation. Isolated CLI tested interactively |
| MV-003.02, MV-004.02–03 | IN_REVIEW | Synthetic fixture, rotated sessions, CSRF denial and CLI recovery tested. In-session password change and independent session management remain |
| MV-005.01 | DONE | One archive after database reopen in API test |
| MV-005.02–03, MV-006.01–02, MV-006.04 | IN_REVIEW | Owner-only OPEN schema, unknown collection, blank and future entry checks and persistent read verified. Extend fault injection and large cursor tests |
| MV-006.03 | DONE | T09 confirms identical receipt and one stored record, changed payload returns 409 |
| MV-007.01–03, MV-010.01 | IN_REVIEW | Chromium 360 px login, jar creation, capture, reload, detail, logout, shell-only offline reload and cache checks passed. Chromium reported no installability errors. Physical installation, keyboard and theme audit pending |

Use [installation instructions](runbooks/INSTALL.md). Test on trusted HTTPS before phone signoff. No F1 release claim. Next prioritize recovery testing before real data.

## Raspberry Pi preview · 2027-01-01

MV-002.02 and MV-010.01 remain IN_REVIEW. [Pi deployment](runbooks/PI.md) provides an ARM64 Compose override, private-address HTTPS, interactive bootstrap and pre-update SQLite copy. Both linux/arm64 images built and started under Docker Desktop emulation. The HTTPS shell, manifest and liveness endpoint returned 200 with a verified test CA. A stopped test volume copy opened with user_version 1 and integrity_check ok. This was an empty test database. Physical Pi, SSH transfer, populated disaster recovery, phone trust and VPN routing remain unverified.

MV-012.03–04 IN_REVIEW · pnpm test and typecheck pass with isolated encrypted SQLite restore and wrong-key refusal. Pi schedule and off-host drill pending.
MV-006.05–06 IN_REVIEW · Migration 002 adds versions and recoverable trash. Concurrent edit, FTS exclusion and restore passed with lint, build and Chromium. Permanent purge pending retention decision. Back up before upgrade and restore compatible snapshot for downgrade.
MV-011.01–02 IN_REVIEW · Cross-collection timeline, date filters and Hungarian prefix search pass API tests including T18. Lint, build and mobile capture passed. Seal regression pending.
MV-006.08–10 IN_PROGRESS · Migration 003 rebuilds FTS for titles and adds validated per-entry metadata. Title search and HTTPS rejection passed. GPS, catalog suggestions and multiple tracks remain.
MV-009 IN_PROGRESS · Migration 004 introduces timed new jars, ISO weeks and persisted reveal progress. Boundary and projection checks passed including T04 and partial T05–06. Start dates and full release suite pending.
MV-008, MV-009, MV-012 IN_REVIEW · Migration 005 adds media and deletion cleanup. T05 locked media and ZIP exclusion, PNG round trip, 30-day purge and T17 photo restoration verified. One login 401 did not reproduce in five further runs. Sharp 0.35.6 validates images and builds thumbnails. Approved yazl streams ZIPs. pnpm audit --prod passed.
MV-011.04–05 IN_REVIEW · Migration 006 enables per-collection opt-in reminders and acknowledgements. T15 Budapest DST and month-end checks passed. In-app polling only while open.
MV-013 IN_REVIEW · Tested populated schema 001 through 006 twice including FTS, ISO week 53 and integrity checks. Corrected mixed trash clock exposed by slower runs. Extended 360px Chromium path passed edit, delete, restore, search and seal.
MV-004, MV-005 and MV-006 IN_REVIEW · Migration 007, password rotation, other-session revocation, per-jar text drafts, collection start, archive, removal and restore. API, preview upgrade, build and Chromium checks passed.
MV-013 IN_REVIEW · 1.0.0-rc.1 mobile capture with PNG, edit, restore, search, ZIP download and seal passed. Independent Python zipfile reader verified manifest hashes. See RELEASE.md for remaining gates.
MV-013.01 IN_REVIEW · Chromium, Firefox and WebKit mobile flows passed after waiting for the restore action to finish before dismissing trash. GitHub Actions passed for 2ec4c0c. No physical phone installation verified.
MV-005.06, MV-006.08–09, MV-008.04 IN_REVIEW · Migration 008 adds cover references and collection properties. Per-collection suggestions, GPS consent and copying were added. API tests verify hidden covers, denied sealed copies and an independent copy surviving source purge. Lint, typecheck, build and Chromium passed.
MV-008.01, MV-006.10 · Simulated zero free bytes returns 507 with no media rows. Low-space warning and additional HTTPS music entries included. Local checks and Chromium passed.

## 1.0.0 source package

Local lint, type checking, production build, four Node tests and mobile Chromium, Firefox and WebKit scenarios passed. Python verified the exported media and all manifest hashes. Production dependency audit returned no known vulnerabilities. Logout clears pending uploads, filters, drafts and trash from component state. Docker now caches installation separately from source builds. Physical acceptance and operational checks remain open in RELEASE.md.

## 1.0.1

MV-012 / T17 adds an isolated drill per CLI backup, a free-space guard and a 36-hour status warning. Local lint, build, Node tests and Chromium passed. Xiaomi access confirmed by owner. Owner selected same-drive storage with separate key and no automatic pruning. Independent recovery remains open.

## 1.1.0

MV-014/015, T03. Migration 009 rebuilds accounts inside a write transaction and checks retained credentials, integrity and references. Owners can issue 48-hour single-use viewer or editor links in the sharing panel. Open links signed out. Guests only see shared jars. API tests cover expiry, replay, viewer write denial and removal. Two browser contexts verified revocation across acceptance. Roll back with the pre-upgrade snapshot and matching application.

## 1.2.0

MV-016–021. Chromium tested WebM byte ranges, offline capture and reconnection. API tested ZIP preview, invalid input and import with media. Imports create one new private jar and accept up to 64 MiB compressed and expanded. Draft text lasts for the tab session. Sync pending jobs from the same signed-in browser. Physical push delivery, mobile memory pressure with large files and device eviction remain unverified. Migration 010 stores push configuration. Restore with compatible software only.

## 1.3.0

MV-022–025. Migration 011 adds personal favorites. The server filters by readable membership before selecting favorites, anniversaries, map points, random entries, people, places or tags. Locked jars omit activity weeks. Tests cover favorites, tags, random selection and sealing. Map tiles require per-view consent. Coordinates remain readable locally without loading external tiles.

## 1.4.0

MV-026/027. Wrapped uses event dates and current readable memberships. Counts, weeks, months, names, locations, photo totals and favorite highlights share one response across static and paged views. Ongoing years are labeled. API tests confirmed deterministic counts and sealing, Chromium exercised both presentations. Reduced-motion preferences disable reveal motion.

## 2.0.0

MV-027/028. Added seasonal illustrations, explicit theme settings, an illustrated jar with up to 28 paper slips and exact numeric total, photo cards and compact mobile controls. Chromium, Firefox and WebKit mobile flows passed locally. A synthetic Pi run with 10,000 entries and five concurrent accounts measured 9.3 ms p95 over 125 injected list requests, excluding network and rendering. Run scripts/benchmark.ts in isolation to repeat. Device accessibility and network latency remain open.

## 2.1.0

MV-017/018, T08. Tested offline capture after reload and reconnect without duplicates. The last writable destination is remembered by ID. Offline capture requires the last account email. The outbox allows local export and manual recovery. Optional encrypted mirroring requires a mounted destination.

## 2.2.0

MV-014/015, T03 and T07. Migration 012 copies existing reminders into per-user rules. Membership removal clears guest reminders and outstanding resets. Only the jar owner can issue a single-use guest reset link valid for one hour. Reset invalidates guest sessions. Tested simultaneous acceptance, role changes, reset replay and independent rules.

## 2.3.0

MV-022/025. Tested accent-independent result highlighting, private suggestions and media counts. The existing React map supports drag, keyboard navigation and clustering for loaded results. Select Map under advanced filters to combine dates and jars. Optional operator-supplied same-origin tiles use /tiles/{z}/{x}/{y}.png. External rendering requires consent. No Leaflet dependency added.

## 2.4.0

MV-016/019/024. Migration 013 adds optional anniversary and skip-filled settings with bounded retries for push. Tested leap day, prior entries and sealed exclusion. Browser uploads report percentages and retry transient failures. Browser-decodable videos use their first frame, falling back to the play icon. Actual mobile push delivery requires device consent and remains unverified.

## 2.5.0

MV-028, T08/T14/T16/T19. Serialized uploads and imports, bounded Sharp resource use and fixed offline file recovery. Six Node tests passed. Chromium, Firefox and WebKit passed offline and keyboard scenarios. Chromium cold shell p75 1128 ms across five simulated mobile runs (4 Mbps, 80 ms). Production pnpm audit clean. ARM64 candidate Trivy scans before final browser fixes reported 61 API and 22 proxy HIGH findings pending review. Debian excludes the flagged critical MiniZip code. Physical device and full fault coverage remain open.
