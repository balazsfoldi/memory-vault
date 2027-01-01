# Decision register

Check before the affected part of each epic. Except where marked resolved, suggestions are unapproved. Record owner decisions, dates and links here and propagate them to the plan and contracts. Product changes require separate approval.

| ID | Epic | Decision needed | Suggested next step |
|---|---|---|---|
| Q-01 | MV-006|FR-03 highlighting overlaps F3 favorites. Is an MVP control required?|Defer full experience to FR-10 |
| Q-02 | MV-006|Where do F1 drafts persist and how are sealed submissions distinguished?|Separate online drafts from F2 local storage |
| Q-03 | MV-009|What follows collection end for OPEN jars and how are missing dates interpreted?|Specify transition table including exact boundaries |
| Q-04 | MV-009|Can populated OPEN jars be sealed or reopened early by changing mode?|Define irreversible transitions and warn about prior downloads |
| Q-05 | MV-009|Which date and zone determine filled weeks?|Event day in collection zone |
| Q-06 | MV-005|How should a deleted collection be restored?|Add explicit restore contract with authorization |
| Q-07 | MV-004|Which endpoints cover recovery and session management?|Define CLI and API boundaries before implementation |
| Q-08 | MV-008|How is cover media owned and deleted?|Specify independent collection binding and sealed visibility |
| Q-09 | MV-006|Does memory trash share collection retention?|Confirm 30 days and parent deletion behavior |
| Q-10 | MV-011|Which filters are basic?|Assign every FR-09 filter across F1 and F3 |
| Q-11 | MV-012|Can guests export and what counts as personal data in a shared export?|Approve scope before exposing endpoints |
| Q-12 | MV-006|How long can retries outlive stored idempotency receipts?|Align retention with draft recovery and UUID uniqueness |
| Q-13 | MV-011|How are in-app reminders acknowledged?|Define delivery persistence and dismissal |
| Q-14 | MV-007|Initial language|Resolved by approval. Hungarian first, English-ready |
| Q-15 | MV-001|Workspace manager|Resolved by approval. pnpm |
| Q-16 | MV-005|How does explicit copy handle author, media and catalogs?|Define source read and destination write rules |
| Q-17 | MV-002|Which host, domain and network model?|Decide private network versus guest-facing HTTPS |
| Q-18 | MV-008|Which upload limits, codecs and HEIC behavior?|Test §3 defaults on actual phones |
| Q-19 | MV-025|Which tile service and license?|Review metadata exposure and attribution before enabling |
| Q-20 | MV-011|Which audit and backup retention values apply?|Confirm §8 and §10 suggestions with owner |
| Q-21 | MV-014|Which admin capabilities remove another author's entry and who restores it?|Specify removal separately from editing and document revoked authorship |
| Q-22 | MV-013|Which reference network, host and CI provider?|Record reproducible profiles before measuring |
| Q-23 | MV-012|How should optional time, precision, links and favorites round-trip?|Version the export schema and document omissions |
| Q-24 | MV-004|How are anonymous health checks reconciled with §2 access limits?|Restrict operational probes to internal service access |
Q-04 and Q-09 resolved by owner. Populated jars may be sealed after explicit warning. Purge trashed entries automatically after 30 days.
