import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StrKey } from "@stellar/stellar-sdk";
import {
  STROOPS,
  XLM_SAC_ID,
  arg,
  contractId,
  explain,
  explorerContract,
  explorerTx,
  keypairSigner,
  kitSigner,
  networkLabel,
  networkPassphrase,
  read,
  stroopsToXlm,
  walletMessage,
  write,
  xlmToStroops,
  type Circle,
  type Signer,
} from "./sorobanClient";
import { useWallet } from "./wallet";
import { t, useLang } from "./i18n";
import {
  demoAvailable,
  loadIdentity,
  ORGANIZER,
  personaNamed,
  personaOf,
  personas,
  REDUCED_MOTION,
  saveIdentity,
  type Persona,
} from "./demo";
import {
  ActivityFeed,
  COIN_MS,
  CountUp,
  Icon,
  DemoStage,
  POT_MS,
  Ring,
  colorOf,
  initials,
  nm,
  setYou,
  short,
  type Act,
  type Fx,
} from "./ui";

/* ---------- small helpers ---------- */
const byteLen = (s: string) => new TextEncoder().encode(s).length;
const DEMO_MEMBERS = (import.meta.env.VITE_DEMO_MEMBERS ?? "")
  .toString()
  .split(",")
  .map((s: string) => s.trim())
  .filter((s: string) => StrKey.isValidEd25519PublicKey(s));
const errMsg = (e: unknown) => explain(e instanceof Error ? e.message : String(e));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const HORIZON = networkLabel === "MAINNET" ? "https://horizon.stellar.org" : "https://horizon-testnet.stellar.org";

type ToastKind = "busy" | "ok" | "err" | "party";
interface Toast {
  id: number;
  kind: ToastKind;
  msg: string;
  link?: string;
}

/* ---------- app ---------- */
export default function App() {
  const wallet = useWallet();
  const [lang, setLang] = useLang();
  const [mode, setModeState] = useState<string>(loadIdentity);
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [circles, setCircles] = useState<Circle[] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selected, setSelected] = useState<Circle | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [busy, setBusy] = useState(false);
  const [fx, setFx] = useState<Fx[]>([]);
  const [activity, setActivity] = useState<Act[]>([]);
  const [caption, setCaption] = useState<string | null>(null);
  const [quickBusy, setQuickBusy] = useState(false);
  const [autoBusy, setAutoBusy] = useState(false);

  const [name, setName] = useState("");
  const [hulog, setHulog] = useState("10");
  const [members, setMembers] = useState<string[]>(["", ""]);

  const toastId = useRef(0);
  const fxId = useRef(0);
  const selectedIdRef = useRef<number | null>(null);
  selectedIdRef.current = selectedId;
  const prevRef = useRef<Circle | null>(null);
  const seen = useRef(new Set<string>());
  const hashes = useRef(new Map<string, string>());

  /* identity: the connected real wallet (primary) or a demo member acting for the demo */
  setYou(wallet.address);
  const setMode = (m: string) => {
    saveIdentity(m);
    setModeState(m);
  };
  const persona = mode.startsWith("demo:") ? personaNamed(mode.slice(5)) : undefined;
  const address = persona?.address ?? wallet.address;
  const signer = useMemo<Signer | null>(
    () => (persona ? keypairSigner(persona.keypair) : address ? kitSigner(address) : null),
    [persona, address],
  );
  const identityName = address ? (persona?.name ?? short(address)) : null;
  /* only a known, different wallet network counts as wrong; demo bots sign locally so they are never blocked */
  const wrongNetwork =
    !!wallet.address && !!wallet.walletNetworkPassphrase && wallet.walletNetworkPassphrase !== networkPassphrase;
  const signingBlocked = wrongNetwork && !persona;

  /* toasts */
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (kind: ToastKind, msg: string, link?: string) => {
      const id = ++toastId.current;
      setToasts((t) => [...t, { id, kind, msg, link }]);
      if (kind !== "busy") setTimeout(() => dismiss(id), kind === "party" ? 14000 : 8000);
      return id;
    },
    [dismiss],
  );

  /* balances (Horizon) */
  const loadBalances = useCallback(async (addrs: string[]) => {
    await Promise.all(
      [...new Set(addrs)].map(async (a) => {
        try {
          const res = await fetch(`${HORIZON}/accounts/${a}`);
          let v: string;
          if (res.status === 404) v = "missing";
          else {
            const j = (await res.json()) as { balances?: { asset_type: string; balance: string }[] };
            const nat = j.balances?.find((b) => b.asset_type === "native");
            v = nat ? Number(nat.balance).toLocaleString("en-US", { maximumFractionDigits: 2 }) : "0";
          }
          setBalances((b) => ({ ...b, [a]: v }));
        } catch {
          /* keep the previous value */
        }
      }),
    );
  }, []);
  const walletAddress = wallet.address;
  const trackedAddrs = useCallback(
    () => [...personas.map((p) => p.address), ...(walletAddress ? [walletAddress] : [])],
    [walletAddress],
  );
  useEffect(() => {
    void loadBalances(trackedAddrs());
    const t = setInterval(() => void loadBalances(trackedAddrs()), 12000);
    return () => clearInterval(t);
  }, [loadBalances, trackedAddrs]);

  const fund = async () => {
    if (!address) return;
    const id = toast("busy", t("fundBusy"));
    try {
      const res = await fetch(`https://friendbot.stellar.org/?addr=${address}`);
      if (!res.ok) throw new Error(t("fundFail"));
      toast("ok", t("fundOk"));
      await loadBalances([address]);
    } catch (e) {
      toast("err", errMsg(e));
    } finally {
      dismiss(id);
    }
  };

  /* animations + activity, derived by diffing the previous and new circle state */
  const addFx = useCallback((cid: number, kind: Fx["kind"], addr: string, delay: number, life: number) => {
    const id = ++fxId.current;
    setFx((f) => [...f, { id, cid, kind, addr, delay, life }]);
    setTimeout(() => setFx((f) => f.filter((x) => x.id !== id)), delay + life);
  }, []);
  const addAct = useCallback((a: Act) => setActivity((l) => [a, ...l].slice(0, 60)), []);

  const applyCircle = useCallback(
    (cur: Circle) => {
      const prev = prevRef.current;
      prevRef.current = cur;
      setSelected(cur);
      const cid = cur.id;
      const hk = (r: number, m: string) => `h:${cid}:${r}:${m}`;
      const pk = (r: number) => `p:${cid}:${r}`;
      const known = seen.current;

      if (!prev || prev.id !== cid) {
        cur.paid.forEach((m) => known.add(hk(cur.round, m)));
        for (const p of cur.payouts) {
          const k = pk(Number(p.round));
          if (known.has(k)) continue;
          known.add(k);
          addAct({ key: k, cid, kind: "payout", who: p.to, amount: p.amount, ledger: Number(p.ledger), hash: hashes.current.get(k) });
        }
        return;
      }

      const paidNow: { m: string; r: number }[] = [];
      if (cur.round === prev.round) {
        cur.paid.filter((m) => !prev.paid.includes(m)).forEach((m) => paidNow.push({ m, r: cur.round }));
      } else if (cur.round > prev.round) {
        prev.members.filter((m) => !prev.paid.includes(m)).forEach((m) => paidNow.push({ m, r: prev.round }));
        cur.paid.forEach((m) => paidNow.push({ m, r: cur.round }));
      }

      let coinDelay = 0;
      for (const { m, r } of paidNow) {
        const k = hk(r, m);
        if (known.has(k)) continue;
        known.add(k);
        addAct({ key: k, cid, kind: "hulog", who: m, amount: cur.amount, hash: hashes.current.get(k) });
        if (!REDUCED_MOTION) {
          addFx(cid, "coin", m, coinDelay, COIN_MS + 500);
          coinDelay += COIN_MS + 100;
        }
      }
      for (const p of cur.payouts.slice(prev.payouts.length)) {
        const k = pk(Number(p.round));
        if (known.has(k)) continue;
        known.add(k);
        const hash = hashes.current.get(k);
        addAct({ key: k, cid, kind: "payout", who: p.to, amount: p.amount, ledger: Number(p.ledger), hash });
        const delay = coinDelay > 0 ? coinDelay + 200 : 0;
        if (!REDUCED_MOTION) addFx(cid, "pot", p.to, delay, POT_MS + 2800);
        setTimeout(
          () => toast("party", t("potSent", { amt: stroopsToXlm(p.amount), who: nm(p.to) }), hash ? explorerTx(hash) : undefined),
          REDUCED_MOTION ? 0 : delay + POT_MS,
        );
      }
    },
    [addAct, addFx, toast],
  );

  /* data */
  const refresh = useCallback(async () => {
    if (!contractId) return;
    try {
      const list = await read<Circle[]>("latest_circles", arg.u32(20));
      setCircles(list);
      let sid = selectedIdRef.current;
      /* first load: open the newest running circle so the detail panel is never empty */
      if (sid === null && list.length) {
        sid = (list.find((x) => !x.completed) ?? list[0]).id;
        selectedIdRef.current = sid;
        setSelectedId(sid);
      }
      if (sid !== null) {
        const c = await read<Circle>("get_circle", arg.u32(sid));
        if (selectedIdRef.current === sid) applyCircle(c);
      }
      setLoadErr(null);
    } catch (e) {
      setLoadErr(errMsg(e));
      setCircles((c) => c ?? []);
    }
  }, [applyCircle]);

  useEffect(() => {
    if (!contractId) return;
    void refresh();
    const t = setInterval(() => void refresh(), 8000);
    return () => clearInterval(t);
  }, [refresh]);

  const select = (id: number) => {
    if (id !== selectedIdRef.current) {
      prevRef.current = null;
      setSelected(null);
    }
    selectedIdRef.current = id;
    setSelectedId(id);
    void refresh();
    document.getElementById("detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /* wallet / identity actions */
  const connectWallet = async () => {
    try {
      if (await wallet.connect()) setMode("wallet");
    } catch (e) {
      toast("err", walletMessage(e));
    }
  };
  const disconnectWallet = async () => {
    try {
      await wallet.disconnect();
    } catch (e) {
      toast("err", walletMessage(e));
    }
    setMode("wallet");
  };
  const pickPersona = (p: Persona) => setMode(`demo:${p.name}`);

  /* form */
  const stroops = xlmToStroops(hulog);
  const filled = useMemo(() => members.map((m) => m.trim()), [members]);
  const problems = useMemo(() => {
    const p: string[] = [];
    if (!name.trim()) p.push(t("pNameEmpty"));
    else if (byteLen(name.trim()) > 60) p.push(t("pNameLong"));
    if (stroops === null) p.push(t("amountHint"));
    if (filled.length < 2) p.push(t("pMin"));
    if (filled.length > 12) p.push(t("pMax"));
    if (filled.some((m) => !m)) p.push(t("pBlank"));
    else if (filled.some((m) => !StrKey.isValidEd25519PublicKey(m))) p.push(t("pInvalid"));
    else if (new Set(filled).size !== filled.length) p.push(t("pDup"));
    return p;
  }, [name, stroops, filled, lang]);

  const setMember = (i: number, v: string) => setMembers((ms) => ms.map((m, j) => (j === i ? v : m)));
  const addRow = () => setMembers((ms) => (ms.length < 12 ? [...ms, ""] : ms));
  const removeRow = (i: number) => setMembers((ms) => ms.filter((_, j) => j !== i));
  const addAddresses = (list: string[]) =>
    setMembers((ms) => {
      const have = new Set(ms.map((m) => m.trim()));
      const fresh = list.filter((a) => !have.has(a));
      const out = [...ms];
      for (const a of fresh) {
        const empty = out.findIndex((m) => !m.trim());
        if (empty >= 0) out[empty] = a;
        else if (out.length < 12) out.push(a);
      }
      return out;
    });

  const focusCircle = async (id: number) => {
    prevRef.current = null;
    setSelected(null);
    selectedIdRef.current = id;
    setSelectedId(id);
    await refresh();
  };

  const create = async () => {
    if (!address || !signer || signingBlocked || problems.length || stroops === null) return;
    setBusy(true);
    const id = toast("busy", persona ? t("createBusy") : t("createBusySign"));
    try {
      const { value, hash } = await write<number>(
        signer,
        "create_circle",
        arg.address(address),
        arg.address(XLM_SAC_ID),
        arg.string(name.trim()),
        arg.addressVec(filled),
        arg.i128(stroops),
      );
      toast("ok", t("createOk", { id: value }), explorerTx(hash));
      setName("");
      setMembers(["", ""]);
      await focusCircle(Number(value));
    } catch (e) {
      toast("err", errMsg(e));
    } finally {
      dismiss(id);
      setBusy(false);
    }
  };

  /** Pay one hulog and remember the tx hash so the feed and toasts can link to it. */
  const payHulog = async (s: Signer, c: Circle) => {
    const { value, hash } = await write<boolean>(s, "contribute", arg.u32(c.id), arg.address(s.address));
    hashes.current.set(`h:${c.id}:${c.round}:${s.address}`, hash);
    if (value === true) hashes.current.set(`p:${c.id}:${c.round}`, hash);
    return { value, hash };
  };

  const contribute = async () => {
    if (!address || !signer || signingBlocked || !selected) return;
    setBusy(true);
    const id = toast("busy", persona ? t("payBusy") : t("payBusySign"));
    try {
      const { value, hash } = await payHulog(signer, selected);
      if (value !== true) toast("ok", t("payOk"), explorerTx(hash));
      await refresh();
      void loadBalances(trackedAddrs());
    } catch (e) {
      toast("err", errMsg(e));
    } finally {
      dismiss(id);
      setBusy(false);
    }
  };

  /* demo stage */
  const quickCircle = async () => {
    const org = ORGANIZER ?? personas[0];
    if (!org) return;
    const wanted = ["Aling Nena", "Mang Tonyo", "Ate Joy", "Kuya Ben", "Lola Rosa"]
      .map(personaNamed)
      .filter((p): p is Persona => !!p);
    const others = personas.filter((p) => p !== org);
    const list = wanted.length === 5 ? wanted : wanted.length >= 3 ? wanted.slice(0, 3) : others.slice(0, 3);
    if (list.length < 2) return void toast("err", t("quickNeed"));
    setQuickBusy(true);
    const id = toast("busy", t("quickBusy"));
    try {
      const d = new Date();
      const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      const { value, hash } = await write<number>(
        keypairSigner(org.keypair),
        "create_circle",
        arg.address(org.address),
        arg.address(XLM_SAC_ID),
        arg.string(`Demo Paluwagan ${hhmm}`),
        arg.addressVec(list.map((p) => p.address)),
        arg.i128(STROOPS),
      );
      toast("ok", t("quickOk", { id: value }), explorerTx(hash));
      await focusCircle(Number(value));
      void loadBalances(trackedAddrs());
      document.getElementById("detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      toast("err", errMsg(e));
    } finally {
      dismiss(id);
      setQuickBusy(false);
    }
  };

  const autoPlay = async () => {
    if (!selected) return;
    const cid = selected.id;
    setAutoBusy(true);
    try {
      const c = await read<Circle>("get_circle", arg.u32(cid));
      if (c.completed) return void setCaption(t("autoDone"));
      const todo = c.members.filter((m) => !c.paid.includes(m) && personaOf(m));
      if (!todo.length) return void setCaption(t("autoNone"));
      const pay = (m: string) => payHulog(keypairSigner(personaOf(m)!.keypair), c);
      /* Bots are separate accounts, so their hulog can land in the same ledger.
         The one that completes the round (and triggers the payout) goes last, on its own. */
      /* One hulog at a time: parallel sends from the demo bots were rejected or timed out on the public RPC.
         Each payment is retried once, then the feed refreshes before the next, so the last hulog triggers the payout. */
      for (const [i, m] of todo.entries()) {
        if (i > 0 && i === todo.length - 1 && !REDUCED_MOTION) await sleep(600); // let the coins land before the payout
        setCaption(t("autoPaying", { name: personaOf(m)!.name }));
        try {
          await pay(m);
        } catch {
          await refresh();
          const now = await read<Circle>("get_circle", arg.u32(cid));
          if (now.paid.includes(m) || now.round !== c.round) continue; // it did land
          await pay(m);
        }
        await refresh();
      }
      void loadBalances(trackedAddrs());
      setCaption(t("autoFinished"));
    } catch (e) {
      const m = errMsg(e);
      toast("err", m);
      setCaption(t("autoStopped", { msg: m }));
    } finally {
      setAutoBusy(false);
      setTimeout(() => setCaption(null), 6000);
    }
  };
  const canAuto =
    !!selected && !selected.completed && selected.members.some((m) => personaOf(m) && !selected.paid.includes(m));

  /* derived */
  const n = filled.length;
  const potPreview = stroops !== null ? stroopsToXlm(stroops * BigInt(Math.max(n, 0))) : "–";
  const myBalance = address ? balances[address] : undefined;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <svg viewBox="0 0 64 64" width="34" height="34" aria-hidden="true">
            <rect width="64" height="64" rx="16" fill="#17213F" />
            <circle cx="32" cy="32" r="17" fill="none" stroke="#F5B83D" strokeWidth="6" strokeDasharray="20 8" />
            <circle cx="32" cy="32" r="5" fill="#F5B83D" />
          </svg>
          <span className="brand-name">Bayanihan Circle</span>
          <span className="pill">{networkLabel.toLowerCase()}</span>
        </div>
        <div className="wallet">
          <div className="lang" role="group" aria-label={t("langLabel")}>
            <button className={lang === "en" ? "on" : undefined} aria-pressed={lang === "en"} onClick={() => setLang("en")}>
              EN
            </button>
            <button className={lang === "tl" ? "on" : undefined} aria-pressed={lang === "tl"} onClick={() => setLang("tl")}>
              TL
            </button>
          </div>
          {address ? (
            <>
              {myBalance === "missing" ? (
                <button className="btn btn-soft" onClick={fund}>
                  {t("getXlm")}
                </button>
              ) : (
                myBalance && <span className="balance">{myBalance} XLM</span>
              )}
              <span className="addr" title={address}>
                <i className="addr-av" style={{ background: colorOf(address) }}>
                  {initials(address)}
                </i>
                {identityName}
                {persona && <em className="tag">{t("demoTag")}</em>}
              </span>
              <button
                className="btn btn-ghost"
                onClick={connectWallet}
                disabled={wallet.connecting}
                aria-label={t("switchWallet")}
                title={t("switchWallet")}
              >
                <Icon n="swap_horiz" />
                <span className="btn-label">{t("switchWallet")}</span>
              </button>
              <button className="btn btn-ghost" onClick={disconnectWallet} aria-label={t("logout")} title={t("logout")}>
                <Icon n="logout" />
                <span className="btn-label">{t("logout")}</span>
              </button>
            </>
          ) : (
            <button className="btn btn-primary" onClick={connectWallet} disabled={wallet.connecting}>
              {t("connect")}
            </button>
          )}
        </div>
      </header>
      {wrongNetwork && (
        <div className="banner" role="alert">
          <Icon n="warning" />
          <span>
            <b>{t("netWrong")}</b> {t("netOn")}{" "}
            <b>{wallet.walletNetworkPassphrase?.startsWith("Public") ? t("netMainnet") : t("netOther")}</b>
            {t("netRuns")} <b>Testnet</b>.
            <br />
            <b>Freighter:</b> {t("netFreighter")} <b>Test Net</b>
            {t("netClears")}
            {demoAvailable && (
              <>
                <br />
                {t("netDemo1")} <b>{t("netDemo2")}</b> {t("netDemo3")}
              </>
            )}
          </span>
          <button className="btn btn-ghost" onClick={() => void wallet.recheck()}>
            {t("recheck")}
          </button>
        </div>
      )}

      <section className="hero">
        <div>
          <span className="eyebrow">{t("eyebrow")}</span>
          <h1>
            {t("heroA")} <em>{t("heroB")}</em>
          </h1>
          <p>{t("heroP")}</p>
          <ol className="steps">
            <li>
              <b>1</b> {t("step1")}
            </li>
            <li>
              <b>2</b> {t("step2")}
            </li>
            <li>
              <b>3</b> {t("step3")}
            </li>
          </ol>
        </div>
        <div className="orbit" aria-hidden="true">
          <svg viewBox="0 0 340 340">
            <circle cx="170" cy="170" r="150" fill="none" stroke="#24304F" strokeDasharray="2 8" />
            <g className="orbit-spin">
              <circle cx="170" cy="170" r="118" fill="none" stroke="#24304F" strokeWidth="10" />
              <path d="M 170 52 A 118 118 0 0 1 282.2 133.5" fill="none" stroke="#3CCF91" strokeWidth="10" strokeLinecap="round" />
              {(
                [
                  [170, 52, "#3CCF91"],
                  [282.2, 133.5, "#F5B83D"],
                  [239.4, 265.5, "#33416A"],
                  [100.6, 265.5, "#33416A"],
                  [57.8, 133.5, "#33416A"],
                ] as const
              ).map(([x, y, fill]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r="15" fill={fill} stroke="#0A1022" strokeWidth="4" />
              ))}
            </g>
            <circle cx="170" cy="170" r="44" fill="#111A33" stroke="#24304F" />
            <circle cx="170" cy="170" r="22" fill="#F5B83D" />
            <circle cx="170" cy="170" r="10" fill="none" stroke="#B8821C" strokeWidth="2" />
          </svg>
        </div>
      </section>

      <section className="stats" aria-label={t("statsLabel")}>
        <div className="stat">
          <strong>{circles ? <CountUp value={circles.length} /> : "–"}</strong>
          <span>{t("statCircles")}</span>
        </div>
        <div className="stat">
          <strong>{circles ? <CountUp value={circles.reduce((s, c) => s + c.members.length, 0)} /> : "–"}</strong>
          <span>{t("statMembers")}</span>
        </div>
        <div className="stat">
          <strong>
            {circles ? (
              <CountUp
                decimals={2}
                value={
                  Number(circles.reduce((s, c) => s + c.payouts.reduce((a, p) => a + p.amount, BigInt(0)), BigInt(0))) / 1e7
                }
              />
            ) : (
              "–"
            )}
          </strong>
          <span>{t("statPaid")}</span>
        </div>
      </section>

      {demoAvailable && contractId && (
        <DemoStage
          balances={balances}
          active={address}
          hasWallet={!!wallet.address}
          onPick={pickPersona}
          onQuick={quickCircle}
          onAuto={autoPlay}
          quickBusy={quickBusy}
          autoBusy={autoBusy}
          canAuto={canAuto}
          caption={caption}
        />
      )}

      {!contractId ? (
        <section className="card setup">
          <h2>{t("setupTitle")}</h2>
          <p>
            {t("setup1")} <code>npm run deploy:contract</code>
            {t("setup2")} <code>VITE_CONTRACT_ID</code> {t("setup3")} <code>frontend/.env</code> {t("setup4")}
          </p>
        </section>
      ) : (
        <main className="grid">
          <div className="col">
            <section className="card">
              <div className="card-head">
                <h2>{t("circlesTitle")}</h2>
                {circles && circles.length > 0 && <span className="count">{circles.length}</span>}
              </div>
              {loadErr && <p className="error-text">{loadErr}</p>}
              {circles === null ? (
                <>
                  <div className="skeleton" />
                  <div className="skeleton" />
                </>
              ) : circles.length === 0 ? (
                <p className="empty">{t("circlesEmpty")}</p>
              ) : (
                <ul className="list">
                  {circles.map((c, idx) => {
                    const mine = !!address && c.members.includes(address);
                    const pct = c.completed ? 100 : Math.round(((c.round + c.paid.length / c.members.length) / c.members.length) * 100);
                    const named = c.members.some((m) => personaOf(m));
                    const active = c.id === selectedId;
                    return (
                      <li key={c.id} style={{ "--i": idx } as React.CSSProperties}>
                        <button
                          className={active ? "item active" : "item"}
                          aria-current={active ? "true" : undefined}
                          onClick={() => select(c.id)}
                        >
                          <div className="item-top">
                            <strong>{c.name}</strong>
                            <span className="badges">
                              {mine && <span className="badge badge-mine">{t("badgeMine")}</span>}
                              {c.completed && <span className="badge badge-done">{t("completed")}</span>}
                            </span>
                          </div>
                          <div className="item-meta">
                            {t("itemMeta", { id: c.id, n: c.members.length, amt: stroopsToXlm(c.amount) })}
                          </div>
                          {named && <div className="item-names">{c.members.map(nm).join(" · ")}</div>}
                          <div className="item-foot">
                            <div className="bar">
                              <i style={{ width: `${pct}%` }} />
                            </div>
                            {!c.completed && (
                              <span className="item-status">
                                {t("dRound", { r: c.round + 1, n: c.members.length })} ·{" "}
                                {t("dPaidCount", { p: c.paid.length, n: c.members.length })}
                              </span>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="card">
              <h2>{t("startTitle")}</h2>
              <label className="field">
                <span>{t("fName")}</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("fNamePh")} />
              </label>
              <label className="field">
                <span>{t("fAmount")}</span>
                <input
                  inputMode="decimal"
                  value={hulog}
                  onChange={(e) => setHulog(e.target.value)}
                  placeholder="10"
                />
              </label>
              <div className="field">
                <span>
                  {t("fMembers")} <em>{t("fOrder")}</em>
                </span>
                {members.map((m, i) => {
                  const addr = m.trim();
                  const bad = addr !== "" && !StrKey.isValidEd25519PublicKey(addr);
                  const who = !bad && addr ? personaOf(addr)?.name : undefined;
                  return (
                    <div className="member-row" key={i}>
                      <b className="idx">{i + 1}</b>
                      <input
                        className={bad ? "invalid mono" : "mono"}
                        value={m}
                        onChange={(e) => setMember(i, e.target.value)}
                        placeholder={t("fAddrPh")}
                        spellCheck={false}
                      />
                      {who && <span className="who">{who}</span>}
                      <button className="icon-btn" onClick={() => removeRow(i)} aria-label={t("removeMember", { n: i + 1 })}>
                        <Icon n="close" />
                      </button>
                    </div>
                  );
                })}
                <div className="row-actions">
                  <button className="btn btn-ghost" onClick={addRow} disabled={members.length >= 12}>
                    <Icon n="add" /> {t("addMember")}
                  </button>
                  <button className="btn btn-ghost" onClick={() => address && addAddresses([address])} disabled={!address}>
                    {t("addMe")}
                  </button>
                  {DEMO_MEMBERS.length > 0 && (
                    <button className="btn btn-ghost" onClick={() => addAddresses(DEMO_MEMBERS)}>
                      {t("addDemo")}
                    </button>
                  )}
                </div>
              </div>

              <div className="summary">
                {stroops !== null && n >= 2 ? (
                  <>
                    <div>
                      <small>{t("sumPot")}</small>
                      <strong>{potPreview} XLM</strong>
                    </div>
                    <div>
                      <small>{t("sumRounds")}</small>
                      <strong>{n}</strong>
                    </div>
                    <p>{t("sumNote", { amt: stroopsToXlm(stroops * BigInt(n)) })}</p>
                  </>
                ) : (
                  <p>{t("sumEmpty")}</p>
                )}
              </div>

              {problems.length > 0 && (name || members.some((m) => m.trim())) && (
                <ul className="problems">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
              <button
                className="btn btn-primary btn-wide"
                onClick={address ? create : connectWallet}
                disabled={busy || signingBlocked || (!!address && problems.length > 0)}
              >
                {busy && <span className="spinner" aria-hidden="true" />}
                {busy ? t("waitingTx") : address ? t("create") : t("connectToCreate")}
              </button>
              {signingBlocked && (
                <p className="error-text" role="alert">
                  {t("blocked1")} <b>Test Net</b>
                  {t("blocked2")}{" "}
                  <button className="btn btn-ghost" onClick={() => void wallet.recheck()}>
                    {t("recheck")}
                  </button>
                </p>
              )}
              {!signingBlocked && address && problems.length > 0 && !(name || members.some((m) => m.trim())) && (
                <p className="form-hint">{problems[0]}</p>
              )}
            </section>
          </div>

          <div className="col" id="detail">
            <Detail
              circle={selected}
              loading={selectedId !== null && !selected}
              address={address}
              busy={busy || autoBusy || signingBlocked}
              paying={busy}
              fx={fx.filter((f) => f.cid === selectedId)}
              activity={activity.filter((a) => a.cid === selectedId)}
              onContribute={contribute}
              onConnect={connectWallet}
            />
          </div>
        </main>
      )}

      <footer className="foot">
        Bayanihan Circle · {t("footNet", { net: networkLabel.toLowerCase() })}
        {contractId && (
          <>
            {" · "}
            <a href={explorerContract(contractId)} target="_blank" rel="noreferrer">
              {t("viewContract")}
            </a>
          </>
        )}
      </footer>

      <div className="toasts" aria-live="polite">
        {toasts.map((x) => (
          <div key={x.id} className={`toast toast-${x.kind}`} onClick={() => x.kind !== "busy" && dismiss(x.id)}>
            {x.kind === "busy" ? (
              <span className="spinner" />
            ) : (
              <Icon n={x.kind === "party" ? "celebration" : x.kind === "ok" ? "check_circle" : "error"} className="toast-ic" />
            )}
            <span>{x.msg}</span>
            {x.link && (
              <a href={x.link} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                {t("viewTx")} <Icon n="arrow_outward" />
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- circle detail ---------- */
function Detail(props: {
  circle: Circle | null;
  loading: boolean;
  address: string | null;
  busy: boolean;
  paying: boolean;
  fx: Fx[];
  activity: Act[];
  onContribute: () => void;
  onConnect: () => void;
}) {
  const { circle: c, loading, address, busy } = props;
  if (loading) {
    return (
      <section className="card">
        <div className="skeleton tall" />
        <div className="skeleton" />
      </section>
    );
  }
  if (!c) {
    return (
      <section className="card empty-detail">
        <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
          <circle cx="60" cy="60" r="44" fill="none" stroke="#24304F" strokeWidth="10" strokeDasharray="30 10" />
          <circle cx="60" cy="60" r="8" fill="#F5B83D" />
        </svg>
        <h2>{t("dEmptyTitle")}</h2>
        <p>{t("dEmptyBody")}</p>
      </section>
    );
  }

  const n = c.members.length;
  const isMember = !!address && c.members.includes(address);
  const hasPaid = !!address && c.paid.includes(address);
  const pct = Math.round((c.paid.length / n) * 100);

  let action;
  if (c.completed)
    action = (
      <div className="state state-done">
        <Icon n="task_alt" /> {t("dDone")}
      </div>
    );
  else if (!address)
    action = (
      <button className="btn btn-primary btn-big" onClick={props.onConnect}>
        {t("dConnect")}
      </button>
    );
  else if (!isMember) action = <div className="state">{t("dNotMember")}</div>;
  else if (hasPaid)
    action = (
      <div className="state state-paid">
        <Icon n="check_circle" /> {t("dPaid")}
      </div>
    );
  else
    action = (
      <button className="btn btn-primary btn-big" onClick={props.onContribute} disabled={busy}>
        {props.paying && <span className="spinner" aria-hidden="true" />}
        {props.paying ? t("waitingTx") : t("dPay", { amt: stroopsToXlm(c.amount) })}
      </button>
    );

  return (
    <section className="card detail" key={c.id}>
      <div className="detail-head">
        <h2>{c.name}</h2>
        <span className="muted" title={c.organizer}>
          {t("dOrganizer", { id: c.id, who: nm(c.organizer) })}
        </span>
      </div>
      <Ring c={c} fx={props.fx} />
      <div className="round-line">
        <strong>{c.completed ? t("completed") : t("dRound", { r: c.round + 1, n })}</strong>
        {!c.completed && <span>{t("dPaidCount", { p: c.paid.length, n })}</span>}
      </div>
      <div className="bar bar-lg">
        <i style={{ width: `${c.completed ? 100 : pct}%` }} />
      </div>
      <div className="action">{action}</div>

      <ActivityFeed items={props.activity} />

      <h3>{t("dMembers")}</h3>
      <ul className="members">
        {c.members.map((m, i) => {
          const received = c.completed || i < c.round;
          const next = !c.completed && i === c.round;
          const paid = c.paid.includes(m);
          return (
            <li key={m} className={next ? "m next" : "m"}>
              <span className="dot" style={{ background: colorOf(m) }}>
                {i + 1}
              </span>
              <span className="m-addr" title={m}>
                <span className="m-name">{nm(m)}</span>
                {m === address && <b className="you">{t("youBadge")}</b>}
              </span>
              <span className="chips">
                {received && <span className="chip chip-got">{t("chipGot")}</span>}
                {next && <span className="chip chip-next">{t("chipNext")}</span>}
                {!received &&
                  (paid ? <span className="chip chip-paid">{t("chipPaid")}</span> : <span className="chip">{t("chipWaiting")}</span>)}
              </span>
            </li>
          );
        })}
      </ul>

      <h3>{t("dHistory")}</h3>
      {c.payouts.length === 0 ? (
        <p className="empty">{t("dHistoryEmpty")}</p>
      ) : (
        <table className="history">
          <thead>
            <tr>
              <th>{t("thRound")}</th>
              <th>{t("thTo")}</th>
              <th>{t("thAmount")}</th>
              <th>{t("thLedger")}</th>
            </tr>
          </thead>
          <tbody>
            {c.payouts.map((p) => (
              <tr key={p.round}>
                <td>{Number(p.round) + 1}</td>
                <td title={p.to}>{nm(p.to)}</td>
                <td>{stroopsToXlm(p.amount)} XLM</td>
                <td className="mono">{p.ledger}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <a className="link" href={explorerContract(contractId)} target="_blank" rel="noreferrer">
        {t("viewExpert")} <Icon n="arrow_outward" />
      </a>
    </section>
  );
}
