---
name: pwa-offline-development
description: Change shell caching or offline replay.
---

# Change shell caching or offline replay

Start with phase, account and queue states. Read relevant local docs/SPEC.md sections and [SECURITY](../../../docs/SECURITY.md) under the root AGENTS.md rules.

1. Separate static assets from private data.
2. Persist F2 UUIDs and blobs per account before acknowledgement and recheck grants on replay.
3. Test cache exclusions and applicable restart, quota, 401, 403, 409 and 429 paths.

Deliver cache or queue changes with recovery evidence. Complete only with evidence for the checks above. Report gaps explicitly. Never discard blocked drafts or silently move them.
