import { useEffect, useRef, useState, type FormEvent } from "react";
import { Outbox, OfflineCapture, identity } from "./Outbox.tsx";
import { list, type Job, enqueue, sync } from "./queue.ts";
import { Jar, Appearance, applyTheme } from "./Jar.tsx";
import { Wrapped } from "./Wrapped.tsx";
import { Highlight, Suggest } from "./Search.tsx";
import { Places } from "./Places.tsx";
import { upload, poster } from "./upload.ts";
import { Fields, metadata } from "./Fields.tsx";
import { Reminders } from "./Reminders.tsx";
import { Fragment } from "react";
import { createRoot } from "react-dom/client";
import {
  today,
  type Collection,
  type Memory,
  type Entry,
} from "@vault/contracts";
import "./style.css";

let invitation = location.hash.match(/^#invite=([a-f0-9]{64})$/)?.[1];
let resetToken = location.hash.match(/^#reset=([a-f0-9]{64})$/)?.[1];
if (resetToken || invitation) history.replaceState(null, "", location.pathname);
type User = { name: string; role: string; email: string; csrf: string };
type Page = { total?: number; items: Memory[]; next: string | null };
type Install = Event & { prompt: () => Promise<void> };
const date = (day: string) =>
  new Date(day + "T12:00:00").toLocaleDateString("hu-HU", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
const brand = (
  <div className="brand">
    <img width="39" height="39" alt="" src="/icon.svg" />
    Memory Vault
  </div>
);
applyTheme();
matchMedia("(prefers-color-scheme: dark)").addEventListener(
  "change",
  applyTheme,
);
const art = <Jar total={19} />;
function Player({ id }: { id: string }) {
  const url = "/api/v1/media/" + id + "/content";
  const [video, setVideo] = useState(false);
  useEffect(() => {
    const a = new AbortController();
    void fetch(url, { method: "HEAD", signal: a.signal })
      .then((r) =>
        setVideo(!!r.headers.get("content-type")?.startsWith("video/")),
      )
      .catch(() => {});
    return () => a.abort();
  }, [url]);
  return video ? (
    <video controls preload="metadata" style={{ width: "100%" }} src={url} />
  ) : null;
}
function App() {
  const [user, setUser] = useState<User>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(!navigator.onLine);
  const [active, setActive] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const synchronizing = useRef(false);
  const [syncInfo, setSyncInfo] = useState("");
  async function replay() {
    if (!user || synchronizing.current) return;
    if (offline) {
      setJobs(await list(user.email));
      return;
    }
    synchronizing.current = true;
    try {
      const result = await sync(user.email, user.csrf);
      if (result.unauthorized) {
        clear();
        setError("A feltöltéshez jelentkezz be újra.");
        return;
      }
      setJobs(await list(user.email));
      setSyncInfo(
        result.waiting
          ? result.waiting +
              " emlék vár feltöltésre. Ellenőrizd a kapcsolatot és a jogosultságot."
          : result.saved
            ? "Szinkronizálva: " + result.saved
            : "",
      );
      if (result.saved && active) await load(active);
    } catch (e) {
      setSyncInfo(
        "A helyi mentések ellenőrzése sikertelen. " + (e as Error)?.name,
      );
    } finally {
      synchronizing.current = false;
    }
  }
  useEffect(() => {
    if (!user || (busy && !active)) return;
    const online = () => void replay();
    online();
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [user, active, busy && !active, offline]);
  useEffect(() => {
    const future = jobs
      .filter((j) => j.state === "FAILED")
      .map((j) => j.after || 0);
    if (!future.length) return;
    const id = setTimeout(
      () => void replay(),
      Math.min(2147483647, Math.max(500, Math.min(...future) - Date.now())),
    );
    return () => clearTimeout(id);
  }, [jobs]);

  const [install, setInstall] = useState<Install>();
  const [jars, setJars] = useState<Collection[]>([]);
  const [link, setLink] = useState("");
  const [members, setMembers] = useState<
    { id: string; label: string; role: string }[]
  >([]);

  const [page, setPage] = useState<Page>({ items: [], next: null });
  const [view, setView] = useState<
    "jar" | "memory" | "detail" | "trash" | "install"
  >("jar");
  const [weeks, setWeeks] = useState<{ week: string }[]>([]);
  async function reveal() {
    const path = "/collections/" + active + "/reveal";
    const { next } = await api<{ next: Memory | null }>(path);
    if (!next) {
      setNotice("Minden cetlit elolvastál.");
      return;
    }
    setDetail(next);
    show("detail");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      dialog.current?.animate(
        [
          { opacity: 0, transform: "translateY(60px) rotate(-5deg) scale(.8)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 480, easing: "ease-out" },
      );
    await api(path + "/" + next.id, {});
  }
  const [filter, setFilter] = useState<string>();
  async function browse(filter: string, more = false) {
    const result = await api<Page>(
      (filter.includes("q=") ? "/search?" : "/timeline?") +
        filter +
        (more && page.next ? "&before=" + encodeURIComponent(page.next) : ""),
    );
    setFilter(filter);
    setPage(
      more ? { ...result, items: [...page.items, ...result.items] } : result,
    );
  }
  const [jarTrash, setJarTrash] = useState<Collection[]>([]);
  const [draftText, setDraftText] = useState("");
  const [trash, setTrash] = useState<Memory[]>([]);
  const uploads = useRef(new Map<File, string>());
  const [storage, setStorage] = useState<{
    low: boolean;
    freeMiB: number;
    verified: boolean;
  }>();
  const [progress, setProgress] = useState("");
  const abort = useRef<AbortController | null>(null);
  const [detail, setDetail] = useState<Memory>();
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<Entry | undefined>(undefined);
  const current = jars.find((c) => c.id === active);
  function clear() {
    setUser(undefined);
    setJobs([]);
    localStorage.removeItem("vault-last");
    localStorage.removeItem("vault-account");
    setSyncInfo("");
    setLink("");
    setMembers([]);
    setJarTrash([]);
    setStorage(undefined);
    setDraftText("");
    setFilter(undefined);
    setWeeks([]);
    uploads.current.clear();
    pending.current = undefined;
    setView("jar");
    setTrash([]);
    setJars([]);
    setPage({ items: [], next: null });
    setActive("");
    setDetail(undefined);
    setNotice("");
    dialog.current?.close();
  }
  async function api<T>(
    path: string,
    data?: unknown,
    key?: string,
    method = "POST",
  ): Promise<T> {
    const res = await fetch("/api/v1" + path, {
      cache: "no-store",
      ...(data
        ? {
            method,
            headers: {
              "content-type": "application/json",
              "x-csrf-token": user?.csrf || "",
              ...(key ? { "idempotency-key": key } : {}),
            },
            body: JSON.stringify(data),
          }
        : {}),
    });
    if (!res.ok) {
      if (res.status === 401) clear();
      throw Error(
        (
          {
            401:
              path === "/auth/login"
                ? "Hibás e-mail-cím vagy jelszó."
                : "Jelentkezz be újra.",
            403: "Nincs jogosultságod ehhez a művelethez.",
            409: "Ütközés történt. Ellenőrizd az emlékeidet.",
            429: "Túl sok próbálkozás. Várj egy percet.",
            422: "Ellenőrizd a dátumot.",
          } as Record<number, string>
        )[res.status] || "A művelet nem sikerült. Próbáld újra.",
      );
    }
    return res.status === 204 ? (undefined as T) : res.json();
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "A szerver nem érhető el. Ellenőrizd a kapcsolatot."
          : (err as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  async function select(id: string, more = false) {
    const result = await api<Page>(
      "/collections/" +
        id +
        "/memories" +
        (more && page.next ? "?before=" + encodeURIComponent(page.next) : ""),
    );
    setPage(
      more ? { ...result, items: [...page.items, ...result.items] } : result,
    );
    setFilter(undefined);
    if (!more) {
      setMembers([]);
      setLink("");
    }
    setActive(id);
    setWeeks(await api<{ week: string }[]>("/collections/" + id + "/weeks"));
  }
  async function load(id?: string) {
    const all: Collection[] = [];
    let cursor = "";
    do {
      const batch = await api<Collection[]>("/collections" + cursor);
      all.push(...batch);
      cursor = batch.length === 30 ? "?before=" + batch[29]!.id : "";
    } while (cursor);
    setJars(all);
    if (all.some((c) => c.role === "OWNER"))
      setStorage(
        await api<{ low: boolean; freeMiB: number; verified: boolean }>(
          "/storage",
        ),
      );
    const target = id || all[0]?.id;
    if (target) await select(target);
  }
  useEffect(() => {
    const online = () => {
      if (!navigator.onLine) setOffline(true);
      else if (!document.querySelector("[name=account]")) setOffline(false);
    };
    const offer = (e: Event) => {
      e.preventDefault();
      setInstall(e as Install);
    };
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("offline", online);
    window.addEventListener("online", online);
    window.addEventListener("appinstalled", () => setInstall(undefined));
    void run(async () => {
      try {
        setUser(await api<User>("/auth/me"));
      } catch (e) {
        if ((e as Error).message === "Jelentkezz be újra.") return;
        throw e;
      }
      await load();
    });
  }, []);
  useEffect(() => {
    let alive = true;
    if (user && current && !current.closed && current.role !== "VIEWER")
      void identity(user.email).then((key) => {
        if (alive) {
          localStorage.setItem("vault-last", current.id);
          localStorage.setItem("vault-account", key);
        }
      });
    return () => {
      alive = false;
    };
  }, [current, user]);
  useEffect(() => {
    if (!offline) return;
    let active = true;
    const probe = async () => {
      try {
        const r = await fetch("/api/v1/health/live", {
          cache: "no-store",
          signal: AbortSignal.timeout(3000),
        });
        if (!active || !r.ok) return;
        if (
          document.querySelector<HTMLTextAreaElement>("[name=text]")?.value ||
          document.querySelector<HTMLInputElement>("[name=files]")?.files
            ?.length
        )
          return;
        if (!user) {
          const me = await fetch("/api/v1/auth/me", { cache: "no-store" });
          if (!active) return;
          if (me.ok) {
            const account = await me.json();
            if (!active) return;
            setUser(account);
            setError("");
            await load();
          }
        }
        if (active || !user) setOffline(false);
      } catch {
        return;
      }
    };
    const timer = setInterval(() => void probe(), 1800);
    window.addEventListener("online", probe);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("online", probe);
    };
  }, [offline, user]);
  function show(mode: typeof view) {
    setView(mode);
    setError("");
    setNotice("");
    dialog.current?.showModal();
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (k: string) => String(form.get(k) || "").trim();
    void run(async () => {
      if (!user) {
        if (resetToken) {
          await api("/auth/reset", {
            email: value("email"),
            password: form.get("password"),
            token: resetToken,
          });
          resetToken = undefined;
        }
        if (invitation)
          await api("/invitations/accept", {
            token: invitation,
            email: value("email"),
            password: form.get("password"),
          });
        invitation = undefined;
        await api("/auth/login", {
          email: value("email"),
          password: form.get("password"),
        });
        setUser(await api<User>("/auth/me"));
        await load();
      } else if (view === "jar") {
        const jar = await api<Collection>("/collections", {
          title: value("title"),
          ...(value("reveal")
            ? { revealAt: new Date(value("reveal")).getTime() }
            : {}),
          ...(value("start")
            ? { startsAt: new Date(value("start")).getTime() }
            : {}),
          ...(value("end") ? { endsAt: new Date(value("end")).getTime() } : {}),
        });
        dialog.current?.close();
        await load(jar.id);
        setNotice("Elkészült az üveged.");
      } else if (view === "memory") {
        const body = value("body"),
          eventDate = value("eventDate");
        const meta = metadata(form);
        const photos = form
          .getAll("photos")
          .filter((x): x is File => x instanceof File && x.size > 0);
        if (photos.length > 20) throw Error("Legfeljebb 20 fájl csatolható.");
        meta.mediaIds = [];
        if (offline) {
          if (!body && !meta.title && !photos.length)
            throw Error("Írj néhány szót az emlékről.");
          await enqueue({
            account: user.email,
            collection: active,
            entry: { body, eventDate, meta, id: crypto.randomUUID() },
            files: photos,
          });
          setJobs(await list(user.email));
          sessionStorage.removeItem("draft:" + user.email + ":" + active);
          dialog.current?.close();
          setSyncInfo(
            "A készüléken mentve. Kapcsolódáskor feltöltjük. A böngészőadatok törlése elveszítheti a várakozó emlékeket.",
          );
          return;
        }
        abort.current = new AbortController();
        try {
          for (const file of photos) {
            setProgress(
              "Fájl feltöltése: " +
                (meta.mediaIds.length + 1) +
                " / " +
                photos.length,
            );
            let id = uploads.current.get(file);
            if (!id) {
              const response = await upload(
                "/api/v1/collections/" + active + "/media",
                file,
                user.csrf,
                abort.current.signal,
                (p) =>
                  setProgress(
                    "Feltöltés " +
                      (meta.mediaIds!.length + 1) +
                      "/" +
                      photos.length +
                      " · " +
                      p +
                      "%",
                  ),
              );
              if (!response.ok)
                throw Error(
                  response.status === 507
                    ? "Nincs elég szabad tárhely a szerveren."
                    : response.status === 415
                      ? "JPEG, PNG, WebP, MP4 vagy WebM fájlt válassz."
                      : "A feltöltés sikertelen. Ellenőrizd a méretet és próbáld újra.",
                );
              id = String((await response.json()).id);
              await poster(file, id, user.csrf);
              abort.current.signal.throwIfAborted();
              uploads.current.set(file, id);
            }
            meta.mediaIds.push(id);
          }
        } finally {
          setProgress("");
        }
        if (!body && !meta.title && !photos.length)
          throw Error("Írj néhány szót az emlékről.");
        if (
          pending.current?.body !== body ||
          JSON.stringify(pending.current.meta) !== JSON.stringify(meta) ||
          pending.current.eventDate !== eventDate
        )
          pending.current = { body, meta, eventDate, id: crypto.randomUUID() };
        const draft = pending.current;
        await api("/collections/" + active + "/memories", draft, draft.id);
        sessionStorage.removeItem("draft:" + user.email + ":" + active);
        pending.current = undefined;
        dialog.current?.close();
        await load(active);
        setNotice("Emlék elmentve.");
      }
    });
  }
  const alert = error && <p role="alert">{error}</p>;
  const disabled = busy || offline;
  return (
    <>
      <header>
        {brand}
        <div className="actions">
          <Appearance />
          <button
            className="install"
            aria-label="Telepítés"
            title="Telepítés"
            onClick={() => {
              if (install) {
                void install.prompt();
                setInstall(undefined);
              } else show("install");
            }}
          >
            <span aria-hidden="true">↓</span>
            <span className="install-text"> Telepítés</span>
          </button>
          {user && (
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (
                    (await list(user.email)).length &&
                    !confirm(
                      "Feltöltetlen emlékek vannak ezen az eszközön. A Helyi mentések alatt letöltheted őket. Így is kijelentkezel?",
                    )
                  )
                    return;
                  await api("/auth/logout", {});
                  clear();
                })
              }
            >
              Kilépés
            </button>
          )}
        </div>
      </header>
      {offline && (
        <p className="banner" role="status">
          Nincs kapcsolat. A megnyitott üvegbe helyben menthetsz.
        </p>
      )}
      {!user ? (
        <main className="welcome">
          {offline && <OfflineCapture />}
          <section className="poster">
            {art}
            <h1>
              Minden apró
              <br />
              pillanat számít.
            </h1>
            <p>Gyűjtsd össze a boldog emlékeidet.</p>
          </section>
          <section className="login">
            <div className="eyebrow">Saját emléktár</div>
            <h2>Üdv újra!</h2>
            <p>Lépj be az emlékeidhez.</p>
            <form onSubmit={submit}>
              <label>
                E-mail-cím
                <input
                  name="email"
                  autoComplete="username"
                  type="email"
                  placeholder="nev@pelda.hu"
                  required
                />
              </label>
              <label>
                Jelszó
                <input
                  name="password"
                  autoComplete="current-password"
                  type="password"
                  required
                />
              </label>
              {alert}
              <button className="primary" disabled={disabled}>
                {busy
                  ? "Betöltés…"
                  : resetToken
                    ? "Új jelszó mentése és belépés"
                    : invitation
                      ? "Meghívó elfogadása és belépés"
                      : "Belépés →"}
              </button>
            </form>
            <details>
              <summary>Első belépés vagy elfelejtett jelszó?</summary>A projekt
              mappájában Docker esetén futtasd a{" "}
              <code>
                docker compose -f infra/compose.yaml exec api node
                scripts/owner.ts
              </code>{" "}
              parancsot. Helyi Node.js esetén a <code>pnpm owner</code>{" "}
              parancsot használd. Új jelszóhoz írd a végére a{" "}
              <code>--reset</code> kapcsolót.
            </details>
          </section>
        </main>
      ) : (
        <main className="dashboard">
          <details>
            <summary>Profilom</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const name = String(
                  new FormData(e.currentTarget).get("name"),
                ).trim();
                void run(async () => {
                  await api("/profile", { name });
                  setUser({ ...user, name });
                  if (active) await load(active);
                  setNotice("Profil mentve.");
                });
              }}
            >
              <label>
                Megjelenítési név a közös emlékeknél
                <input name="name" defaultValue={user.name} maxLength={60} />
              </label>
              <button>Profil mentése</button>
            </form>
            <details>
              <summary>Fiókbiztonság</summary>
              <button
                disabled={disabled}
                onClick={() =>
                  run(async () => {
                    await api("/auth/revoke", {});
                    setNotice("A többi eszköz kijelentkezett.");
                  })
                }
              >
                Más eszközök kijelentkeztetése
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void run(async () => {
                    await api("/auth/password", {
                      current: f.get("current"),
                      password: f.get("password"),
                    });
                    clear();
                  });
                }}
              >
                <label>
                  Jelenlegi jelszó
                  <input
                    name="current"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </label>
                <label>
                  Új jelszó
                  <input
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    required
                  />
                </label>
                <button disabled={disabled}>
                  Jelszócsere és kijelentkezés
                </button>
              </form>
            </details>
            <button
              onClick={() =>
                run(async () => {
                  if (
                    !confirm(
                      "Engedélyezed a böngésző külső értesítési szolgáltatását? A jelzés nem tartalmaz emléket.",
                    )
                  )
                    return;
                  if (
                    !("PushManager" in window) ||
                    (await Notification.requestPermission()) !== "granted"
                  )
                    throw Error(
                      "Az alkalmazáson belüli emlékeztető továbbra is használható.",
                    );
                  const { key } = await api<{ key: string }>("/push/key");
                  const manager = (await navigator.serviceWorker.ready)
                    .pushManager;
                  const sub =
                    (await manager.getSubscription()) ||
                    (await manager.subscribe({
                      userVisibleOnly: true,
                      applicationServerKey: key,
                    }));
                  await api("/push", sub.toJSON());
                  setNotice("Értesítések engedélyezve.");
                })
              }
            >
              Böngészős értesítések engedélyezése
            </button>
            <button
              onClick={() =>
                run(async () => {
                  const sub = await (
                    await navigator.serviceWorker.ready
                  ).pushManager.getSubscription();
                  if (sub) {
                    await api(
                      "/push",
                      { endpoint: sub.endpoint },
                      undefined,
                      "DELETE",
                    );
                    await sub.unsubscribe();
                  }
                  setNotice("Értesítések kikapcsolva.");
                })
              }
            >
              Értesítések kikapcsolása
            </button>
          </details>
          {syncInfo && <p role="status">{syncInfo}</p>}
          <Outbox jobs={jobs} jars={jars} refresh={replay} />
          <nav aria-label="Gyűjtemények">
            <button disabled={disabled} onClick={replay}>
              Szinkronizálás
            </button>
            <label>
              Gyűjtemény
              <select
                disabled={disabled}
                value={active}
                onChange={(e) => {
                  const id = e.target.value;
                  void run(() => select(id));
                }}
              >
                {jars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={disabled}
              onClick={() =>
                run(async () => {
                  setJarTrash(await api<Collection[]>("/collections/trash"));
                  setTrash(await api<Memory[]>("/trash"));
                  show("trash");
                })
              }
            >
              Lomtár
            </button>
            {user.role === "OWNER" && (
              <button disabled={disabled} onClick={() => show("jar")}>
                ＋ Új üveg
              </button>
            )}
          </nav>
          {!dialog.current?.open && alert}
          {current ? (
            <>
              <section
                className="hero"
                style={{ borderBottomColor: current.color }}
              >
                <div>
                  <div className="eyebrow">
                    {current.type === "JAR"
                      ? current.locked
                        ? "Lezárt üveg"
                        : current.closed
                          ? "Gyűjtés lezárva"
                          : "Nyitott boldogságüveg"
                      : "Csak neked"}
                  </div>
                  <h1>{current.title}</h1>
                  {current.description && <p>{current.description}</p>}
                  <p className="totals">
                    {current.total} emlék
                    {current.role === "EDITOR"
                      ? " · Szerkesztő"
                      : current.role === "VIEWER"
                        ? " · Megtekintő"
                        : ""}
                  </p>
                  {current.locked && current.revealAt ? (
                    <p>
                      Felbontás:{" "}
                      {new Date(current.revealAt).toLocaleString("hu-HU")}{" "}
                      <button onClick={() => run(() => load(active))}>
                        Frissítés
                      </button>
                    </p>
                  ) : null}
                  <button
                    className="primary"
                    disabled={
                      busy || !!current.closed || current.role === "VIEWER"
                    }
                    onClick={() =>
                      run(async () => {
                        setDraftText(
                          sessionStorage.getItem(
                            "draft:" + user.email + ":" + active,
                          ) ??
                            (offline || current.role !== "OWNER"
                              ? ""
                              : (
                                  await api<{ body: string }>(
                                    "/collections/" + active + "/draft",
                                  )
                                ).body),
                        );
                        show("memory");
                      })
                    }
                  >
                    ＋ Új emlék
                  </button>
                </div>
                {current.cover ? (
                  <img
                    className="art cover"
                    src={"/api/v1/media/" + current.cover + "/thumbnail"}
                    alt=""
                  />
                ) : (
                  <Jar
                    total={current.total}
                    color={current.color ?? "#306455"}
                    locked={!!current.locked}
                  />
                )}
              </section>
              <div role="status">{notice}</div>
              {storage && !storage.verified && (
                <p role="alert">
                  Az elmúlt 36 órából nincs ellenőrzött mentés.
                </p>
              )}
              {storage?.low && (
                <p role="alert">
                  A tárhely legalább 80%-a megtelt. Ellenőrizd a szerver szabad
                  helyét.
                </p>
              )}
              <div className="tools" key={active}>
                <Reminders api={api} id={active} />
                {current.role === "OWNER" && (
                  <>
                    {current.type === "JAR" && (
                      <details
                        key={active}
                        onToggle={(e) => {
                          if (e.currentTarget.open)
                            void run(async () =>
                              setMembers(
                                await api(
                                  "/collections/" + active + "/members",
                                ),
                              ),
                            );
                        }}
                      >
                        <summary>Megosztás és tagok</summary>
                        <p>
                          A link 48 óráig érvényes, és egyetlen fiókhoz
                          használható. Csak a meghívottnak küldd el.
                        </p>
                        {["VIEWER", "EDITOR"].map((role) => (
                          <button
                            key={role}
                            disabled={disabled}
                            onClick={() =>
                              run(async () => {
                                const path =
                                  "/collections/" + active + "/members";
                                const result = await api<{ token: string }>(
                                  path,
                                  { role },
                                );
                                setLink(
                                  location.origin + "/#invite=" + result.token,
                                );
                                setMembers(await api(path));
                              })
                            }
                          >
                            {role === "VIEWER"
                              ? "Megtekintő meghívása"
                              : "Szerkesztő meghívása"}
                          </button>
                        ))}
                        {link && (
                          <label>
                            {link.includes("#reset=")
                              ? "Jelszó-visszaállítási link · 1 óráig él"
                              : "Meghívólink"}
                            <input
                              readOnly
                              value={link}
                              onFocus={(e) => e.target.select()}
                            />
                            <button
                              onClick={() =>
                                run(async () => {
                                  await navigator.clipboard.writeText(link);
                                  setNotice("Link másolva.");
                                })
                              }
                            >
                              Link másolása
                            </button>
                          </label>
                        )}
                        {members.map((m) => (
                          <p key={m.id}>
                            {m.label} ·{" "}
                            {m.label !== "Függő meghívás" && (
                              <>
                                <button
                                  disabled={disabled}
                                  onClick={() =>
                                    run(async () => {
                                      const path =
                                        "/collections/" + active + "/members";
                                      await api(path + "/" + m.id + "/role", {
                                        role:
                                          m.role === "VIEWER"
                                            ? "EDITOR"
                                            : "VIEWER",
                                      });
                                      setMembers(await api(path));
                                    })
                                  }
                                >
                                  {m.role === "VIEWER"
                                    ? "Legyen szerkesztő"
                                    : "Legyen megtekintő"}
                                </button>
                                <button
                                  disabled={disabled}
                                  onClick={() =>
                                    run(async () => {
                                      const result = await api<{
                                        token: string;
                                      }>(
                                        "/collections/" +
                                          active +
                                          "/members/" +
                                          m.id +
                                          "/reset",
                                        {},
                                      );
                                      setLink(
                                        location.origin +
                                          "/#reset=" +
                                          result.token,
                                      );
                                    })
                                  }
                                >
                                  Jelszó-visszaállítás
                                </button>
                              </>
                            )}
                            {m.role === "VIEWER" ? "Megtekintő" : "Szerkesztő"}{" "}
                            <button
                              disabled={disabled}
                              onClick={() =>
                                run(async () => {
                                  const path =
                                    "/collections/" + active + "/members";
                                  await api(
                                    path + "/" + m.id,
                                    {},
                                    undefined,
                                    "DELETE",
                                  );
                                  setLink("");
                                  setMembers(await api(path));
                                })
                              }
                            >
                              Visszavonás
                            </button>
                          </p>
                        ))}
                      </details>
                    )}

                    <details>
                      <summary>Adatkezelés</summary>
                      {storage && (
                        <p>
                          Szabad tárhely:{" "}
                          {storage.freeMiB.toLocaleString("hu-HU")} MiB ·
                          Mentés:{" "}
                          {storage.verified
                            ? "ellenőrizve"
                            : "ellenőrzés szükséges"}
                        </p>
                      )}
                      {!current.archived && (
                        <form
                          key={active}
                          className="filters"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            void run(async () => {
                              await api(
                                "/collections/" + active,
                                Object.fromEntries(f),
                                undefined,
                                "PATCH",
                              );
                              await load(active);
                              setNotice("A gyűjtemény frissült.");
                            });
                          }}
                        >
                          <label>
                            Gyűjtemény neve
                            <input
                              name="title"
                              defaultValue={current.title}
                              required
                              maxLength={80}
                            />
                          </label>
                          <label>
                            Leírás
                            <input
                              name="description"
                              defaultValue={current.description}
                              maxLength={1000}
                            />
                          </label>
                          <label>
                            Szín
                            <input
                              type="color"
                              name="color"
                              defaultValue={current.color}
                            />
                          </label>
                          <button disabled={disabled}>Adatok mentése</button>
                        </form>
                      )}
                      {current.type === "JAR" && (
                        <div className="actions">
                          {!current.archived ? (
                            <button
                              disabled={disabled}
                              onClick={() => {
                                if (
                                  confirm(
                                    "Az archiválás végleg írásvédetté teszi az üveget. Folytatod?",
                                  )
                                )
                                  void run(async () => {
                                    await api(
                                      "/collections/" + active + "/archive",
                                      {
                                        confirm: true,
                                      },
                                    );
                                    await load(active);
                                  });
                              }}
                            >
                              Archiválás
                            </button>
                          ) : (
                            <span>Archiválva</span>
                          )}
                          <button
                            disabled={disabled}
                            onClick={() => {
                              if (
                                confirm(
                                  "Az egész üveg a lomtárba kerül, majd 30 nap után végleg törlődik. Folytatod?",
                                )
                              )
                                void run(async () => {
                                  await api(
                                    "/collections/" + active + "/delete",
                                    {
                                      confirm: true,
                                    },
                                  );
                                  setPage({ items: [], next: null });
                                  await load();
                                });
                            }}
                          >
                            Üveg törlése
                          </button>
                        </div>
                      )}
                      <label>
                        ZIP-import új privát üvegbe (64 MiB)
                        <input
                          type="file"
                          accept=".zip"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            void run(async () => {
                              const send = async (path: string) => {
                                const r = await fetch("/api/v1/import" + path, {
                                  method: "POST",
                                  body: file,
                                  headers: {
                                    "content-type": "application/zip",
                                    "x-csrf-token": user.csrf,
                                  },
                                });
                                if (!r.ok)
                                  throw Error(
                                    "Hibás vagy túl nagy archívum. Ellenőrizd az exportot.",
                                  );
                                return r.json();
                              };
                              const info = await send("");
                              if (
                                confirm(
                                  info.count +
                                    " emlék és " +
                                    info.media +
                                    " fájl másolása egy új üvegbe? Az ismételt import másolatokat hoz létre.",
                                )
                              ) {
                                const result = await send(
                                  "?commit=" + info.digest,
                                );
                                await load(result.collection);
                                setNotice("Importálás kész.");
                              }
                            });
                          }}
                        />
                      </label>
                      <a href="/api/v1/export.zip" download>
                        Olvasható emlékek exportálása ZIP-be
                      </a>
                      <p>
                        A lezárt és törölt emlékek kimaradnak. Az eredeti képek
                        helyadatokat tartalmazhatnak.
                      </p>
                      {current.type === "JAR" &&
                        !current.archived &&
                        !current.revealAt && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const revealAt = new Date(
                                String(
                                  new FormData(e.currentTarget).get("date"),
                                ),
                              ).getTime();
                              if (
                                confirm(
                                  "A már mentett emlékek, fotók és a lomtár is rejtve maradnak a felbontásig. A dátum nem hozható előre. A korábbi letöltések megmaradnak. Biztosan lezárod?",
                                )
                              )
                                void run(async () => {
                                  await api(
                                    "/collections/" + active + "/seal",
                                    {
                                      confirm: true,
                                      revealAt,
                                    },
                                  );
                                  setPage({ items: [], next: null });
                                  setTrash([]);
                                  await load(active);
                                });
                            }}
                          >
                            <label>
                              Felbontás ideje
                              <input
                                type="datetime-local"
                                name="date"
                                required
                              />
                            </label>
                            <button disabled={disabled}>Üveg lezárása</button>
                          </form>
                        )}
                    </details>
                  </>
                )}
                {current.type === "JAR" && (
                  <details>
                    <summary>Hetek emlékkel: {weeks.length}</summary>
                    {weeks.map((x) => x.week).join(" · ")}
                  </details>
                )}
                {current.revealAt && !current.locked ? (
                  <button disabled={disabled} onClick={() => run(reveal)}>
                    Következő cetli
                  </button>
                ) : null}
                <Wrapped
                  key={active + ":" + current.locked + ":" + current.total}
                  collection={active}
                  load={api}
                />
              </div>
              <div className="explore">
                {[
                  ["favorites", "Kedvencek"],
                  ["anniversary", "Ezen a napon"],
                  ["random", "Lepj meg!"],
                  ["map", "Térkép"],
                ].map(([mode, label]) => (
                  <button
                    key={mode}
                    disabled={disabled}
                    aria-pressed={filter === "mode=" + mode}
                    onClick={() => run(() => browse("mode=" + mode))}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {new URLSearchParams(filter).get("mode") === "map" && (
                <Places
                  items={page.items}
                  open={(m) => {
                    setDetail(m);
                    show("detail");
                  }}
                />
              )}
              <form
                className="filters"
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = new URLSearchParams();
                  new FormData(e.currentTarget).forEach((v, k) => {
                    if (String(v).trim()) q.set(k, String(v).trim());
                  });
                  void run(() => browse(q.toString()));
                }}
              >
                <label>
                  Keresés
                  <Suggest name="q" field="title" max={120} />
                </label>
                <details className="advanced">
                  <summary>További szűrők</summary>
                  <div>
                    <label>
                      Ettől
                      <input name="from" type="date" />
                    </label>
                    <label>
                      Eddig
                      <input name="to" type="date" />
                    </label>
                    <label>
                      Hol?
                      <select name="collection">
                        <option value="">Mindenhol</option>
                        {jars.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="extraFilter">
                      Személy
                      <Suggest name="person" field="people" max={100} />
                    </label>
                    <label className="extraFilter">
                      Címke
                      <Suggest name="tag" field="tags" max={100} />
                    </label>
                    <label className="extraFilter">
                      Helyszín
                      <Suggest name="place" field="place" max={200} />
                    </label>
                    <label>
                      Tartalom
                      <select name="mode">
                        <option value="">Minden típus</option>
                        <option value="photos">Fotó</option>
                        <option value="videos">Videó</option>
                        <option value="map">Térkép</option>
                        <option value="music">Zene</option>
                        <option value="favorites">Kedvencek</option>
                      </select>
                    </label>
                  </div>
                </details>
                <button disabled={disabled}>Idővonal és keresés</button>
                {filter !== undefined && (
                  <button
                    type="reset"
                    disabled={disabled}
                    onClick={() => run(() => select(active))}
                  >
                    Vissza
                  </button>
                )}
              </form>
              <div className="heading">
                <h2>
                  {filter === undefined ? (
                    <>
                      Emlékek <small>{current.total}</small>
                    </>
                  ) : filter ? (
                    <>
                      Találatok <small>{page.total ?? page.items.length}</small>
                    </>
                  ) : (
                    "Idővonal"
                  )}
                </h2>
                {busy && "Betöltés…"}
              </div>
              {page.items.length === 0 ? (
                <p className="empty">
                  {filter
                    ? "Nincs találat."
                    : current.locked
                      ? "A cetlik a felbontásig rejtve maradnak."
                      : "Itt még nincsenek emlékek. Mi okozott ma örömet?"}
                </p>
              ) : (
                <div className="grid">
                  {page.items.map((m, i) => (
                    <Fragment key={m.id}>
                      {filter !== undefined &&
                        m.eventDate.slice(0, 7) !==
                          page.items[i - 1]?.eventDate.slice(0, 7) && (
                          <h3>
                            {new Date(
                              m.eventDate + "T12:00:00",
                            ).toLocaleDateString("hu-HU", {
                              year: "numeric",
                              month: "long",
                            })}
                          </h3>
                        )}
                      <button
                        className={
                          m.meta?.mediaIds?.length ? "instant" : "note"
                        }
                        key={m.id}
                        disabled={busy}
                        onClick={() => {
                          setDetail(m);
                          show("detail");
                        }}
                      >
                        <time>
                          {m.favorite ? "★ " : ""}
                          {date(m.eventDate)}
                        </time>
                        {m.source && <small>{m.source}</small>}
                        {m.meta?.mediaIds?.[0] && (
                          <img
                            loading="lazy"
                            width="100%"
                            alt="Csatolt fénykép"
                            src={
                              "/api/v1/media/" +
                              m.meta.mediaIds[0] +
                              "/thumbnail"
                            }
                          />
                        )}
                        <span>
                          <strong>
                            <Highlight
                              text={m.meta?.title || ""}
                              filter={filter}
                            />
                          </strong>
                          {m.meta?.title && <br />}
                          <Highlight text={m.body} filter={filter} />
                        </span>
                      </button>
                    </Fragment>
                  ))}
                </div>
              )}
              {page.next && (
                <button
                  disabled={disabled}
                  onClick={() =>
                    run(() =>
                      filter !== undefined
                        ? browse(filter, true)
                        : select(active, true),
                    )
                  }
                >
                  További emlékek
                </button>
              )}
            </>
          ) : (
            <>
              {user.role === "GUEST" && <p>Nincs elérhető közös üveg.</p>}
              <button disabled={disabled} onClick={() => run(() => load())}>
                {busy ? "Betöltés…" : "Újrapróbálás"}
              </button>
            </>
          )}
        </main>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="modal"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          setError("");
          setDetail(undefined);
          pending.current = undefined;
          uploads.current.clear();
          dialog.current?.querySelector("form")?.reset();
        }}
      >
        <div className="heading">
          <h2 id="modal">
            {
              {
                jar: "Új boldogságüveg",
                memory: "Új emlék",
                detail: "Emlék",
                trash: "Lomtár",
                install: "Telepítés",
              }[view]
            }
          </h2>
          <button
            aria-label="Bezárás"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </div>
        {view === "install" ? (
          <p>
            iPhone-on nyisd meg a Safarit, majd válaszd a Megosztás →
            Főképernyőhöz adás lehetőséget. Androidon a Chrome menüjében keresd
            az Alkalmazás telepítése vagy Hozzáadás a kezdőképernyőhöz pontot.
            Telefonon biztonságos HTTPS-kapcsolat szükséges.
          </p>
        ) : view === "trash" ? (
          <>
            {alert}
            {jarTrash.map((j) => (
              <p key={j.id}>
                {j.title}{" "}
                <button
                  disabled={disabled}
                  onClick={() =>
                    run(async () => {
                      await api("/collections/" + j.id + "/restore", {
                        confirm: true,
                      });
                      dialog.current?.close();
                      await load(j.id);
                    })
                  }
                >
                  Üveg visszaállítása
                </button>
              </p>
            ))}
            {!jarTrash.length && !trash.length && <p>A lomtár üres.</p>}
            {trash.map((m) => (
              <article key={m.id}>
                <p>{m.body}</p>
                <button
                  disabled={disabled}
                  onClick={() =>
                    run(async () => {
                      await api("/memories/" + m.id + "/restore", {
                        version: m.version,
                      });
                      setTrash(trash.filter((x) => x.id !== m.id));
                      await load(active);
                    })
                  }
                >
                  Visszaállítás
                </button>
              </article>
            ))}
          </>
        ) : view === "detail" && detail ? (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void run(async () => {
                  await api(
                    "/memories/" + detail.id,
                    {
                      version: detail.version,
                      body: f.get("body"),
                      meta: {
                        ...metadata(f),
                        mediaIds: detail.meta?.mediaIds || [],
                      },
                      eventDate: f.get("eventDate"),
                    },
                    undefined,
                    "PATCH",
                  );
                  dialog.current?.close();
                  await load(active);
                });
              }}
            >
              <p>{detail.authorLabel}</p>
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  run(async () => {
                    await api("/memories/" + detail.id + "/favorite", {
                      value: !detail.favorite,
                    });
                    setDetail({ ...detail, favorite: detail.favorite ? 0 : 1 });
                    if (filter !== undefined) await browse(filter);
                    else await select(active);
                  })
                }
              >
                {detail.favorite
                  ? "★ Kivétel a kedvencekből"
                  : "☆ Kedvencekhez"}
              </button>
              {detail.meta?.people?.map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() =>
                    run(async () => {
                      dialog.current?.close();
                      await browse("person=" + encodeURIComponent(p));
                    })
                  }
                >
                  {p} emlékei
                </button>
              ))}
              {detail.meta?.mediaIds?.map((id) => (
                <div key={id}>
                  <Player id={id} />
                  <a href={"/api/v1/media/" + id + "/content"} download>
                    <img
                      width="100%"
                      src={"/api/v1/media/" + id + "/thumbnail"}
                      alt="Eredeti fotó letöltése"
                    />
                  </a>
                  {user?.role === "OWNER" && (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        run(async () => {
                          await api("/media/" + id + "/cover", {});
                          dialog.current?.close();
                          await load(detail.collection);
                          setNotice("Borítókép beállítva.");
                        })
                      }
                    >
                      Legyen borítókép
                    </button>
                  )}
                </div>
              ))}
              {user?.role === "OWNER" && (
                <details>
                  <summary>Másolás másik gyűjteménybe</summary>
                  {jars
                    .filter((j) => !j.closed && j.id !== detail.collection)
                    .map((j) => (
                      <button
                        type="button"
                        key={j.id}
                        disabled={disabled}
                        onClick={() => {
                          if (
                            confirm(
                              "A mentett emlék másolása ide: " +
                                j.title +
                                (j.locked ? " (lezárt)" : "") +
                                "?",
                            )
                          )
                            void run(async () => {
                              await api("/memories/" + detail.id + "/copy", {
                                id: crypto.randomUUID(),
                                destination: j.id,
                              });
                              dialog.current?.close();
                              await load(j.id);
                              setNotice("Másolat mentve.");
                            });
                        }}
                      >
                        {j.title}
                      </button>
                    ))}
                </details>
              )}
              <fieldset
                disabled={
                  (user?.role === "GUEST" &&
                    (!detail.mine || current?.role !== "EDITOR")) ||
                  detail.mine === 0
                }
              >
                <Fields
                  key={detail.id}
                  collection={detail.collection || active}
                  meta={detail.meta}
                />
                <label>
                  Emlék szövege
                  <textarea
                    name="body"
                    defaultValue={detail.body}
                    rows={6}
                    maxLength={20000}
                  />
                </label>
                <label>
                  Dátum
                  <input
                    type="date"
                    name="eventDate"
                    defaultValue={detail.eventDate}
                    max={today()}
                    required
                  />
                </label>
                {alert}
                <button disabled={disabled} className="primary">
                  Módosítás mentése
                </button>
              </fieldset>
              <button
                type="button"
                disabled={
                  disabled ||
                  (user?.role === "GUEST" &&
                    (!detail.mine || current?.role !== "EDITOR"))
                }
                onClick={() => {
                  if (confirm("Lomtárba helyezed az emléket?"))
                    void run(async () => {
                      await api(
                        "/memories/" + detail.id,
                        { version: detail.version },
                        undefined,
                        "DELETE",
                      );
                      dialog.current?.close();
                      await load(active);
                    });
                }}
              >
                Lomtárba helyezés
              </button>
            </form>
          </>
        ) : (
          <form key={view} onSubmit={submit}>
            {view === "jar" ? (
              <>
                <label>
                  Az üveg neve
                  <input
                    name="title"
                    placeholder="Boldogságüveg 2027"
                    required
                    maxLength={80}
                  />
                </label>
                <label>
                  Gyűjtés kezdete (opcionális)
                  <input type="datetime-local" name="start" />
                </label>
                <label>
                  Gyűjtés vége (opcionális)
                  <input type="datetime-local" name="end" />
                </label>
                <label>
                  Felbontás (opcionális)
                  <input type="datetime-local" name="reveal" />
                </label>
                <p>
                  Felbontási idővel a tartalom addig rejtve marad. Korábbi
                  gyűjtési határ nélkül a felbontás zárja a gyűjtést. Az
                  időpontok a készülék helyi idejében értendők.
                </p>
              </>
            ) : (
              <>
                <p>{current?.title}</p>
                {view === "memory" && dialog.current?.open && (
                  <Fields key={active} collection={active} />
                )}
                <label>
                  Fotók és videók
                  <input
                    name="photos"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                    multiple
                  />
                </label>
                {progress && (
                  <button type="button" onClick={() => abort.current?.abort()}>
                    {progress} · Mégse
                  </button>
                )}
                <label>
                  Mi történt?
                  <textarea
                    rows={6}
                    name="body"
                    maxLength={20000}
                    defaultValue={draftText}
                    onInput={(e) => {
                      if (user)
                        try {
                          sessionStorage.setItem(
                            "draft:" + user.email + ":" + active,
                            e.currentTarget.value,
                          );
                        } catch {
                          setError("A piszkozat helyi mentése sikertelen.");
                        }
                    }}
                    placeholder="Egy pillanat, amit szeretnék megőrizni…"
                  />
                </label>
                {user?.role === "OWNER" && (
                  <label>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={(e) => {
                        const body = new FormData(e.currentTarget.form!).get(
                          "body",
                        );
                        void run(async () => {
                          await api("/collections/" + active + "/draft", {
                            body,
                          });
                          dialog.current?.close();
                          setNotice("A szöveges piszkozat mentve.");
                        });
                      }}
                    >
                      Csak a szöveg mentése piszkozatként
                    </button>
                  </label>
                )}
                <label>
                  Az emlék napja
                  <input
                    type="date"
                    name="eventDate"
                    required
                    defaultValue={today()}
                    max={today()}
                  />
                </label>
              </>
            )}
            {alert}
            <button
              disabled={busy || (offline && view !== "memory")}
              className="primary"
            >
              {busy
                ? "Mentés…"
                : view === "jar"
                  ? "Üveg létrehozása"
                  : "Emlék mentése"}
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
