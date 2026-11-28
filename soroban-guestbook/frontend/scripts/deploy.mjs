// Deploys contracts/guestbook to Stellar testnet with the JS SDK (no Stellar CLI needed),
// smoke-tests it on-chain, and writes frontend/.env.
// Usage (from frontend/): node scripts/deploy.mjs
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  Address, Contract, Keypair, Networks, Operation, TransactionBuilder, BASE_FEE,
  nativeToScVal, rpc, scValToNative,
} from "@stellar/stellar-sdk";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const wasmPath = path.join(root, "target", "wasm32v1-none", "release", "guestbook.wasm");
const keyFile = path.join(root, ".deployer.json"); // gitignored
const envFile = path.join(root, "frontend", ".env");

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const passphrase = Networks.TESTNET;
const log = (...a) => console.log("[deploy]", ...a);

async function getKeypair() {
  if (fs.existsSync(keyFile)) return Keypair.fromSecret(JSON.parse(fs.readFileSync(keyFile, "utf8")).secret);
  const kp = Keypair.random();
  fs.writeFileSync(keyFile, JSON.stringify({ public: kp.publicKey(), secret: kp.secret() }, null, 2));
  return kp;
}

async function ensureFunded(kp) {
  try { await server.getAccount(kp.publicKey()); return; } catch {}
  log("funding via friendbot", kp.publicKey());
  const r = await fetch(`https://friendbot.stellar.org/?addr=${kp.publicKey()}`);
  if (!r.ok) throw new Error(`friendbot ${r.status}: ${await r.text()}`);
}

async function submit(kp, op) {
  const account = await server.getAccount(kp.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(op).setTimeout(60).build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(kp);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") throw new Error("send error: " + JSON.stringify(sent.errorResult));
  for (let i = 0; i < 40; i++) {
    const res = await server.getTransaction(sent.hash);
    if (res.status === "SUCCESS") return { hash: sent.hash, rv: res.returnValue };
    if (res.status === "FAILED") throw new Error("tx failed " + sent.hash);
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("timeout " + sent.hash);
}

async function read(contractId, method, ...args) {
  const account = await server.getAccount((await getKeypair()).publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(new Contract(contractId).call(method, ...args)).setTimeout(60).build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  return scValToNative(sim.result.retval);
}

const kp = await getKeypair();
log("deployer", kp.publicKey());
await ensureFunded(kp);

const wasm = fs.readFileSync(wasmPath);
log("wasm bytes", wasm.length);
const up = await submit(kp, Operation.uploadContractWasm({ wasm }));
const wasmHash = scValToNative(up.rv);
log("uploaded wasm, hash", Buffer.from(wasmHash).toString("hex"), "tx", up.hash);

const created = await submit(kp, Operation.createCustomContract({
  address: new Address(kp.publicKey()),
  wasmHash: Buffer.from(wasmHash),
  salt: crypto.randomBytes(32),
}));
const contractId = Address.fromScVal(created.rv).toString();
log("CONTRACT_ID", contractId, "tx", created.hash);

// On-chain smoke test
const c = new Contract(contractId);
log("count before", await read(contractId, "count"));
const signed = await submit(kp, c.call("sign",
  new Address(kp.publicKey()).toScVal(),
  nativeToScVal("gm from deploy test", { type: "string" })));
log("sign returned id", scValToNative(signed.rv), "tx", signed.hash);
log("count after", await read(contractId, "count"));
const latest = await read(contractId, "latest", nativeToScVal(5, { type: "u32" }));
log("latest", JSON.stringify(latest, (_, v) => (typeof v === "bigint" ? v.toString() : v)));

fs.writeFileSync(envFile, `VITE_CONTRACT_ID=${contractId}\nVITE_NETWORK=TESTNET\n`);
log("wrote", envFile);
