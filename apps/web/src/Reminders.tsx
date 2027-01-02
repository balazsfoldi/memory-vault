import { useEffect, useState } from "react";
type Rule = {
  anniversary: number;
  skipFilled: number;
  collection: string;
  title: string;
  frequency: string;
  day: number;
  time: string;
  zone: string;
  seen: string | null;
  occurrence: string | null;
};
export function Reminders({
  id,
  api,
}: {
  id: string;
  api: <T>(
    path: string,
    data?: unknown,
    key?: string,
    method?: string,
  ) => Promise<T>;
}) {
  const [rules, setRules] = useState<Rule[]>([]);
  const [status, setStatus] = useState("");
  const rule = rules.find((r) => r.collection === id);
  const refresh = () =>
    api<Rule[]>("/reminders")
      .then(setRules)
      .catch(() => setStatus("Az emlékeztetők nem érhetők el."));
  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, []);
  async function save(path: string, data: unknown, method = "POST") {
    try {
      await api(path, data, undefined, method);
      setStatus("Mentve.");
      await refresh();
    } catch {
      setStatus("Ellenőrizd a napot és az időzónát.");
    }
  }
  return (
    <>
      {rules
        .filter((r) => r.occurrence && r.occurrence !== r.seen)
        .map((r) => (
          <p key={r.collection} role="status">
            {r.title} ·{" "}
            {r.occurrence?.startsWith("anniversary:")
              ? "Ezen a napon történt…"
              : "Van egy pillanatod egy emlékre?"}{" "}
            <button
              onClick={() => save("/reminders/" + r.collection + "/seen", {})}
            >
              Rendben
            </button>
          </p>
        ))}
      <details>
        <summary>Emlékeztető · {rule ? rule.time : "kikapcsolva"}</summary>
        <form
          className="filters"
          key={id + JSON.stringify(rule)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void save("/reminders/" + id, {
              frequency: f.get("frequency"),
              time: f.get("time"),
              day: Number(f.get("day")),
              zone: f.get("zone"),
              anniversary: f.has("anniversary"),
              skipFilled: f.has("skipFilled"),
            });
          }}
        >
          <label>
            Gyakoriság
            <select name="frequency" defaultValue={rule?.frequency || "weekly"}>
              <option value="daily">Naponta</option>
              <option value="weekly">Hetente</option>
              <option value="monthly">Havonta</option>
            </select>
          </label>
          <label>
            Nap (hétfő 1, vasárnap 7 vagy a hónap napja)
            <input
              name="day"
              type="number"
              min={1}
              max={31}
              required
              defaultValue={rule?.day || 7}
            />
          </label>
          <label>
            Idő
            <input
              type="time"
              required
              name="time"
              defaultValue={rule?.time || "19:00"}
            />
          </label>
          <label>
            Időzóna
            <input
              name="zone"
              required
              defaultValue={rule?.zone || "Europe/Budapest"}
            />
          </label>
          <label>
            <input
              type="checkbox"
              name="skipFilled"
              defaultChecked={!!rule?.skipFilled}
            />
            Kihagyás, ha már mentettem az időszakban
          </label>
          <label>
            <input
              type="checkbox"
              name="anniversary"
              defaultChecked={!!rule?.anniversary}
            />
            Évfordulós értesítés is a választott időpontban
          </label>
          <button>Emlékeztető mentése</button>
          {rule && (
            <button
              type="button"
              onClick={() => save("/reminders/" + id, {}, "DELETE")}
            >
              Kikapcsolás
            </button>
          )}
        </form>
        <p role="status">{status}</p>
      </details>
    </>
  );
}
