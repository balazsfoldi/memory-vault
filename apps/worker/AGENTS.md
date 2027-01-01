# apps/worker

Read FR-07 and §6. Claim leases atomically, release on success and reclaim after crash. Revalidate access and schedule before dispatch. Store only safe error codes. Exercise duplicate delivery, expired leases and DST. Never schedule a job to unlock a jar.
