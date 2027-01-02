import { useState } from "react";
type Year = {
  year: string;
  partial: boolean;
  months: number[];
  count: number;
  photos: number;
  weeks: number;
  favorites: number;
  people: [string, number][];
  places: [string, number][];
  highlights: {
    title: string;
    date: string;
    photo: string | null;
    starred: boolean;
  }[];
};
function Names({ items }: { items: [string, number][] }) {
  return items.length ? (
    <ul>
      {items.map(([name, total]) => (
        <li key={name}>
          {name} · {total}
        </li>
      ))}
    </ul>
  ) : (
    <p>Nincs megjelölt adat.</p>
  );
}
export function Wrapped({
  collection,
  load,
}: {
  collection: string;
  load: (url: string) => Promise<Year>;
}) {
  const [data, setData] = useState<Year>(),
    [step, go] = useState(0),
    [still, setStill] = useState(false),
    [error, setError] = useState(false);
  const cards = data
    ? [
        <>
          <h2>{data.count} emlék</h2>
          <p>
            {data.weeks} aktív hét · {data.photos} fotó · {data.favorites}{" "}
            kedvenc
          </p>
          <div className="year-bars">
            {data.months.map((n, i) => (
              <div key={i}>
                <small>{n}</small>
                <meter
                  min={0}
                  max={Math.max(1, ...data.months)}
                  value={n}
                  aria-label={i + 1 + ". hónap"}
                />
                <small>{i + 1}.</small>
              </div>
            ))}
          </div>
        </>,
        <>
          <h2>Akikkel megosztottad a pillanatokat</h2>
          <Names items={data.people} />
        </>,
        <>
          <h2>Helyek, ahol jártál</h2>
          <Names items={data.places} />
        </>,
        ...data.highlights.map((h) => (
          <>
            <small>
              {h.starred ? "★ Kedvenc · " : ""}
              {h.date}
            </small>
            {h.photo && (
              <img
                alt="Kiemelt emlék"
                src={"/api/v1/media/" + h.photo + "/thumbnail"}
              />
            )}
            <h2>{h.title}</h2>
          </>
        )),
      ]
    : [];
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open) setData(undefined);
      }}
    >
      <summary>Éves összefoglaló</summary>
      <form
        className="filters"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setError(false);
          setData(undefined);
          go(0);
          try {
            setData(
              await load(
                "/wrapped/" +
                  f.get("year") +
                  (f.has("only") ? "?collection=" + collection : ""),
              ),
            );
          } catch {
            setError(true);
          }
        }}
      >
        <label>
          Év
          <input
            type="number"
            name="year"
            required
            min="1000"
            max={new Date().getFullYear()}
            defaultValue={new Date().getFullYear()}
          />
        </label>
        <label>
          <input type="checkbox" name="only" /> Csak ez a gyűjtemény
        </label>
        <button>Évem megmutatása</button>
      </form>
      {error && <p role="alert">Az összefoglaló nem érhető el.</p>}
      {data && (
        <div className="wrapped">
          <p>
            MEMORY VAULT · {data.year} {data.partial ? "· Részleges év" : ""}
          </p>
          {data.count === 0 ? (
            <h2>Erre az évre nincs olvasható emlék.</h2>
          ) : (
            <>
              <button onClick={() => setStill(!still)}>
                {still ? "Lapozás" : "Mutasd egyben"}
              </button>
              <div aria-live="polite">
                {cards.map((card, i) =>
                  still || i === step ? (
                    <article key={i}>{card}</article>
                  ) : null,
                )}
              </div>
              {!still && (
                <footer>
                  <button disabled={!step} onClick={() => go(step - 1)}>
                    Előző
                  </button>
                  <span>
                    {step + 1} / {cards.length}
                  </span>
                  <button
                    disabled={step === cards.length - 1}
                    onClick={() => go(step + 1)}
                  >
                    Következő
                  </button>
                </footer>
              )}
            </>
          )}
        </div>
      )}
    </details>
  );
}
