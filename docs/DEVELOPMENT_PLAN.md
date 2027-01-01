# Development plan

Read top to bottom. MV numbers preserve §12 parent epics, with proposed extensions after MV-013. Each row is an independently reviewable change including its tests. Dependencies refer to exact earlier tasks. A phase gate also requires all preceding phases. Check [open decisions](OPEN_QUESTIONS.md) before starting. Never enable incomplete access paths. Tests below specify minimum observable outcomes. Apply [additional gates](TESTING_STRATEGY.md) and [traceability](REQUIREMENTS_MATRIX.md).

Initialization INIT-001 through INIT-009 and task evidence are tracked in [progress](PROGRESS.md). The first installable preview spans F1A, F1B and MV-010.01. Remaining release gates still apply.

## F1A — Technical prerequisites

| Task | Feature | Requires | Change | Acceptance test |
|---|---|---|---|---|
| MV-001.01 | Workspace | — | Pin supported Node and pnpm, add workspace manifests | Clean install reproduces lockfile |
| MV-001.02 | Quality gates | MV-001.01 | Wire strict TS, ESLint and Prettier | Invalid fixture fails each gate |
| MV-001.03 | CI | MV-001.02 | Configure CI for available checks and dependency scan | Clean checkout passes and broken types fail |
| MV-002.01 | HTTPS | MV-001.03 | Package proxy, API and worker with private volumes | Compose config exposes only proxy |
| MV-002.02 | Health | MV-002.01 | Add health endpoints and local HTTPS instructions | Readiness fails without DB, trusted phone reaches shell |
| MV-003.01 | Database | MV-001.03 | Configure local SQLite and migration runner | Fresh and repeated runs verify WAL, FK and FTS5 |
| MV-003.02 | Identity schema | MV-003.01 | Migrate users and sessions with synthetic seed | Duplicate owner rejected and upgrade preserves rows |
| MV-004.01 | Bootstrap | MV-003.02 | Implement one-shot owner CLI | Concurrent bootstrap yields one owner |
| MV-004.02 | Sessions | MV-004.01 | Add login, me, logout, rotation and origin defenses | Old cookie and forged mutations fail |
| MV-004.03 | Recovery | MV-004.02 | Add password change, session revocation and CLI recovery | Replaced credentials fail and recovery works |

## F1B — MVP open jar slice

| Task | Feature | Requires | Change | Acceptance test |
|---|---|---|---|---|
| MV-005.01 | Collections | MV-004.03 | Migrate collection schema and provision private archive | Repeated startup leaves one default archive |
| MV-005.02 | Policy | MV-005.01 | Implement owner policy and open collection creation | Unknown IDs give 404 and unsupported states fail closed |
| MV-005.03 | Collection views | MV-005.02 | List and read authorized collections | Pagination returns only visible rows |
| MV-006.01 | Memory schema | MV-005.03 | Add entry schema and creation contract | Empty entry and future day rejected, past day accepted |
| MV-006.02 | Write | MV-006.01 | Persist a text entry with immutable authorship | Transaction failure leaves no row |
| MV-006.03 | Replay | MV-006.02 | Add actor-scoped idempotency receipts | Same retry returns one result and mismatch gives 409 |
| MV-006.04 | Read | MV-006.03 | Add authorized list and detail queries | Reload returns same text and stable order |
| MV-007.01 | Mobile | MV-006.04 | Build localized login and responsive navigation | Keyboard login works at 360 px in both themes |
| MV-007.02 | Jar selection | MV-007.01 | Add home and collection selector with open jar creation | New jar is selectable after reload |
| MV-007.03 | Quick capture | MV-007.02 | Connect text editor, confirmation and detail | Phone saves, reopens and starts another entry |

## F1C — MVP jar and discovery

| Task | Feature | Requires | Change | Acceptance test |
|---|---|---|---|---|
| MV-005.04 | Lifecycle | MV-007.03 | Add versioned collection updates and archive | Archived collection rejects writes |
| MV-005.05 | Trash | MV-005.04 | Add confirmed deletion and restore | Restore works inside 30 days and hidden items stay excluded |
| MV-006.05 | Editing | MV-005.05 | Add versioned edit and detail actions | Concurrent edit returns 409 and author stays fixed |
| MV-006.06 | Trash | MV-006.05 | Implement memory trash and restore | Deleted row hidden and restore recovers it |
| MV-006.07 | Drafts | MV-006.06 | Implement agreed online draft lifecycle | Draft survives agreed boundary and stays out of published lists |
| MV-006.08 | Catalogs | MV-006.07 | Attach collection-scoped people and tags | Cross-collection link rejected |
| MV-006.09 | Location | MV-006.08 | Add named locations, precision and opt-in GPS | Invalid coordinates rejected and no unsolicited GPS |
| MV-006.10 | Music | MV-006.09 | Add ordered music metadata and explicit HTTPS links | Unsafe URL rejected and no automatic fetch |
| MV-008.01 | Photos | MV-006.10 | Stage uploads with limits, signature and checksums | Forged, oversized and disk-full writes leave no final file |
| MV-008.02 | Attachment | MV-008.01 | Bind staged originals and generate protected thumbnails | Wrong uploader fails and previews strip location |
| MV-008.03 | Capture | MV-008.02 | Add multi-photo progress, cancel and retry UI | Photo-only save works after interruption |
| MV-008.04 | Covers | MV-008.03 | Support collection cover selection and authorized retrieval | Inaccessible cover bytes never returned |
| MV-005.06 | Copy | MV-008.04 | Add explicit authorized copy per agreed semantics | Denied destination leaves no copy |
| MV-009.01 | Time policy | MV-005.06, MV-006.10, MV-007.03, MV-008.04 | Implement jar transitions and irreversible sealing | Early reveal change fails and collection cutoffs hold |
| MV-009.02 | Visibility | MV-009.01 | Enforce sealed writes and projections across existing routes | Receipt only, no content reads or individual edits |
| MV-009.03 | Calendar | MV-009.02 | Show count and actual weekly coverage | ISO week 53 works and multiple saves allowed |
| MV-009.04 | Reveal | MV-009.03 | Persist reveal progress and add individual and all views | Boundary clock permits resume with animation disabled |
| MV-010.01 | Install | MV-007.03 | Add manifest, icons and static shell service worker | Phone installs and private requests bypass cache |
| MV-011.01 | Timeline | MV-009.04 | Build authorized cursor timeline and latest home entries | Tied dates paginate without gaps across months |
| MV-011.02 | Search | MV-011.01 | Maintain transactional FTS5 and basic search UI | Hungarian queries work and hidden hits never count |
| MV-011.03 | Worker | MV-011.02 | Add leases, retries and transactional purge jobs | Crash and reclaim leave no duplicate deletion |
| MV-011.04 | Schedule | MV-011.03 | Implement zoned reminder recurrence | DST, monthly clamp and opt-in defaults pass |
| MV-011.05 | Reminders | MV-011.04 | Add per-user collection settings and in-app delivery | Disabled schedule stops and repeated jobs deduplicate |

## F1D — MVP preservation and release

| Task | Feature | Requires | Change | Acceptance test |
|---|---|---|---|---|
| MV-012.01 | Export | MV-008.04, MV-009.04, MV-011.05 | Build readable versioned ZIP with original media | Independent reader verifies hashes and omissions |
| MV-012.02 | Download | MV-012.01 | Add authorized job status and download UI | Access change blocks stale file and omission warning appears |
| MV-012.03 | Snapshots | MV-012.02 | Automate consistent encrypted off-host backups | Manifest matches files and failure alerts owner |
| MV-012.04 | Recovery | MV-012.03 | Document restore and rehearse isolated recovery | Integrity, login and media pass within recovery targets |
| MV-013.01 | Privacy | MV-010.01, MV-011.05, MV-012.04 | Run sealed-channel and auth regression suite | All implemented projections deny early access |
| MV-013.02 | Release | MV-013.01 | Build and scan both images, rehearse upgrade and phone smoke | Both architectures start and HTTPS save, export and restore pass |

## F2 — Post-MVP sharing and offline capture

| Task | Feature | Requires | Change | Acceptance test |
|---|---|---|---|---|
| MV-014.01 | Invite | MV-013.02 | Issue scoped 48-hour invitations with hashed tokens | Expired and revoked tokens fail without log exposure |
| MV-014.02 | Join | MV-014.01 | Implement transactional join for existing and new guests | Concurrent acceptance succeeds once |
| MV-014.03 | Management | MV-014.02 | Add admin membership UI, guest notice and owner reset tokens | Single-use reset fails on replay and no private archive created |
| MV-015.01 | Roles | MV-014.03 | Apply viewer and editor matrix to all capabilities | Viewer writes fail and editor edits only own allowed rows |
| MV-015.02 | Revocation | MV-015.01 | Implement role changes and immediate removal | Existing session loses access including downloads |
| MV-016.01 | Video | MV-015.02 | Validate MP4 and WebM and support protected Range | Valid range streams and unauthorized bytes stay hidden |
| MV-016.02 | Recovery | MV-016.01 | Extend retry and cleanup to large uploads | Interrupted retry leaves one original and stale staging clears |
| MV-017.01 | Local drafts | MV-016.02 | Store account-scoped drafts and blobs with quota checks | Restart preserves blobs and full storage warns |
| MV-017.02 | Logout | MV-017.01 | Add pending-draft logout warning, export and deletion | Second account cannot read prior drafts |
| MV-018.01 | Sync | MV-017.02 | Replay queue on startup, reconnect and manual action | Lost response and 429 produce one saved memory |
| MV-018.02 | Resolution | MV-018.01 | Show failed and blocked drafts with explicit recovery | Revocation or cutoff preserves draft without moving it |
| MV-019.01 | Push | MV-015.02 | Add gesture-based subscription and VAPID dispatch | Denial retains in-app fallback and expired endpoints clear |
| MV-020.01 | Import | MV-015.02 | Validate ZIP staging, hashes, sizes and dry-run | Unsafe paths and expansion leave no committed records |
| MV-020.02 | Commit | MV-020.01 | Implement explicit remap or skip and atomic import | Collision never overwrites and sealed target fails |
| MV-021.01 | Shared release | MV-018.02, MV-019.01, MV-020.02 | Exercise two-account jar, sync, import and restore | Fresh restore matches originals and reconnect creates one entry |

## F3 — Post-MVP rediscovery

| Task | Feature | Requires | Change | Acceptance test |
|---|---|---|---|---|
| MV-022.01 | Filters | MV-021.01 | Add remaining filters, facets and autocomplete | Counts and suggestions exclude unreadable rows |
| MV-023.01 | Favorites | MV-022.01 | Implement per-user favorites and dedicated view | One user's choice leaves other views unchanged |
| MV-024.01 | Anniversaries | MV-023.01 | Match prior local month and day | Leap day only matches on February 29 |
| MV-025.01 | Map | MV-024.01 | Add optional attributed tile layer with privacy notice | Provider failure leaves archive functional |
| MV-025.02 | Markers | MV-025.01 | Cluster and filter readable markers with detail links | Hidden coordinates absent and name-only places searchable |
| MV-026.01 | Summary | MV-023.01 | Aggregate annual metrics by event date and permission | Fixed data yields identical totals and partial-year label |
| MV-026.02 | Presentation | MV-026.01 | Build animated and static Wrapped views | Both show identical authorized values |
| MV-027.01 | Motion | MV-026.02 | Refine reveal transitions | Reduced-motion mode preserves progress |
| MV-028.01 | Performance | MV-025.02, MV-027.01 | Run host load and mobile shell benchmarks | Meet NFR-02 and NFR-03 or record blockers |
| MV-028.02 | Accessibility | MV-028.01 | Audit keyboard, screen reader and responsive layouts | Manual and automated AA checks pass |
| MV-028.03 | Discovery release | MV-028.02 | Audit every new projection against membership and seal changes | No hidden metadata in any F3 view |

## Release interpretation

F1A ends with authenticated access. F1B demonstrates capture and reopening with synthetic data. F1C completes the jar journey. F1D requires mobile HTTPS installation, real migration exercises, sealed-channel tests and independent export and recovery evidence. F2 requires two users, denial tests, reliable reconnect and import with restore. F3 requires all discovery projections to respect current access.

Optional enhancements remain outside required gates. Consider Markdown alongside ZIP after MV-012.01, HEIC conversion after MV-008.01 (otherwise explain rejection), FFmpeg posters after MV-016.01, Background Sync after MV-018.01, skip-if-filled after MV-011.05 and opt-in anniversary notifications after MV-024.01. Assign IDs and tests before scheduling.
