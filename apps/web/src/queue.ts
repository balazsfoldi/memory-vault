import type { Entry } from "@vault/contracts";
type Job = { account: string; collection: string; entry: Entry; files: File[] };
const connection = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("vault-outbox", 1);
    request.onupgradeneeded = () =>
      request.result
        .createObjectStore("outbox", { keyPath: "entry.id" })
        .createIndex("account", "account");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
async function transact<T>(
  operation: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await connection();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("outbox", "readwrite");
      const req = operation(tx.objectStore("outbox"));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function enqueue(job: Job) {
  try {
    const quota = await navigator.storage?.estimate?.();
    if (
      quota?.quota &&
      quota.quota - (quota.usage || 0) <
        job.files.reduce((n, f) => n + f.size, 65536)
    )
      throw Error();
    await transact((s) => s.add(job));
  } catch {
    throw Error(
      "Nem sikerült a helyi mentés. Ellenőrizd a böngésző tárhelyét, az űrlap nyitva maradt.",
    );
  }
}
export async function sync(account: string, csrf: string) {
  const jobs: Job[] = await transact((s) => s.index("account").getAll(account));
  let saved = 0;
  for (const job of jobs) {
    const path = "/api/v1/collections/" + job.collection;
    const headers = { "x-csrf-token": csrf };
    try {
      const ids = ((job.entry.meta ??= {}).mediaIds ??= []);
      for (const file of job.files.slice(ids.length)) {
        const r = await fetch(path + "/media", {
          method: "POST",
          headers: { ...headers, "content-type": file.type },
          body: file,
        });
        if (!r.ok) throw Error();
        ids.push((await r.json()).id);
        await transact((s) => s.put(job));
      }
      const response = await fetch(path + "/memories", {
        method: "POST",
        headers: {
          ...headers,
          "content-type": "application/json",
          "idempotency-key": job.entry.id,
        },
        body: JSON.stringify(job.entry),
      });
      if (!response.ok) continue;
      await transact((s) => s.delete(job.entry.id));
      saved++;
    } catch {
      continue;
    }
  }
  return { saved, waiting: jobs.length - saved };
}
