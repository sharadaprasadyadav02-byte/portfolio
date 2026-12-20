import { useMemo, useState } from "react";

/*
 * Isometric, animated map of the live video system I built.
 * Public-safe: generic component names only (no hosts, ports, repos or people).
 */

const COMP = {
  dash: {
    name: "Web dashboard",
    short: "Web dashboard",
    color: "--sm-ui",
    job: "The fleet operator picks a vehicle and a camera, and starts live video or the intercom.",
    tech: ["React", "JavaScript"],
  },
  player: {
    name: "Video player",
    short: "Video player",
    color: "--sm-ctrl",
    job: "Plays each camera in the browser with low delay, and shows clear states like offline or busy.",
    tech: ["LL-HLS", "WebRTC"],
  },
  signal: {
    name: "Signalling server",
    short: "Signalling server",
    color: "--sm-ctrl",
    job: "Keeps a TCP connection to every vehicle, sends start and stop commands, and decides who may watch a vehicle at a time.",
    tech: ["Java", "Spring Boot", "Netty"],
  },
  media: {
    name: "Media server (built by me)",
    short: "Media server",
    color: "--sm-audio",
    job: "Accepts the vehicle's media connection, finds the video and audio packets, joins split frames, fixes timestamps and publishes clean streams. Also runs the two-way intercom bridge.",
    tech: ["Java", "Netty", "Docker", "AWS"],
  },
  router: {
    name: "Stream router (MediaMTX)",
    short: "MediaMTX",
    color: "--sm-video",
    job: "Receives one stream per camera and serves it to many browsers as LL-HLS or WebRTC.",
    tech: ["MediaMTX", "LL-HLS", "WebRTC"],
  },
  vehicle: {
    name: "Vehicle camera (DVR)",
    short: "Vehicle camera",
    color: "--sm-vehicle",
    job: "Sends H.264 video and audio over 4G when the server asks for it.",
    tech: ["4G", "H.264"],
  },
};

const BOX = {
  dash: { x: 120, y: 105, z: 520 },
  player: { x: 500, y: 105, z: 520 },
  signal: { x: 100, y: 105, z: 260 },
  media: { x: 320, y: 105, z: 260 },
  router: { x: 530, y: 105, z: 260 },
  vehicle: { x: 320, y: 105, z: 0 },
};

const FLOORS = [
  { z: 520, label: "Browser" },
  { z: 260, label: "Cloud (AWS)" },
  { z: 0, label: "Vehicle (4G)" },
];

const KIND = { ctrl: "--sm-ctrl", video: "--sm-video", audio: "--sm-audio", ui: "--sm-ui" };

const FLOWS = {
  live: {
    label: "Live video",
    hops: [
      { a: "dash", b: "player", k: "ui", t: "Operator opens live view for a camera." },
      { a: "player", b: "signal", k: "ctrl", t: "The player asks the backend to start the stream." },
      { a: "signal", b: "vehicle", k: "ctrl", t: "The backend sends a start-video command to the vehicle." },
      { a: "vehicle", b: "media", k: "video", t: "The vehicle opens a media connection and streams video packets." },
      { a: "media", b: "router", k: "video", t: "The media server rebuilds frames and publishes one clean stream." },
      { a: "router", b: "player", k: "video", t: "The browser plays it with LL-HLS, in a few seconds." },
    ],
  },
  talk: {
    label: "Two-way intercom",
    hops: [
      { a: "dash", b: "signal", k: "ctrl", t: "Operator presses Talk on the dashboard." },
      { a: "signal", b: "vehicle", k: "ctrl", t: "The backend pauses live video and opens the audio channel." },
      { a: "vehicle", b: "media", k: "audio", t: "The driver's voice goes up to the media server." },
      { a: "media", b: "router", k: "audio", t: "Noise is removed and the audio is published." },
      { a: "router", b: "dash", k: "audio", t: "The operator hears the driver in the browser." },
      { a: "media", b: "vehicle", k: "audio", t: "The operator's voice goes back down to the vehicle speaker." },
    ],
  },
};

const BW = 140;
const BD = 90;
const BH = 38;
const W = 640;
const D = 210;
const T = 12;

const iso = (x, y, z) => [(x - y) * 0.866, (x + y) * 0.5 - z];
const pts = (a) => a.map((p) => p.join(",")).join(" ");
const v = (name) => `var(${name})`;

function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export default function SystemMap() {
  const [mode, setMode] = useState("live");
  const [selected, setSelected] = useState("media");
  const reduce = useMemo(prefersReducedMotion, []);
  const hops = FLOWS[mode].hops;
  const used = new Set(hops.flatMap((h) => [h.a, h.b]));

  const pairCount = {};
  const edges = hops.map((h, i) => {
    const A = BOX[h.a];
    const B = BOX[h.b];
    const key = [h.a, h.b].sort().join("-");
    pairCount[key] = (pairCount[key] || 0) + 1;
    const off = (pairCount[key] - 1) * 34;
    const p1 = iso(A.x, A.y, A.z + BH);
    const p2 = iso(B.x, B.y, B.z + BH);
    const mx = (p1[0] + p2[0]) / 2 + off;
    const my = (p1[1] + p2[1]) / 2 - 50 - off * 0.5;
    return {
      id: `sm-edge-${mode}-${i}`,
      d: `M${p1[0]},${p1[1]} Q${mx},${my} ${p2[0]},${p2[1]}`,
      color: v(KIND[h.k]),
      dashed: h.k === "ctrl",
      badge: { x: 0.25 * p1[0] + 0.5 * mx + 0.25 * p2[0], y: 0.25 * p1[1] + 0.5 * my + 0.25 * p2[1] },
      n: i + 1,
      dur: 2.2 + (i % 3) * 0.35,
      begin: i * 0.25,
    };
  });

  const comp = COMP[selected];

  const select = (k) => setSelected(k);
  const onKey = (k) => (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      select(k);
    }
  };

  return (
    <section className="section" id="system-map">
      <div className="section-heading">
        <p className="eyebrow">How I built it</p>
        <h2>Live video from a moving vehicle to the browser</h2>
        <p className="section-intro">
          A real-time video and two-way intercom system for fleet vehicles. I designed and built the media server, took it
          through testing and production, and set up its monitoring. Pick a flow and click any block.
        </p>
      </div>

      <div className="sm-modes" role="group" aria-label="Flow to show">
        {Object.entries(FLOWS).map(([key, f]) => (
          <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="sm-grid">
        <div className="sm-map">
          <svg viewBox="-330 -590 920 1050" role="img" aria-label={`Isometric map of the ${FLOWS[mode].label.toLowerCase()} flow`}>
            {[...FLOORS].reverse().map((f) => {
              const z = f.z;
              const a = iso(0, 0, z);
              const b = iso(W, 0, z);
              const c = iso(W, D, z);
              const d = iso(0, D, z);
              const c2 = iso(W, D, z - T);
              const d2 = iso(0, D, z - T);
              const b2 = iso(W, 0, z - T);
              const lp = iso(0, D, z - T);
              return (
                <g key={f.label}>
                  <polygon points={pts([d, c, c2, d2])} fill="var(--sm-slab-side)" />
                  <polygon points={pts([c, b, b2, c2])} fill="var(--sm-slab-side-2)" />
                  <polygon points={pts([a, b, c, d])} fill="var(--sm-slab-top)" stroke="var(--border)" strokeWidth="1" />
                  <text x={lp[0] - 10} y={lp[1] + 6} textAnchor="end" className="sm-floor-label">
                    {f.label}
                  </text>
                  {Object.keys(BOX)
                    .filter((k) => BOX[k].z === z)
                    .map((k) => {
                      const B = BOX[k];
                      const col = v(COMP[k].color);
                      const x0 = B.x - BW / 2;
                      const y0 = B.y - BD / 2;
                      const z0 = B.z;
                      const z1 = B.z + BH;
                      const top = [iso(x0, y0, z1), iso(x0 + BW, y0, z1), iso(x0 + BW, y0 + BD, z1), iso(x0, y0 + BD, z1)];
                      const left = [iso(x0, y0 + BD, z1), iso(x0 + BW, y0 + BD, z1), iso(x0 + BW, y0 + BD, z0), iso(x0, y0 + BD, z0)];
                      const right = [iso(x0 + BW, y0, z1), iso(x0 + BW, y0 + BD, z1), iso(x0 + BW, y0 + BD, z0), iso(x0 + BW, y0, z0)];
                      return (
                        <g
                          key={k}
                          className={`sm-box${used.has(k) ? "" : " is-dim"}`}
                          tabIndex={0}
                          role="button"
                          aria-label={COMP[k].name}
                          aria-pressed={selected === k}
                          onClick={() => select(k)}
                          onKeyDown={onKey(k)}
                        >
                          <polygon points={pts(left)} fill={col} fillOpacity="0.6" />
                          <polygon points={pts(right)} fill={col} fillOpacity="0.85" />
                          <polygon points={pts(top)} fill="var(--surface)" stroke={col} strokeWidth={selected === k ? 3.5 : 1.8} />
                        </g>
                      );
                    })}
                </g>
              );
            })}

            {edges.map((e) => (
              <g key={e.id}>
                <path id={e.id} d={e.d} className={`sm-edge${e.dashed ? " is-dashed" : ""}`} stroke={e.color} />
                {!reduce && (
                  <circle r="6" fill={e.color}>
                    <animateMotion dur={`${e.dur}s`} begin={`-${e.begin}s`} repeatCount="indefinite">
                      <mpath href={`#${e.id}`} />
                    </animateMotion>
                  </circle>
                )}
              </g>
            ))}

            {Object.keys(BOX).map((k) => {
              const B = BOX[k];
              const c = iso(B.x, B.y, B.z + BH);
              return (
                <text key={k} x={c[0]} y={c[1] + 6} textAnchor="middle" className="sm-box-label" opacity={used.has(k) ? 1 : 0.35}>
                  {COMP[k].short}
                </text>
              );
            })}

            {edges.map((e) => (
              <g key={`${e.id}-badge`} pointerEvents="none">
                <circle cx={e.badge.x} cy={e.badge.y} r="14" fill={e.color} />
                <text x={e.badge.x} y={e.badge.y + 5} textAnchor="middle" className="sm-badge-text">
                  {e.n}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="sm-side">
          <div className="sm-card">
            <p className="eyebrow">Step by step</p>
            <ol className="sm-steps">
              {hops.map((h, i) => (
                <li key={i}>
                  <span className="sm-num" style={{ background: v(KIND[h.k]) }}>
                    {i + 1}
                  </span>
                  <span>{h.t}</span>
                </li>
              ))}
            </ol>
            <div className="sm-legend">
              <span>
                <svg width="26" height="8" aria-hidden="true">
                  <line x1="0" y1="4" x2="26" y2="4" stroke="var(--sm-ctrl)" strokeWidth="2.4" strokeDasharray="7 5" />
                </svg>
                command
              </span>
              <span>
                <svg width="26" height="8" aria-hidden="true">
                  <line x1="0" y1="4" x2="26" y2="4" stroke="var(--sm-video)" strokeWidth="2.4" />
                </svg>
                video
              </span>
              <span>
                <svg width="26" height="8" aria-hidden="true">
                  <line x1="0" y1="4" x2="26" y2="4" stroke="var(--sm-audio)" strokeWidth="2.4" />
                </svg>
                audio
              </span>
            </div>
          </div>

          <div className="sm-card" aria-live="polite">
            <h3 className="sm-comp-title">
              <span className="sm-dot" style={{ background: v(comp.color) }} />
              {comp.name}
            </h3>
            <p>{comp.job}</p>
            <div className="tag-list">
              {comp.tech.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
