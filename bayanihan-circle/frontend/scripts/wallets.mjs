// Health check for every demo wallet, and creates extra demo members when needed.
// Usage (from frontend/): node scripts/wallets.mjs
// - makes sure .demo-members.json has all DEMO_NAMES (creates + friendbot-funds new ones)
// - prints each wallet's public key, whether it exists on testnet, and its XLM balance
// - updates VITE_DEMO_MEMBERS in frontend/.env
// - writes ../DEMO_WALLETS.local.md (gitignored) with secret keys to import into Freighter
import fs from "node:fs";
import path from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { paths, projectRoot, log, ensureFunded, loadDeployer } from "./lib.mjs";

const DEMO_NAMES = ["Aling Nena", "Mang Tonyo", "Ate Joy", "Kuya Ben", "Lola Rosa"];

const members = fs.existsSync(paths.members) ? JSON.parse(fs.readFileSync(paths.members, "utf8")) : [];
for (const name of DEMO_NAMES) {
  if (members.some((m) => m.name === name)) continue;
  const kp = Keypair.random();
  members.push({ name, public: kp.publicKey(), secret: kp.secret() });
  log(`created new demo wallet ${name} ${kp.publicKey()}`);
}
fs.writeFileSync(paths.members, JSON.stringify(members, null, 2));

async function balance(pub) {
  const r = await fetch(`https://horizon-testnet.stellar.org/accounts/${pub}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`horizon ${r.status}`);
  const j = await r.json();
  return j.balances.find((b) => b.asset_type === "native")?.balance ?? "0";
}

const deployer = loadDeployer();
const all = [{ name: "Deployer (organizer)", public: deployer.publicKey() }, ...members];

let ok = true;
for (const w of all) {
  // sanity: secret really belongs to the public key
  if (w.secret && Keypair.fromSecret(w.secret).publicKey() !== w.public) {
    log(`MISMATCH ${w.name}: secret does not match public key`);
    ok = false;
    continue;
  }
  const funded = await ensureFunded(w.public);
  const bal = await balance(w.public);
  const status = bal === null ? "NOT ON TESTNET" : Number(bal) < 20 ? "LOW" : "OK";
  if (status !== "OK") ok = false;
  log(`${status.padEnd(14)} ${w.name.padEnd(22)} ${w.public} ${bal ?? "-"} XLM${funded ? " (just funded)" : ""}`);
}

// keep the frontend's demo features in sync (.env is gitignored)
// VITE_DEMO_MEMBERS: public keys for "Add demo members"
// VITE_DEMO_WALLETS: "Name|SECRET,..." for the in-app Demo Mode (TESTNET ONLY: secrets end up in the bundle)
const setEnv = (text, key, value) => {
  const line = `${key}=${value}`;
  const re = new RegExp(`^${key}=.*$`, "m");
  return re.test(text) ? text.replace(re, line) : text.trimEnd() + "\n" + line + "\n";
};
const env = fs.readFileSync(paths.env, "utf8");
let next = setEnv(env, "VITE_DEMO_MEMBERS", members.map((m) => m.public).join(","));
next = setEnv(
  next,
  "VITE_DEMO_WALLETS",
  [`Organizer|${deployer.secret()}`, ...members.map((m) => `${m.name}|${m.secret}`)].join(","),
);
if (next !== env) {
  fs.writeFileSync(paths.env, next);
  log("updated VITE_DEMO_MEMBERS and VITE_DEMO_WALLETS in .env");
}

// importable secrets for Freighter (gitignored, testnet only)
const md = [
  "# Demo wallets (TESTNET ONLY, never commit, never use on mainnet)",
  "",
  "Import into Freighter: Settings > Add account > Import with secret key, network = Testnet.",
  "",
  "| Name | Public key | Secret key |",
  "|---|---|---|",
  `| Organizer (deployer, owns the contract deploy) | \`${deployer.publicKey()}\` | \`${deployer.secret()}\` |`,
  ...members.map((m) => `| ${m.name} | \`${m.public}\` | \`${m.secret}\` |`),
  "",
].join("\n");
fs.writeFileSync(path.join(projectRoot, "DEMO_WALLETS.local.md"), md);
log("wrote DEMO_WALLETS.local.md (gitignored)");

log(ok ? "ALL_WALLETS_OK" : "SOME_WALLETS_NEED_ATTENTION");
