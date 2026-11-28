import { useCallback, useEffect, useState } from "react";
import { signTransaction } from "@stellar/freighter-api";
import { arg, contractId, networkLabel, read, write } from "./sorobanClient";
import { useWallet } from "./wallet";

type Entry = { id: number; author: string; message: string; ledger: number };

const MAX_LEN = 140;
const PAGE = 20; // contract caps `latest` at 20

const short = (s: string) => (s.length > 14 ? `${s.slice(0, 5)}…${s.slice(-4)}` : s);
const byteLen = (s: string) => new TextEncoder().encode(s).length;
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const explorerBase = `https://stellar.expert/explorer/${networkLabel === "MAINNET" ? "public" : "testnet"}`;
const accountUrl = (a: string) => `${explorerBase}/account/${a}`;
const contractUrl = (c: string) => `${explorerBase}/contract/${c}`;

/** Stable hue per address, so each signer gets their own colour. */
const hueOf = (addr: string) => {
  let h = 0;
  for (let i = 0; i < addr.length; i++) h = (h * 31 + addr.charCodeAt(i)) >>> 0;
  return h % 360;
};

const Avatar = ({ address }: { address: string }) => {
  const h = hueOf(address);
  return (
    <span
      className="avatar"
      aria-hidden
      style={{ background: `linear-gradient(135deg, hsl(${h} 70% 62%), hsl(${(h + 50) % 360} 65% 45%))` }}
    >
      {address.slice(1, 3)}
    </span>
  );
};

const CopyButton = ({ value, label }: { value: string; label: string }) => {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard blocked (e.g. iframe) — ignore */
    }
  };
  return (
    <button className="icon-btn" onClick={onCopy} title={`Copy ${label}`} aria-label={`Copy ${label}`}>
      {copied ? "✓" : "⧉"}
    </button>
  );
};

/** Ring that fills as the message approaches the byte limit. */
const LengthRing = ({ len }: { len: number }) => {
  const r = 9;
  const c = 2 * Math.PI * r;
  const pct = Math.min(len / MAX_LEN, 1);
  const state = len > MAX_LEN ? "over" : len > MAX_LEN * 0.85 ? "near" : "ok";
  return (
    <span className={`ring ring-${state}`} title={`${len}/${MAX_LEN} bytes`}>
      <svg width="24" height="24" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r={r} className="ring-track" />
        <circle
          cx="12"
          cy="12"
          r={r}
          className="ring-fill"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <span className="ring-num">{MAX_LEN - len}</span>
    </span>
  );
};

const App = () => {
  const { address, detecting, connect } = useWallet();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!contractId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [count, page] = await Promise.all([
        read<number>("count"),
        read<Array<Record<string, unknown>>>("latest", arg.u32(PAGE)),
      ]);
      setTotal(Number(count));
      setEntries(
        (page ?? []).map((e) => ({
          id: Number(e.id),
          author: String(e.author),
          message: String(e.message),
          ledger: Number(e.ledger),
        })),
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const onConnect = async () => {
    setError(null);
    try {
      await connect();
    } catch (e) {
      setError(errText(e));
    }
  };

  const len = byteLen(draft.trim());
  const canSign = !!address && len > 0 && len <= MAX_LEN && !busy;

  const onSign = async () => {
    if (!address || !canSign) return;
    const message = draft.trim();
    setError(null);
    setNotice(null);
    setBusy("Waiting for your wallet signature");
    try {
      const id = Number(
        await write<number>(address, signTransaction, "sign", arg.address(address), arg.string(message)),
      );
      setDraft("");
      setFreshId(id);
      setNotice(`Note #${id + 1} is now on the ledger.`);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(null);
    }
  };

  const signers = new Set(entries.map((e) => e.author)).size;
  const mine = address ? entries.filter((e) => e.author === address).length : 0;

  return (
    <div className="shell">
      <div className="grain" aria-hidden />

      <header className="topbar">
        <a className="brand" href="#" onClick={(e) => e.preventDefault()}>
          <span className="brand-mark">✦</span>
          <span className="brand-name">Ledger Notes</span>
        </a>
        <div className="topbar-actions">
          <span className="net">
            <span className="net-dot" />
            {networkLabel.toLowerCase()}
          </span>
          {address ? (
            <span className="wallet" title={address}>
              <Avatar address={address} />
              <span className="mono">{short(address)}</span>
              <CopyButton value={address} label="wallet address" />
            </span>
          ) : detecting ? (
            <span className="wallet wallet-ghost">Looking for wallet…</span>
          ) : (
            <button className="btn btn-solid" onClick={onConnect}>
              Connect wallet
            </button>
          )}
        </div>
      </header>

      <section className="hero">
        <p className="eyebrow">An on-chain guestbook on Stellar Soroban</p>
        <h1 className="title">
          Leave your mark <em>on the ledger.</em>
        </h1>
        <p className="lede">
          Write up to 140 bytes and sign the note with your wallet. Once it's in, it stays on Stellar and
          anyone can read it.
        </p>
      </section>

      {!contractId ? (
        <section className="card setup">
          <h2>Deploy the contract first</h2>
          <ol>
            <li>
              Build and deploy <code>contracts/guestbook</code> from the Deploy panel.
            </li>
            <li>
              Save the contract ID to <code>frontend/.env</code> as <code>VITE_CONTRACT_ID</code>.
            </li>
            <li>Restart the dev server or rebuild the preview.</li>
          </ol>
        </section>
      ) : (
        <main className="layout">
          <aside className="side">
            <div className="card stats">
              <div className="stat">
                <span className="stat-num">{loading && !total ? "—" : total.toLocaleString()}</span>
                <span className="stat-label">notes signed</span>
              </div>
              <div className="stat-row">
                <div className="stat stat-sm">
                  <span className="stat-num">{signers}</span>
                  <span className="stat-label">recent signers</span>
                </div>
                <div className="stat stat-sm">
                  <span className="stat-num">{mine}</span>
                  <span className="stat-label">by you</span>
                </div>
              </div>
              <div className="contract">
                <span className="stat-label">contract</span>
                <span className="contract-row">
                  <a className="mono link" href={contractUrl(contractId)} target="_blank" rel="noreferrer">
                    {short(contractId)} ↗
                  </a>
                  <CopyButton value={contractId} label="contract ID" />
                </span>
              </div>
            </div>

            <div className="card composer">
              <label className="composer-label" htmlFor="note">
                Your note
              </label>
              <textarea
                id="note"
                className="composer-input"
                placeholder={address ? "gm from the hackathon floor…" : "Connect your wallet to write a note"}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) onSign();
                }}
                disabled={!address || !!busy}
                rows={4}
              />
              <div className="composer-foot">
                <LengthRing len={len} />
                {address ? (
                  <button className="btn btn-accent" onClick={onSign} disabled={!canSign}>
                    {busy ? <span className="spinner" /> : "Sign note"}
                  </button>
                ) : (
                  <button className="btn btn-accent" onClick={onConnect} disabled={detecting}>
                    Connect to sign
                  </button>
                )}
              </div>
              {address && <p className="kbd-hint">Ctrl + Enter to sign</p>}
            </div>

            <div className="toasts" aria-live="polite">
              {busy && (
                <div className="toast toast-busy">
                  <span className="spinner" /> {busy}…
                </div>
              )}
              {notice && <div className="toast toast-ok">✓ {notice}</div>}
              {error && (
                <div className="toast toast-err">
                  <span>{error}</span>
                  <button className="icon-btn" onClick={() => setError(null)} aria-label="Dismiss error">
                    ×
                  </button>
                </div>
              )}
            </div>
          </aside>

          <section className="wall">
            <div className="wall-head">
              <h2>Latest notes</h2>
              <button className="btn btn-quiet" onClick={load} disabled={loading}>
                <span className={loading ? "refresh spinning" : "refresh"}>↻</span> Refresh
              </button>
            </div>

            {loading && entries.length === 0 ? (
              <div className="grid">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="note skeleton" />
                ))}
              </div>
            ) : entries.length === 0 ? (
              <div className="card empty">
                <span className="empty-mark">✦</span>
                <p>The ledger is blank. Write the first note.</p>
              </div>
            ) : (
              <div className="grid">
                {entries.map((e) => (
                  <article
                    key={e.id}
                    className={`note ${e.author === address ? "note-mine" : ""} ${e.id === freshId ? "note-fresh" : ""}`}
                    style={{ ["--hue" as string]: hueOf(e.author) }}
                  >
                    <span className="note-no">#{e.id + 1}</span>
                    <p className="note-msg">{e.message}</p>
                    <footer className="note-meta">
                      <a className="note-author" href={accountUrl(e.author)} target="_blank" rel="noreferrer">
                        <Avatar address={e.author} />
                        <span className="mono">{e.author === address ? "you" : short(e.author)}</span>
                      </a>
                      <span className="mono note-ledger">L{e.ledger.toLocaleString()}</span>
                    </footer>
                  </article>
                ))}
              </div>
            )}
          </section>
        </main>
      )}

      <footer className="foot">
        Soroban smart contract · Stellar {networkLabel.toLowerCase()} · reads are simulated, writes are signed by
        you
      </footer>
    </div>
  );
};

export default App;
