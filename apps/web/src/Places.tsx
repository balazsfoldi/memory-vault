import { useState } from "react";
import type { Memory } from "@vault/contracts";
export function Places({
  items,
  open,
}: {
  items: Memory[];
  open: (m: Memory) => void;
}) {
  const [consent, setConsent] = useState(false),
    [selected, select] = useState(""),
    [zoom, setZoom] = useState(10);
  const m = items.find((a) => a.id === selected) || items[0];
  if (!m || m.meta?.lat == null || m.meta.lon == null) return null;
  const n = 2 ** zoom;
  const x = Math.min(n - 0.00001, ((m.meta.lon + 180) / 360) * n),
    y =
      ((1 -
        Math.asinh(
          Math.tan((Math.max(-85, Math.min(85, m.meta.lat)) * Math.PI) / 180),
        ) /
          Math.PI) /
        2) *
      n;
  return (
    <section className="places">
      <h3>Helyszínek</h3>
      <label>
        Hely kiválasztása
        <select value={m.id} onChange={(e) => select(e.target.value)}>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.meta?.place || i.meta?.title || i.eventDate} · {i.eventDate}
            </option>
          ))}
        </select>
      </label>
      <p>
        {m.meta.lat.toFixed(5)}, {m.meta.lon.toFixed(5)}
      </p>
      {consent ? (
        <>
          <div className="map-tile">
            <img
              referrerPolicy="origin"
              alt="Térképrészlet"
              src={
                "https://tile.openstreetmap.org/" +
                zoom +
                "/" +
                Math.floor(x) +
                "/" +
                Math.floor(y) +
                ".png"
              }
            />
            {items.map((i) => {
              const left = ((i.meta!.lon! + 180) / 360) * n - Math.floor(x),
                top =
                  ((1 -
                    Math.asinh(Math.tan((i.meta!.lat! * Math.PI) / 180)) /
                      Math.PI) /
                    2) *
                    n -
                  Math.floor(y);
              return left >= 0 && left <= 1 && top >= 0 && top <= 1 ? (
                <button
                  key={i.id}
                  className={m.id === i.id ? "chosen" : ""}
                  aria-label={i.meta?.place || i.eventDate}
                  style={{ left: left * 100 + "%", top: top * 100 + "%" }}
                  onClick={() => select(i.id)}
                >
                  ●
                </button>
              ) : null;
            })}
          </div>
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            © OpenStreetMap contributors
          </a>
          <label>
            Nagyítás
            <input
              type="range"
              min="2"
              max="16"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </label>
          <button onClick={() => setConsent(false)}>Térkép elrejtése</button>
        </>
      ) : (
        <>
          <p>
            A térkép betöltésekor az OpenStreetMap megkapja az IP-címedet, a
            kiszolgáló címét és a megjelenített területet.
          </p>
          <button onClick={() => setConsent(true)}>Térkép betöltése</button>
        </>
      )}
      <button onClick={() => open(m)}>Emlék megnyitása</button>
    </section>
  );
}
