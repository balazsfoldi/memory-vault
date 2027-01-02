import { poster } from "./upload.ts";
import type { Entry } from "@vault/contracts";
export type Job = {
  state?: "BLOCKED" | "FAILED" | "UPLOADING" | "QUEUED";
  status?: number;
  attempts?: number;
  after?: number;
  account: string;
  collection: string;
  entry: Entry;
  files: File[];
};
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
export const list = (account: string): Promise<Job[]> =>
  transact((s) => s.index("account").getAll(account));
export const remove = (job: Job) => transact((s) => s.delete(job.entry.id));
export async function retry(job: Job, collection = job.collection) {
  if (job.collection !== collection) {
    job.collection = collection;
    (job.entry.meta ??= {}).mediaIds = [];
  }
  job.state = "QUEUED";
  job.after = 0;
  job.attempts = 0;
  await transact((s) => s.put(job));
}
export async function sync(account: string, csrf: string) {
  const run = () => perform(account, csrf);
  return navigator.locks
    ? navigator.locks.request("memory-vault-sync", run)
    : run();
}
async function perform(account: string, csrf: string) {
  const jobs: Job[] = await transact((s) => s.index("account").getAll(account));
  let saved = 0,
    unauthorized = false;
  for (const job of jobs) {
    if (job.state === "BLOCKED" || (job.after || 0) > Date.now()) continue;
    job.state = "UPLOADING";
    await transact((s) => s.put(job));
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
        if (!r.ok) throw r;
        const id = (await r.json()).id;
        ids.push(id);
        await poster(file, id, csrf);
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
      if (!response.ok) throw response;
      await transact((s) => s.delete(job.entry.id));
      saved++;
    } catch (error) {
      const status = error instanceof Response ? error.status : 0;
      job.status = status;
      job.attempts = (job.attempts || 0) + 1;
      job.state =
        status >= 400 && status < 500 && ![401, 408, 429].includes(status)
          ? "BLOCKED"
          : "FAILED";
      const value =
        error instanceof Response ? error.headers.get("retry-after") : null;
      const delay = value
        ? Number.isFinite(+value)
          ? Number(value) * 1000
          : Date.parse(value) - Date.now()
        : 0;
      job.after =
        status === 401
          ? 0
          : Date.now() +
            Math.max(
              delay || 0,
              Math.min(300000, 2000 * 2 ** Math.min(job.attempts, 8)) *
                (1 + Math.random() / 3),
            );
      await transact((s) => s.put(job));
      if (status === 401) {
        unauthorized = true;
        break;
      }
      continue;
    }
  }
  return { saved, unauthorized, waiting: jobs.length - saved };
}
