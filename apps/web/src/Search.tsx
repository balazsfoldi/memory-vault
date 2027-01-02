import { useEffect, useState } from "react";
export function Suggest({
  name,
  field,
  max,
}: {
  name: string;
  field: string;
  max: number;
}) {
  const [value, setValue] = useState(""),
    [options, setOptions] = useState<{ label: string; n: number }[]>([]);
  useEffect(() => {
    const ctrl = new AbortController();
    setOptions([]);
    const timer = setTimeout(async () => {
      if (!value.trim()) return;
      try {
        const r = await fetch(
          "/api/v1/suggest?field=" +
            field +
            "&q=" +
            encodeURIComponent(value.trim().slice(0, 80)),
          { cache: "no-store", signal: ctrl.signal },
        );
        if (r.ok) {
          const list = await r.json();
          if (!ctrl.signal.aborted) setOptions(list);
        }
      } catch {
        return;
      }
    }, 230);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [field, value]);
  return (
    <>
      <input
        name={name}
        type={name === "q" ? "search" : "text"}
        placeholder={name === "q" ? "Minden emlék" : ""}
        maxLength={max}
        autoComplete="off"
        list={"suggest-" + field}
        onChange={(e) => setValue(e.target.value)}
      />
      <datalist id={"suggest-" + field}>
        {options.map((o) => (
          <option key={o.label} value={o.label}>
            {o.n} emlék
          </option>
        ))}
      </datalist>
    </>
  );
}
export function Highlight({
  text,
  filter,
}: {
  text: string;
  filter: string | undefined;
}) {
  const normalize = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const words = normalize(new URLSearchParams(filter).get("q") || "").match(
    /[\p{L}\p{N}]+/gu,
  );
  if (!words) return text;
  const parts = text.split(/([\p{L}\p{N}]+)/gu);
  return parts.map((p, i) =>
    words.some((w) => normalize(p).startsWith(w)) ? (
      <mark key={i}>{p}</mark>
    ) : (
      p
    ),
  );
}
