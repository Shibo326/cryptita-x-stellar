// Deploys circle.wasm to Stellar testnet, runs an on-chain smoke test, writes frontend/.env.
// Usage (from frontend/): node scripts/deploy.mjs
import fs from "node:fs";
import crypto from "node:crypto";
import { Address, Keypair, Operation, scValToNative } from "@stellar/stellar-sdk";
import {
  paths, log, loadDeployer, ensureFunded, submit, invoke, read, jsonSafe,
  addr, str, u32, i128, addrVec, XLM_SAC,
} from "./lib.mjs";

const DEMO_NAMES = ["Aling Nena", "Mang Tonyo", "Ate Joy"];
const XLM = 10_000_000n;

function loadOrCreateMembers() {
  if (fs.existsSync(paths.members)) return JSON.parse(fs.readFileSync(paths.members, "utf8"));
  const list = DEMO_NAMES.map((name) => {
    const kp = Keypair.random();
    return { name, public: kp.publicKey(), secret: kp.secret() };
  });
  fs.writeFileSync(paths.members, JSON.stringify(list, null, 2));
  return list;
}

function check(label, actual, expected) {
  const a = typeof actual === "bigint" ? actual.toString() : String(actual);
  const e = typeof expected === "bigint" ? expected.toString() : String(expected);
  const ok = a === e;
  log(`CHECK ${label}: got ${a}, expected ${e} -> ${ok ? "OK" : "MISMATCH"}`);
  if (!ok) throw new Error(`smoke test mismatch: ${label}`);
}

const deployer = loadDeployer();
log("deployer", deployer.publicKey());
if (await ensureFunded(deployer.publicKey())) log("funded deployer via friendbot");

const members = loadOrCreateMembers();
const kps = members.map((m) => Keypair.fromSecret(m.secret));
for (const m of members) {
  const funded = await ensureFunded(m.public);
  log(`demo member ${m.name} ${m.public}`, funded ? "(funded via friendbot)" : "(already funded)");
}
const [nena, tonyo, joy] = members;
const [nenaKp, tonyoKp, joyKp] = kps;

const wasm = fs.readFileSync(paths.wasm);
log("wasm bytes", wasm.length);
const up = await submit(deployer, Operation.uploadContractWasm({ wasm }));
log("uploaded wasm, hash", Buffer.from(scValToNative(up.returnValue)).toString("hex"), "tx", up.hash);

const created = await submit(deployer, Operation.createCustomContract({
  address: new Address(deployer.publicKey()),
  wasmHash: Buffer.from(scValToNative(up.returnValue)),
  salt: crypto.randomBytes(32),
}));
const contractId = Address.fromScVal(created.returnValue).toString();
log("CONTRACT_ID", contractId, "tx", created.hash);
log("XLM token SAC", XLM_SAC);

// ---- smoke test circle 1
const c1 = await invoke(deployer, contractId, "create_circle",
  addr(deployer.publicKey()), addr(XLM_SAC), str("Barkada Paluwagan (demo)"),
  addrVec([nena.public, tonyo.public, joy.public]), i128(10n * XLM));
log("create_circle 'Barkada Paluwagan (demo)' -> id", c1.value, "tx", c1.hash);
check("first circle id", c1.value, 0);
const id1 = Number(c1.value);

for (const [who, kp, expected] of [[tonyo, tonyoKp, false], [joy, joyKp, false], [nena, nenaKp, true]]) {
  const r = await invoke(kp, contractId, "contribute", u32(id1), addr(who.public));
  log(`contribute ${who.name} -> payout fired: ${r.value}`, "tx", r.hash);
  check(`contribute(${who.name}) returns`, r.value, expected);
}

const circle = await read(contractId, "get_circle", u32(id1));
log("get_circle", jsonSafe(circle));
check("round", circle.round, 1);
check("payouts[0].to is Aling Nena", circle.payouts[0].to, nena.public);
check("payouts[0].amount", circle.payouts[0].amount, 30n * XLM);

// ---- open circle for the live demo
const c2 = await invoke(deployer, contractId, "create_circle",
  addr(deployer.publicKey()), addr(XLM_SAC), str("Sari-sari Store Paluwagan"),
  addrVec([tonyo.public, joy.public]), i128(5n * XLM));
log("create_circle 'Sari-sari Store Paluwagan' -> id", c2.value, "tx", c2.hash);
log("circle_count", await read(contractId, "circle_count"));

fs.writeFileSync(paths.env,
  `VITE_CONTRACT_ID=${contractId}\nVITE_NETWORK=TESTNET\nVITE_DEMO_MEMBERS=${members.map((m) => m.public).join(",")}\n`);
log("wrote", paths.env);
log("DEPLOY_OK");
