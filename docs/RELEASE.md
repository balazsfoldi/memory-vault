# Memory Vault 2.0.0

## Upgrade

Keep the previous source and protect a separate copy of the complete data directory, configuration and Caddy volumes before migration. Use the [Pi procedure](runbooks/PI.md) with the existing Compose project. Migrations 002–011 run in order under one SQLite write transaction. They add trash, rebuild the search index, add timed access, media metadata, reminders and collection lifecycle and cover fields. Migration 009 preserves existing IDs and password hashes while enabling guest roles. Migrations 010 and 011 add push configuration and favorites. Allow free space for the index rebuild, originals, thumbnails and backup staging.

On failure, stop writes. Restore the complete compatible pre-upgrade data directory to a separate volume. Verify integrity, login and sample entries before changing routing. Never point an older API at an upgraded schema. See [encrypted backup](runbooks/BACKUP.md).

## Behavior to verify

- Set a cover, copy an entry with photos, and verify that sealing hides the cover and blocks catalog access. Check the low-space warning at 80% usage.
- Save text and photos, reload, edit, search, trash and restore. Both jars and entries expire from trash after 30 days. Cleanup runs on API startup and hourly. A restored instance invalidates existing sessions.
- A new or populated jar can hide previously readable content until the server clock reaches the selected instant. Existing copies cannot be recalled. The host administrator can read the database. Test the direct photo URL and ZIP before and after the boundary.
- The ZIP uses UTF-8 JSON. manifest.json maps relative paths to SHA-256 hashes. Join memories.json collection to collections.json id. Each meta.mediaIds entry matches the basename in media/. Date-only eventDate stays local. The ZIP excludes locked and trashed rows. Original downloads may include location metadata.
- In-app reminders use a per-collection time zone and daily acknowledgement key. The app checks while open. Web Push is optional. Verify actual delivery on the target device.

## Remaining release gates

Verify full 2.0 installation and restart on physical phones, disk-full behavior and encrypted off-host restoration with an independent key copy. Validate the retention schedule and notifications with the operator. Run cross-browser accessibility and image security checks. The current implementation uses API cleanup and in-app reminder evaluation instead of a separate worker. ZIP generation is synchronous per request. Photo staging uses individual binary requests.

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
