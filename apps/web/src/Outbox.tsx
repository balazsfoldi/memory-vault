import { useState } from "react";
import type { Collection } from "@vault/contracts";
import { enqueue, retry, remove, type Job } from "./queue.ts";
function download(data: Blob, name: string) {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Outbox({
  jobs,
  jars,
  refresh,
}: {
  jobs: Job[];
  jars: Collection[];
  refresh: () => Promise<void>;
}) {
  return jobs.length ? (
    <details>
      <summary>Helyi mentések ({jobs.length})</summary>
      <p>
        A böngésző adatainak törlése ezeket is törli. A letöltött fájlok
        titkosítatlanok.
      </p>
      {jobs.map((j) => (
        <article key={j.entry.id}>
          <strong>
            {j.entry.eventDate} ·{" "}
            {j.entry.meta?.title || j.entry.body.slice(0, 60) || "Média"}
          </strong>
          <p>
            {j.state === "BLOCKED"
              ? "Beavatkozás szükséges"
              : j.state === "FAILED"
                ? "Újrapróbálásra vár"
                : j.state === "UPLOADING"
                  ? "Feltöltés"
                  : "Sorban áll"}{" "}
            {j.status || ""}
          </p>
          <button
            onClick={() =>
              download(
                new Blob([JSON.stringify(j.entry, null, 2)], {
                  type: "application/json",
                }),
                j.entry.id + ".json",
              )
            }
          >
            Adatok letöltése
          </button>
          {j.files.map((file, i) => (
            <button key={i} onClick={() => download(file, file.name)}>
              {file.name} letöltése
            </button>
          ))}
          <button
            disabled={j.status === 429 && (j.after || 0) > Date.now()}
            onClick={async () => {
              await retry(j);
              await refresh();
            }}
          >
            Újrapróbálás
          </button>
          {j.state === "BLOCKED" && (
            <label>
              Másik gyűjtemény
              <select
                value=""
                onChange={async (e) => {
                  const target = e.target.value;
                  if (
                    target &&
                    confirm(
                      "Ebben a gyűjteményben mented az emléket? A tagok olvashatják.",
                    )
                  ) {
                    await retry(j, target);
                    await refresh();
                  }
                }}
              >
                <option value="">Válassz…</option>
                {jars
                  .filter(
                    (c) =>
                      c.id !== j.collection && !c.closed && c.role !== "VIEWER",
                  )
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <button
            onClick={async () => {
              if (confirm("Végleg törlöd a helyi példányt?")) {
                await remove(j);
                await refresh();
              }
            }}
          >
            Helyi példány törlése
          </button>
        </article>
      ))}
    </details>
  ) : null;
}
export async function identity(email: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email)),
    ),
  ).join("-");
}
export function OfflineCapture() {
  const target = localStorage.getItem("vault-last");
  const [message, setMessage] = useState("");
  if (!target) return null;
  return (
    <section>
      <h2>Offline emlék</h2>
      <p>
        Az utolsó írható gyűjteményhez. A megadott fiók következő belépésekor
        töltjük fel.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget,
            d = new FormData(f);
          const files = d
            .getAll("files")
            .filter((x): x is File => x instanceof File && x.size > 0);
          try {
            if (
              (await identity(String(d.get("account")).trim())) !==
              localStorage.getItem("vault-account")
            )
              throw Error("Az utoljára használt fiók e-mail-címét add meg.");
            await enqueue({
              account: String(d.get("account")).trim(),
              collection: target,
              files,
              entry: {
                body: String(d.get("text")),
                eventDate: String(d.get("date")),
                id: crypto.randomUUID(),
                meta: { mediaIds: [] },
              },
            });
            f.reset();
            setMessage("Helyben mentve. Ne töröld a böngésző adatait.");
          } catch (e) {
            setMessage((e as Error).message);
          }
        }}
      >
        <label>
          Fiók e-mail-címe
          <input name="account" type="email" required />
        </label>
        <label>
          Offline szöveg
          <textarea name="text" maxLength={20000} required />
        </label>
        <label>
          Dátum
          <input
            type="date"
            name="date"
            required
            defaultValue={new Intl.DateTimeFormat("sv-SE").format(new Date())}
          />
        </label>
        <input
          aria-label="Csatolmány"
          type="file"
          name="files"
          multiple
          accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
        />
        <button>Helyi mentés</button>
      </form>
      <p role="status">{message}</p>
    </section>
  );
}
