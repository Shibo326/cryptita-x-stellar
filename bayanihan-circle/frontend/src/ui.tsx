import { useEffect, useRef, useState } from "react";
import { explorerTx, stroopsToXlm, type Circle } from "./sorobanClient";
import { nameOf, personas, REDUCED_MOTION, type Persona } from "./demo";
import { t } from "./i18n";

/* ---------- shared helpers ---------- */
export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
export const colorOf = (a: string) => {
  let h = 0;
  for (let i = 0; i < a.length; i++) h = (h * 31 + a.charCodeAt(i)) % 360;
  return `hsl(${h} 52% 46%)`;
};

/** Material Symbols glyph (font loaded in index.html). */
export const Icon = ({ n, className }: { n: string; className?: string }) => (
  <span className={className ? `mi ${className}` : "mi"} aria-hidden="true">
    {n}
  </span>
);

/**
 * Address of the connected real wallet. App sets it during render so every label
 * below shows "You" for it (render-time on purpose: labels must not lag one frame).
 */
let you: string | null = null;
export const setYou = (a: string | null) => {
  you = a;
};

/** "You" for the connected wallet, the persona name for demo members, else the short address. */
export const nm = (a: string) => (a === you ? t("you") : (nameOf(a) ?? short(a)));
export const firstName = (a: string) => (a === you ? t("you") : (nameOf(a)?.split(" ")[0] ?? ""));
export const initials = (a: string) => {
  if (a === you) return "ME";
  const n = nameOf(a);
  return n
    ? n
        .split(/\s+/)
        .map((w) => w[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : a.slice(1, 3);
};

/* ---------- animation records ---------- */
export const COIN_MS = 700;
export const POT_MS = 900;

export interface Fx {
  id: number;
  cid: number;
  kind: "coin" | "pot";
  addr: string;
  delay: number;
  life: number;
}
export interface Act {
  key: string;
  cid: number;
  kind: "hulog" | "payout";
  who: string;
  amount: bigint;
  hash?: string;
  ledger?: number;
}

/* ---------- ring ---------- */
const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
};
const arcPath = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const s = polar(cx, cy, r, a0);
  const e = polar(cx, cy, r, a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
};

function useCountUp(target: number, delayMs: number) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    if (REDUCED_MOTION) {
      cur.current = target;
      setV(target);
      return;
    }
    const from = cur.current;
    if (from === target) return;
    let raf = 0;
    let t0 = 0;
    const step = (ts: number) => {
      if (!t0) t0 = ts;
      const p = Math.min(1, (ts - t0) / 700);
      const val = from + (target - from) * (1 - Math.pow(1 - p, 3));
      cur.current = val;
      setV(val);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    const timer = setTimeout(() => {
      raf = requestAnimationFrame(step);
    }, delayMs);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [target, delayMs]);
  return v;
}

/** A number that counts up from 0 on first show and eases between later values. */
export function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [v, setV] = useState(REDUCED_MOTION ? value : 0);
  const cur = useRef(REDUCED_MOTION ? value : 0);
  useEffect(() => {
    if (REDUCED_MOTION) {
      cur.current = value;
      setV(value);
      return;
    }
    const from = cur.current;
    if (from === value) return;
    let raf = 0;
    let t0 = 0;
    const step = (ts: number) => {
      if (!t0) t0 = ts;
      const p = Math.min(1, (ts - t0) / 900);
      const next = from + (value - from) * (1 - Math.pow(1 - p, 3));
      cur.current = next;
      setV(next);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{v.toLocaleString("en-US", { maximumFractionDigits: decimals, minimumFractionDigits: 0 })}</>;
}

const Check = ({ paid }: { paid?: boolean }) => (
  <>
    <circle r="10" className={paid ? "tick-bg paid" : "tick-bg"} />
    <path d="M -4.5 0.5 L -1.2 4 L 5 -3.5" className="tick" />
  </>
);

function Confetti({ left, top, delay }: { left: number; top: number; delay: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: 32 }, (_, i) => ({
      x: Math.round((Math.random() - 0.5) * 340),
      y: Math.round(90 + Math.random() * 150),
      r: Math.round(Math.random() * 720 - 360),
      d: Math.round(Math.random() * 250),
      c: ["#f5b83d", "#3ccf91", "#eef1f7", "#ffc75a", "#b4bdd3"][i % 5],
    })),
  );
  return (
    <div className="confetti" style={{ left: `${left}%`, top: `${top}%` }} aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          key={i}
          style={
            {
              "--x": `${p.x}px`,
              "--y": `${p.y}px`,
              "--r": `${p.r}deg`,
              background: p.c,
              animationDelay: `${delay + p.d}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function Ring({ c, fx }: { c: Circle; fx: Fx[] }) {
  const n = c.members.length;
  const size = 400;
  const mid = size / 2;
  const R = 148;
  const step = 360 / n;
  const pot = c.amount * BigInt(n);
  const recipient = c.completed ? null : c.members[c.round];
  const gap = n > 1 ? Math.min(10, step * 0.25) : 0;
  const pos = (m: string) => polar(mid, mid, R, -90 + c.members.indexOf(m) * step);

  const coins = fx.filter((f) => f.kind === "coin" && c.members.includes(f.addr));
  const pots = fx.filter((f) => f.kind === "pot" && c.members.includes(f.addr));
  const coinEnd = coins.length ? Math.max(...coins.map((f) => f.delay)) + COIN_MS : 0;
  const lateOf = (m: string) => {
    const co = coins.find((f) => f.addr === m);
    if (co) return co.delay + COIN_MS;
    const po = pots.find((f) => f.addr === m);
    return po ? po.delay + POT_MS : 0;
  };

  const potXlm = Number(pot) / 1e7;
  const collected = Number(c.amount * BigInt(c.paid.length)) / 1e7;
  const shown = useCountUp(pots.length ? potXlm : collected, coinEnd);
  const shownText = shown.toLocaleString("en-US", { maximumFractionDigits: 2 });

  const recPos = pots[0] ? pos(pots[0].addr) : null;

  return (
    <div className="ring-wrap">
      <svg className="ring" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={t("ringAria")}>
        <circle cx={mid} cy={mid} r={R - 28} className="ring-core" />
        {c.members.map((m, i) => {
          const center = -90 + i * step;
          const received = c.completed || i < c.round;
          const paid = c.paid.includes(m);
          const cls = received ? "seg seg-received" : paid ? "seg seg-paid" : "seg";
          return (
            <path
              key={`seg-${m}`}
              d={arcPath(mid, mid, R, center - step / 2 + gap / 2, center + step / 2 - gap / 2)}
              className={cls}
              style={{ animationDelay: `${lateOf(m) || i * 70}ms` }}
            />
          );
        })}
        {c.members.map((m, i) => {
          const p = polar(mid, mid, R, -90 + i * step);
          const received = c.completed || i < c.round;
          const paid = c.paid.includes(m);
          const isNext = !c.completed && i === c.round;
          const late = lateOf(m);
          const cel = pots.find((f) => f.addr === m);
          return (
            <g key={m} transform={`translate(${p.x} ${p.y})`}>
              <title>{m}</title>
              {isNext && <circle r="34" className="glow" />}
              {cel && <circle r="30" className="gold-burst" style={{ animationDelay: `${cel.delay + POT_MS}ms` }} />}
              <circle r="27" fill={colorOf(m)} className={paid && !received ? "av av-paid" : "av"} />
              <text className="av-text" textAnchor="middle" dy="0.35em">
                {initials(m)}
              </text>
              <text className="av-name" textAnchor="middle" y="44">
                {firstName(m)}
              </text>
              {isNext && (
                <path className="crown" transform="translate(0 -40)" d="M -10 6 L -12 -6 L -4.5 0 L 0 -9 L 4.5 0 L 12 -6 L 10 6 Z" />
              )}
              {received && (
                <g transform="translate(19 -19)" className={late ? "late" : undefined} style={{ animationDelay: `${late}ms` }}>
                  <Check />
                </g>
              )}
              {paid && !received && (
                <g transform="translate(19 -19)" className={late ? "late" : undefined} style={{ animationDelay: `${late}ms` }}>
                  <Check paid />
                </g>
              )}
            </g>
          );
        })}
        <text x={mid} y={mid - 22} textAnchor="middle" className="ring-label">
          {c.completed ? t("completed") : t("ringCollected")}
        </text>
        <text x={mid} y={mid + 14} textAnchor="middle" className="ring-pot">
          {c.completed ? stroopsToXlm(pot) : shownText} XLM
        </text>
        <text x={mid} y={mid + 40} textAnchor="middle" className="ring-sub">
          {recipient ? t("ringOf", { amt: stroopsToXlm(pot), who: nm(recipient) }) : t("ringAll")}
        </text>

        {coins.map((f) => {
          const p = pos(f.addr);
          return (
            <g key={f.id} transform={`translate(${p.x} ${p.y})`}>
              <g
                className="fly"
                style={{ "--dx": `${mid - p.x}px`, "--dy": `${mid - p.y}px`, "--delay": `${f.delay}ms` } as React.CSSProperties}
              >
                <circle r="11" className="coin" />
                <circle r="5" className="coin-inner" />
              </g>
            </g>
          );
        })}
        {pots.map((f) => {
          const p = pos(f.addr);
          return (
            <g key={f.id} transform={`translate(${mid} ${mid})`}>
              <g
                className="fly-pot"
                style={{ "--dx": `${p.x - mid}px`, "--dy": `${p.y - mid}px`, "--delay": `${f.delay}ms` } as React.CSSProperties}
              >
                <circle r="20" className="coin" />
                <text className="coin-text pot-text" textAnchor="middle" dy="0.35em">
                  POT
                </text>
              </g>
            </g>
          );
        })}
      </svg>
      {recPos &&
        pots.map((f) => <Confetti key={f.id} left={(recPos.x / size) * 100} top={(recPos.y / size) * 100} delay={f.delay + POT_MS} />)}
    </div>
  );
}

/* ---------- activity feed ---------- */
export function ActivityFeed({ items }: { items: Act[] }) {
  return (
    <>
      <h3>{t("actTitle")}</h3>
      {items.length === 0 ? (
        <p className="empty">{t("actEmpty")}</p>
      ) : (
        <ul className="feed">
          {items.map((a) => (
            <li key={a.key} className={a.kind === "payout" ? "feed-payout" : undefined}>
              <Icon n={a.kind === "payout" ? "celebration" : "toll"} className="feed-ic" />
              <span>
                {a.kind === "hulog" ? (
                  <>
                    <b title={a.who}>{nm(a.who)}</b> {t("actPaid", { amt: stroopsToXlm(a.amount) })}
                  </>
                ) : (
                  <>
                    {t("actPot", { amt: stroopsToXlm(a.amount) })} <Icon n="east" /> <b title={a.who}>{nm(a.who)}</b>
                  </>
                )}
                {" · "}
                {a.hash ? (
                  <a href={explorerTx(a.hash)} target="_blank" rel="noreferrer">
                    tx <Icon n="arrow_outward" />
                  </a>
                ) : a.ledger ? (
                  <span className="mono">{t("actLedger", { n: a.ledger })}</span>
                ) : (
                  <span className="muted">{t("actSeen")}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ---------- demo stage ---------- */
export function DemoStage(props: {
  balances: Record<string, string>;
  active: string | null;
  hasWallet: boolean;
  onPick: (p: Persona) => void;
  onQuick: () => unknown;
  onAuto: () => unknown;
  quickBusy: boolean;
  autoBusy: boolean;
  canAuto: boolean;
  caption: string | null;
}) {
  return (
    <section className="card stage">
      <div className="stage-head">
        <div>
          <h2>{t("stageTitle")}</h2>
          <span className="muted">
            {t("stageHint")} {props.hasWallet ? t("stageHintWallet") : t("stageHintNoWallet")}
          </span>
        </div>
        <div className="row-actions">
          <button className="btn btn-primary" onClick={props.onQuick} disabled={props.quickBusy || props.autoBusy}>
            {props.quickBusy ? <span className="spinner" aria-hidden="true" /> : <Icon n="bolt" />}
            {props.quickBusy ? t("quickWorking") : t("quickBtn")}
          </button>
          <button className="btn btn-soft" onClick={props.onAuto} disabled={!props.canAuto || props.autoBusy || props.quickBusy}>
            {props.autoBusy ? <span className="spinner" aria-hidden="true" /> : <Icon n="play_arrow" />}
            {props.autoBusy ? t("autoBusyBtn") : t("autoBtn")}
          </button>
        </div>
      </div>
      <div className="persona-strip">
        {personas.map((p) => (
          <button
            key={p.name}
            className={p.address === props.active ? "persona on" : "persona"}
            onClick={() => props.onPick(p)}
            title={p.address}
            aria-pressed={p.address === props.active}
          >
            <span className="p-av" style={{ background: colorOf(p.address) }}>
              {initials(p.address)}
            </span>
            <span className="p-name">{p.name}</span>
            <span className="p-bal">{props.balances[p.address] === "missing" ? t("noAccount") : `${props.balances[p.address] ?? "…"} XLM`}</span>
          </button>
        ))}
      </div>
      {props.caption && (
        <p className="caption" aria-live="polite">
          {props.caption}
        </p>
      )}
    </section>
  );
}
