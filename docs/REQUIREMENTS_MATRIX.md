# Requirements matrix

References use local SPEC.md v1.0. Epic mappings include their child tasks in the [plan](DEVELOPMENT_PLAN.md). Scenarios are direct links to the primary verification task. Repeat negative tests whenever a new channel appears.

| Requirement | Epics | Verification |
|---|---|---|
| FR-01 Identity | MV-004, MV-014, MV-015 | Bootstrap race, expiry, rotation, session revocation |
| FR-02 Collections | MV-005, MV-008, MV-015 | One private archive, read-only archive, copy and trash boundaries |
| FR-03 Memories | MV-006, MV-007, MV-008 | Field limits, date rules, media-only entry, immutable metadata |
| FR-04 Jars | MV-009, MV-027 | Server-time transitions and resumable reveal |
| FR-05 Media | MV-008, MV-011, MV-016 | Integrity, limits, retries, protected delivery |
| FR-06 Metadata | MV-006, MV-025 | Catalog isolation, consent and coordinate bounds |
| FR-07 Reminders | MV-011, MV-019 | Calendar scheduling, delivery fallback |
| FR-08 Offline | MV-017, MV-018, MV-021 | Account isolation and durable replay |
| FR-09 Discovery | MV-011, MV-022 | Stable cursor and authorized FTS |
| FR-10 Core | MV-023 | Per-user isolation |
| FR-11 Anniversaries | MV-024 | Local dates and leap day |
| FR-12 Map | MV-025 | Privacy, clustering and provider failure |
| FR-13 Wrapped | MV-026 | Deterministic authorized metrics |
| FR-14 Portability | MV-012, MV-020, MV-021 | Independent reader, rollback and recovery |

## Non-functional gates

| Target | Primary tasks | Evidence |
|---|---|---|
| NFR-01 | MV-007.01|360 px mobile layout without horizontal scroll |
| NFR-02 | MV-028.01|10,000 entries and five active users, list p95 under 500 ms excluding media |
| NFR-03 | MV-028.01|Mobile shell p75 under 2.5 seconds on documented network profile |
| NFR-04 | MV-013.02|AMD64 and ARM64 images under representative load on 2 vCPU and 2 GB |
| NFR-05 | MV-012.04|RPO at most 24 hours and RTO at most four hours |
| NFR-06 | MV-028.02|WCAG 2.2 AA automated and manual audit |
| NFR-07 | MV-012.01|Versioned export readable without application |
| NFR-08 | MV-017.01|Quota and eviction warnings, no silent save failure |
| NFR-09 | MV-013.02|Frozen lockfile, vulnerability report and reproducible image comparison |

## RC verification

The API integration test covers owner bootstrap, session rotation, negative writes, idempotency, FTS, visibility transitions, photo access, export omissions and recovery. The backup test covers wrong keys and collisions. The upgrade test covers migrations from the preview, ISO week 53 and re-opening. The reminder test exercises Budapest DST and February. The mobile browser test covers capture with a photo, cover selection and concealment, editing, trash, restore, search, download, sealing and offline shell. These tests cover portions of the following scenarios. See [release gates](RELEASE.md) for missing evidence.

## Acceptance scenarios

| ID | Primary task | Expected result |
|---|---|---|
| T01 | MV-011.01|Owner entry visible in timeline |
| T02 | MV-015.01|Foreign collection returns 404 without metadata |
| T03 | MV-015.01|Viewer POST returns 403 with no writes |
| T04 | MV-009.02|Sealed save exposes receipt and count only |
| T05 | MV-013.01|Detail, media, search and export suppress sealed data |
| T06 | MV-009.04|Reveal denied 1 ms before and allowed at and after boundary |
| T07 | MV-014.02|Concurrent invitation acceptance has one winner |
| T08 | MV-018.01|Reconnect after restart preserves media exactly once |
| T09 | MV-006.03|Lost response retry creates no duplicate |
| T10 | MV-018.02|Revocation blocks sync and retains draft |
| T11 | MV-018.02|Expired window never redirects draft |
| T12 | MV-008.01|Reject false MIME, excess size and traversal |
| T13 | MV-006.05|Competing edits yield one 409 |
| T14 | MV-008.03|429, 503 and interruption leave no orphan or duplicate |
| T15 | MV-011.04|DST, ISO week 53 and leap dates handled once and correctly |
| T16 | MV-020.01|Bad hash and ZIP traversal leave no partial import |
| T17 | MV-012.04|Restore into empty instance matches DB and media |
| T18 | MV-006.06|Trash hidden from search and restorable, repeat at MV-011.02 |
| T19 | MV-017.02|Logout warns and isolates pending work |
| T20 | MV-019.01|Push refusal preserves in-app delivery |
| T21 | MV-026.01|Shared summary includes readable entries only |
| T22 | MV-008.01|Full disk yields clear error and consistent DB |

T17 (1.0.1) — tests/backup.test.ts checks the verification marker, collision failure, invalid key and session clearing. External disk recovery remains open.

1.1.0 — MV-014/015, T03. Migration 009 rebuilds accounts inside a write transaction and checks retained credentials, integrity and references. Owners can issue 48-hour single-use viewer or editor links in the sharing panel. Open links signed out. Guests only see shared jars. API tests cover expiry, replay, viewer write denial and removal. Two browser contexts verified revocation across acceptance. Roll back with the pre-upgrade snapshot and matching application.

1.2.0 — MV-016–021. Chromium tested WebM byte ranges, offline capture and reconnection. API tested ZIP preview, invalid input and import with media. Imports create one new private jar and accept up to 64 MiB compressed and expanded. Draft text lasts for the tab session. Sync pending jobs from the same signed-in browser. Physical push delivery, mobile memory pressure with large files and device eviction remain unverified. Migration 010 stores push configuration. Restore with compatible software only.

1.3.0 — MV-022–025. Migration 011 adds personal favorites. The server filters by readable membership before selecting favorites, anniversaries, map points, random entries, people, places or tags. Locked jars omit activity weeks. Tests cover favorites, tags, random selection and sealing. Map tiles require per-view consent. Coordinates remain readable locally without loading external tiles.

1.4.0 — MV-026/027. Wrapped uses event dates and current readable memberships. Counts, weeks, months, names, locations, photo totals and favorite highlights share one response across static and paged views. Ongoing years are labeled. API tests confirmed deterministic counts and sealing, Chromium exercised both presentations. Reduced-motion preferences disable reveal motion.

2.0.0 — MV-027/028. Added seasonal illustrations, explicit theme settings, an illustrated jar with up to 28 paper slips and exact numeric total, photo cards and compact mobile controls. Chromium, Firefox and WebKit mobile flows passed locally. A synthetic Pi run with 10,000 entries and five concurrent accounts measured 9.3 ms p95 over 125 injected list requests, excluding network and rendering. Run scripts/benchmark.ts in isolation to repeat. Device accessibility and network latency remain open.

2.1.0 — MV-017/018, T08. Tested offline capture after reload and reconnect without duplicates. The last writable destination is remembered by ID. Offline capture requires the last account email. The outbox allows local export and manual recovery. Optional encrypted mirroring requires a mounted destination.

2.2.0 — MV-014/015, T03 and T07. Migration 012 copies existing reminders into per-user rules. Membership removal clears guest reminders and outstanding resets. Only the jar owner can issue a single-use guest reset link valid for one hour. Reset invalidates guest sessions. Tested simultaneous acceptance, role changes, reset replay and independent rules.

## 2.3.0

MV-022/025. Tested accent-independent result highlighting, private suggestions and media counts. The existing React map supports drag, keyboard navigation and clustering for loaded results. Select Map under advanced filters to combine dates and jars. Optional operator-supplied same-origin tiles use /tiles/{z}/{x}/{y}.png. External rendering requires consent. No Leaflet dependency added.

## 2.4.0

MV-016/019/024. Migration 013 adds optional anniversary and skip-filled settings with bounded retries for push. Tested leap day, prior entries and sealed exclusion. Browser uploads report percentages and retry transient failures. Browser-decodable videos use their first frame, falling back to the play icon. Actual mobile push delivery requires device consent and remains unverified.

## 2.5.0

MV-028, T08/T14/T16/T19. Serialized uploads and imports, bounded Sharp resource use and fixed offline file recovery. Six Node tests passed. Chromium, Firefox and WebKit passed offline and keyboard scenarios. Chromium cold shell p75 1128 ms across five simulated mobile runs (4 Mbps, 80 ms). Production pnpm audit clean. ARM64 candidate Trivy scans before final browser fixes reported 61 API and 22 proxy HIGH findings pending review. Debian excludes the flagged critical MiniZip code. Physical device and full fault coverage remain open.
