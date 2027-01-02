import { useId, useState } from "react";
const seasons = ["Tél", "Tavasz", "Nyár", "Ősz"];
export function Appearance() {
  const [theme, setTheme] = useState(
    localStorage.getItem("appearance") || "auto",
  );
  const [season, setSeason] = useState(
    localStorage.getItem("season") || "auto",
  );
  function change(key: string, value: string) {
    localStorage.setItem(key, value);
    applyTheme();
    if (key === "appearance") setTheme(value);
    else setSeason(value);
  }
  return (
    <details className="appearance">
      <summary aria-label="Megjelenés" title="Megjelenés">
        ◐
      </summary>
      <section>
        <label>
          Színmód
          <select
            value={theme}
            onChange={(e) => change("appearance", e.target.value)}
          >
            <option value="auto">Rendszer</option>
            <option value="light">Világos</option>
            <option value="dark">Sötét</option>
          </select>
        </label>
        <label>
          Évszak
          <select
            value={season}
            onChange={(e) => change("season", e.target.value)}
          >
            <option value="auto">Automatikus</option>
            {seasons.map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </section>
    </details>
  );
}
export function applyTheme() {
  const root = document.documentElement;
  const mode = localStorage.getItem("appearance") || "auto";
  root.dataset.theme =
    mode === "auto"
      ? matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : mode;
  const season = localStorage.getItem("season");
  root.dataset.season =
    season && season !== "auto"
      ? season
      : String(Math.floor(((new Date().getMonth() + 1) % 12) / 3));
}
export function Jar({
  total,
  color = "#306455",
  locked = false,
}: {
  total: number;
  color?: string;
  locked?: boolean;
}) {
  const id = useId(),
    notes = Math.min(total, 28);
  const shape =
    "M97 69v14Q69 99 69 121v117Q69 265 98 267h124Q251 265 251 238V121Q251 99 223 83V69Z";
  return (
    <svg
      className="art vessel"
      viewBox="0 0 320 300"
      role="img"
      aria-label={total + " emlék az üvegben"}
    >
      <defs>
        <clipPath id={id + "clip"}>
          <path d={shape} />
        </clipPath>
        <linearGradient id={id + "glass"}>
          <stop stopColor="#b2d8d0" stopOpacity=".78" />
          <stop offset=".18" stopColor="white" stopOpacity=".8" />
          <stop offset=".56" stopColor="#fff" stopOpacity=".24" />
          <stop offset=".9" stopColor="#c0d9cd" stopOpacity=".7" />
          <stop offset="1" stopColor="white" />
        </linearGradient>
        <linearGradient id={id + "cap"}>
          <stop stopColor="#000" stopOpacity=".3" />
          <stop offset=".25" stopColor="#fff" stopOpacity=".37" />
          <stop offset=".72" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".32" />
        </linearGradient>
      </defs>
      <ellipse
        cx="160"
        cy="266"
        rx="112"
        ry="15"
        fill="#334636"
        opacity=".13"
      />
      {[0, 1].map((side) => (
        <g
          key={side}
          transform={side ? "translate(321 12) scale(-1 .97)" : ""}
          fill="var(--leaf)"
        >
          <path
            d="M91 260Q29 209 38 134"
            stroke="var(--leaf)"
            fill="none"
            strokeWidth="2"
          />
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              transform={
                "translate(" +
                (38 + i * i * 1.6) +
                " " +
                (156 + i * 20) +
                ") rotate(" +
                (i % 2 ? 25 : -55) +
                ")"
              }
              d="M0 0Q-16 -23 0 -41Q15 -15 0 0"
              opacity={0.6 + i * 0.08}
            />
          ))}
        </g>
      ))}
      <path
        d={shape}
        fill={"url(#" + id + "glass)"}
        stroke="#638c82"
        strokeWidth="2.4"
      />
      <g clipPath={"url(#" + id + "clip)"}>
        {Array.from({ length: notes }, (_, i) => (
          <g
            key={i}
            className="slip"
            transform={
              "translate(" +
              (103 + ((i * 3) % 4) * 39 + Math.cos(i) * 8) +
              " " +
              (246 - Math.floor(i / 4) * 21 - Math.sin(i) * 6) +
              ") rotate(" +
              (Math.sin(i * 12.3) * 38 - 12) +
              ")"
            }
          >
            <rect
              x="-24"
              y="-13"
              width="50"
              height="28"
              rx="3"
              fill="#273a32"
              opacity=".17"
            />
            <rect
              x="-25"
              y="-15"
              width="50"
              height="28"
              rx="3"
              fill={
                ["#ffc379", "#fff6d8", "#f59b83", "#99c8b6", "#f6d790"][i % 5]
              }
            />
            <path
              d="M-25 -14L0 3L25 -14"
              fill="#fff"
              opacity=".32"
              stroke="#996947"
              strokeWidth="1.1"
            />
          </g>
        ))}
      </g>
      <path
        d="M84 136V213 M92 110Q95 104 108 98"
        fill="none"
        stroke="white"
        strokeWidth="7"
        strokeLinecap="round"
        opacity=".8"
      />
      <rect x="88" y="46" width="144" height="33" rx="9" fill={color} />
      <rect
        x="88"
        y="46"
        width="144"
        height="33"
        rx="9"
        fill={"url(#" + id + "cap)"}
      />
      <path
        d="M93 83Q159 90 227 83M169 88Q217 43 199 84L170 88Q133 49 137 81Z M170 88L193 128M169 88L152 115"
        stroke="#b48141"
        strokeWidth="3"
        fill="none"
      />
      <g transform="translate(160 162) rotate(-5)">
        <rect
          x="-45"
          y="-29"
          width="90"
          height="58"
          rx="9"
          fill="#fff9e9"
          stroke="#d4b68f"
          strokeWidth="1.5"
        />
        {locked ? (
          <path
            d="M-10 -2V-8a10 10 0 0 1 20 0v6M-14 -1h28v18h-28Z"
            stroke={color}
            fill="none"
            strokeWidth="5"
          />
        ) : (
          <path
            d="M0 17C-47 -10 -11 -28 0 -10C11 -28 47 -10 0 17"
            fill="#cf664c"
          />
        )}
      </g>
      {[
        [56, 85],
        [271, 117],
        [246, 32],
        [77, 27],
      ].map(([x, y], i) => (
        <path
          key={i}
          className="sparkle"
          transform={
            "translate(" + x + " " + y + ") scale(" + (i % 2 ? 0.7 : 1) + ")"
          }
          d="M0 -13Q2 -2 10 0Q2 2 0 13Q-2 2 -10 0Q-2 -2 0 -13"
          fill="#bf8137"
        />
      ))}
    </svg>
  );
}
