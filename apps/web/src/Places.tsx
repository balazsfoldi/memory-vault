import { useState, useRef } from "react";
import type { Memory } from "@vault/contracts";
const project = (m: Memory) => ({
  x: (180 + m.meta!.lon!) / 360,
  y:
    (1 -
      Math.asinh(
        Math.tan((Math.max(-85, Math.min(85, m.meta!.lat!)) * Math.PI) / 180),
      ) /
        Math.PI) /
    2,
});
type Point = { x: number; y: number };
export function Places({
  items,
  open,
}: {
  items: Memory[];
  open: (m: Memory) => void;
}) {
  const [center, move] = useState<Point>(),
    [zoom, setZoom] = useState(9),
    [source, choose] = useState(""),
    [selected, select] = useState(""),
    [failed, fail] = useState(false);
  const drag = useRef<Point | undefined>(undefined);
  const m = items.find((a) => a.id === selected) || items[0];
  if (!m) return null;
  const n = 2 ** zoom,
    size = n * 256;
  const c = center || project(m);
  const shift = (dx: number, dy: number) =>
    move({
      x: Math.min(1, Math.max(0, c.x + dx / size)),
      y: Math.min(1, Math.max(0, c.y + dy / size)),
    });
  const tiles = [];
  for (
    let x = Math.max(0, Math.floor(c.x * n - 1.6));
    x <= Math.min(n - 1, Math.floor(c.x * n + 1.6));
    x++
  )
    for (
      let y = Math.max(0, Math.floor(c.y * n - 0.72));
      y <= Math.min(n - 1, Math.floor(c.y * n + 0.72));
      y++
    ) {
      tiles.push(
        <img
          key={zoom + "/" + x + "/" + y}
          alt=""
          draggable={false}
          referrerPolicy="origin"
          onError={() => fail(true)}
          style={{
            left: "calc(50% + " + (x * 256 - c.x * size) + "px)",
            top: "calc(50% + " + (y * 256 - c.y * size) + "px)",
          }}
          src={
            (source === "local"
              ? "/tiles/"
              : "https://tile.openstreetmap.org/") +
            zoom +
            "/" +
            x +
            "/" +
            y +
            ".png"
          }
        />,
      );
    }
  const groups: { x: number; y: number; entries: Memory[] }[] = [];
  for (const a of items) {
    const coord = project(a),
      x = (coord.x - c.x) * size,
      y = (coord.y - c.y) * size;
    const match = groups.find((g) => Math.hypot(g.x - x, g.y - y) < 44);
    if (match) match.entries.push(a);
    else groups.push({ x, y, entries: [a] });
  }
  const focus = (a: Memory) => {
    select(a.id);
    move(project(a));
  };
  return (
    <section className="places">
      <h3>Helyszínek · {items.length}</h3>
      <label>
        Hely kiválasztása
        <select
          value={m.id}
          onChange={(e) => focus(items.find((a) => a.id === e.target.value)!)}
        >
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.meta?.place || i.meta?.title || i.eventDate} · {i.eventDate}
            </option>
          ))}
        </select>
      </label>
      <p>
        {m.meta!.lat!.toFixed(5)}, {m.meta!.lon!.toFixed(5)}
      </p>
      {!source ? (
        <>
          <p>
            Az OpenStreetMap látni fogja az IP-címedet, a kiszolgáló címét és a
            megjelenített területet. Helyi csempékhez külön szerverbeállítás
            szükséges.
          </p>
          <button onClick={() => choose("osm")}>OpenStreetMap betöltése</button>
          <button onClick={() => choose("local")}>Helyi csempék</button>
        </>
      ) : (
        <>
          <div
            className="atlas"
            role="group"
            aria-label="Húzható térkép"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key.startsWith("Arrow")) {
                e.preventDefault();
                shift(
                  e.key === "ArrowLeft"
                    ? -100
                    : e.key === "ArrowRight"
                      ? 100
                      : 0,
                  e.key === "ArrowUp" ? -100 : e.key === "ArrowDown" ? 100 : 0,
                );
              }
            }}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("button")) return;
              drag.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              if (drag.current)
                shift(drag.current.x - e.clientX, drag.current.y - e.clientY);
              drag.current = undefined;
            }}
            onPointerCancel={() => {
              drag.current = undefined;
            }}
          >
            {tiles}
            {groups.map((g) => (
              <button
                key={g.entries[0]!.id}
                style={{
                  left: "calc(50% + " + g.x + "px)",
                  top: "calc(50% + " + g.y + "px)",
                }}
                aria-label={g.entries.length + " emlék itt"}
                onClick={() => {
                  const hit =
                    g.entries[(g.entries.indexOf(m) + 1) % g.entries.length]!;
                  focus(hit);
                  if (g.entries.length > 1 && zoom < 18) setZoom(zoom + 1);
                  else open(hit);
                }}
              >
                {g.entries.length === 1 ? "●" : g.entries.length}
              </button>
            ))}
          </div>
          {source === "osm" && (
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              © OpenStreetMap contributors
            </a>
          )}
          {failed && (
            <p role="status">
              A háttértérkép hiányos. A helyek a listából is elérhetők.
            </p>
          )}
          <label>
            Nagyítás
            <input
              type="range"
              min="2"
              max="18"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </label>
          <button
            onClick={() => {
              choose("");
              fail(false);
            }}
          >
            Térkép elrejtése
          </button>
        </>
      )}
      <button onClick={() => open(m)}>Emlék megnyitása</button>
    </section>
  );
}
