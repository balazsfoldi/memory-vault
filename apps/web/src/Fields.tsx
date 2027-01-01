import { useState, useEffect } from "react";
import type { Entry } from "@vault/contracts";
type Meta = NonNullable<Entry["meta"]>;
export function metadata(form: FormData): Meta {
  const text = (name: string) => String(form.get(name) || "").trim();
  const list = (name: string) =>
    Array.from(
      new Set(
        text(name)
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
      ),
    );
  const lat = text("lat"),
    lon = text("lon");
  if (!!lat !== !!lon) throw Error("Mindkét koordinátát add meg.");
  return {
    title: text("title"),
    people: list("people"),
    tags: list("tags"),
    place: text("place"),
    ...(text("accuracy") ? { accuracy: Number(text("accuracy")) } : {}),
    ...(text("eventTime") ? { eventTime: text("eventTime") } : {}),
    ...(lat ? { lat: Number(lat), lon: Number(lon) } : {}),
    music: form
      .getAll("track")
      .map((v, i) => ({
        song: String(v).trim(),
        artist: text("artist" + i),
        ...(text("url" + i) ? { url: text("url" + i) } : {}),
      }))
      .filter((t) => t.song || t.artist || t.url),
    artist: text("artist"),
    song: text("song"),
    ...(text("url") ? { url: text("url") } : {}),
  };
}
export function Fields({
  meta = {},
  collection,
}: {
  meta?: Meta | undefined;
  collection: string;
}) {
  const [catalog, setCatalog] = useState<{ people: string[]; tags: string[] }>({
    people: [],
    tags: [],
  });
  const [tracks, setTracks] = useState(meta.music?.length || 0);
  const [gps, setGps] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/v1/collections/" + collection + "/catalog", {
      signal: abort.signal,
      cache: "no-store",
    })
      .then(async (r) => {
        if (r.ok) setCatalog(await r.json());
      })
      .catch(() => {});
    return () => abort.abort();
  }, [collection]);
  function choices(key: "tags" | "people") {
    return (
      <div>
        {catalog[key].map((item) => (
          <button
            type="button"
            key={item}
            onClick={(e) => {
              const input = e.currentTarget.form?.elements.namedItem(key);
              if (input instanceof HTMLInputElement) {
                const names = input.value
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean);
                if (!names.includes(item))
                  input.value = [...names, item].join(", ");
              }
            }}
          >
            {item}
          </button>
        ))}
      </div>
    );
  }
  return (
    <>
      <label>
        Cím (opcionális)
        <input name="title" defaultValue={meta.title} maxLength={120} />
      </label>
      <details>
        <summary>Személyek, címkék, hely és zene</summary>
        <label>
          Időpont
          <input type="time" name="eventTime" defaultValue={meta.eventTime} />
        </label>
        <label>
          Személyek vesszővel elválasztva
          <input name="people" defaultValue={meta.people?.join(", ")} />
        </label>
        {choices("people")}
        <label>
          Címkék vesszővel elválasztva
          <input name="tags" defaultValue={meta.tags?.join(", ")} />
        </label>
        {choices("tags")}
        <label>
          Helyszín
          <input name="place" defaultValue={meta.place} />
        </label>
        <button
          type="button"
          onClick={(e) => {
            const form = e.currentTarget.form!;
            if (!navigator.geolocation) {
              setGps("Helymeghatározás nem érhető el.");
              return;
            }
            setGps("Helymeghatározás…");
            navigator.geolocation.getCurrentPosition(
              ({ coords }) => {
                for (const [k, v] of [
                  ["lat", coords.latitude],
                  ["lon", coords.longitude],
                  ["accuracy", coords.accuracy],
                ] as const) {
                  const input = form.elements.namedItem(k);
                  if (input instanceof HTMLInputElement)
                    input.value = String(v);
                }
                setGps("Helyszín kitöltve.");
              },
              () => setGps("A helymeghatározás sikertelen."),
            );
          }}
        >
          Jelenlegi hely használata
        </button>
        <span role="status">{gps}</span>
        <label>
          Pontosság (méter)
          <input
            name="accuracy"
            type="number"
            step="any"
            min={0}
            defaultValue={meta.accuracy}
          />
        </label>
        <label>
          Szélesség
          <input
            type="number"
            step="any"
            min="-90"
            max="90"
            name="lat"
            defaultValue={meta.lat}
          />
        </label>
        <label>
          Hosszúság
          <input
            type="number"
            step="any"
            min="-180"
            max="180"
            name="lon"
            defaultValue={meta.lon}
          />
        </label>
        <label>
          Előadó
          <input name="artist" defaultValue={meta.artist} />
        </label>
        <label>
          Dal
          <input name="song" defaultValue={meta.song} />
        </label>
        <label>
          Zenei link
          <input
            type="url"
            pattern="https://.+"
            name="url"
            defaultValue={meta.url}
          />
        </label>
        {meta.url?.startsWith("https://") && (
          <a href={meta.url} target="_blank" rel="noreferrer">
            Dal megnyitása ↗
          </a>
        )}
        {Array.from({ length: tracks }, (_, i) => (
          <fieldset key={i}>
            <legend>{i + 2}. dal</legend>
            <label>
              Előadó
              <input
                name={"artist" + i}
                defaultValue={meta.music?.[i]?.artist}
              />
            </label>
            <label>
              Dal
              <input name="track" defaultValue={meta.music?.[i]?.song} />
            </label>
            <label>
              Zenei link
              <input
                type="url"
                pattern="https://.+"
                name={"url" + i}
                defaultValue={meta.music?.[i]?.url}
              />
            </label>
            {meta.music?.[i]?.url?.startsWith("https://") && (
              <a href={meta.music[i]?.url} target="_blank" rel="noreferrer">
                Dal megnyitása ↗
              </a>
            )}
          </fieldset>
        ))}
        {tracks < 20 && (
          <button type="button" onClick={() => setTracks(tracks + 1)}>
            Újabb dal
          </button>
        )}
      </details>
    </>
  );
}
