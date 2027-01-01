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
    ...(lat ? { lat: Number(lat), lon: Number(lon) } : {}),
    artist: text("artist"),
    song: text("song"),
    ...(text("url") ? { url: text("url") } : {}),
  };
}
export function Fields({ meta = {} }: { meta?: Meta | undefined }) {
  return (
    <>
      <label>
        Cím (opcionális)
        <input name="title" defaultValue={meta.title} maxLength={120} />
      </label>
      <details>
        <summary>Személyek, címkék, hely és zene</summary>
        <label>
          Személyek vesszővel elválasztva
          <input name="people" defaultValue={meta.people?.join(", ")} />
        </label>
        <label>
          Címkék vesszővel elválasztva
          <input name="tags" defaultValue={meta.tags?.join(", ")} />
        </label>
        <label>
          Helyszín
          <input name="place" defaultValue={meta.place} />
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
      </details>
    </>
  );
}
