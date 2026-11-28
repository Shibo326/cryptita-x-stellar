// Shared node helpers for deploy.mjs and demo-pay.mjs (Stellar testnet, JS SDK only).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  Address, Asset, Contract, Keypair, Networks, TransactionBuilder, BASE_FEE,
  nativeToScVal, rpc, scValToNative, xdr,
} from "@stellar/stellar-sdk";

const here = path.dirname(fileURLToPath(import.meta.url));
export const projectRoot = path.resolve(here, "..", ".."); // bayanihan-circle/
export const frontendRoot = path.resolve(here, "..");
export const paths = {
  wasm: path.join(projectRoot, "target", "wasm32v1-none", "release", "circle.wasm"),
  deployer: path.join(projectRoot, ".deployer.json"),
  members: path.join(projectRoot, ".demo-members.json"),
  env: path.join(frontendRoot, ".env"),
};

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const server = new rpc.Server(RPC_URL);
export const passphrase = Networks.TESTNET;
export const XLM_SAC = Asset.native().contractId(Networks.TESTNET);
export const log = (...a) => console.log("[bc]", ...a);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- arg helpers
export const addr = (a) => new Address(a).toScVal();
export const str = (s) => nativeToScVal(s, { type: "string" });
export const u32 = (n) => nativeToScVal(n, { type: "u32" });
export const i128 = (n) => nativeToScVal(BigInt(n), { type: "i128" });
export const addrVec = (list) => xdr.ScVal.scvVec(list.map(addr));

export const jsonSafe = (v) => JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x.toString() : x));

export function loadDeployer() {
  return Keypair.fromSecret(JSON.parse(fs.readFileSync(paths.deployer, "utf8")).secret);
}

export async function ensureFunded(publicKey) {
  try { await server.getAccount(publicKey); return false; } catch {}
  const r = await fetch(`https://friendbot.stellar.org/?addr=${publicKey}`);
  if (!r.ok) throw new Error(`friendbot ${r.status}: ${await r.text()}`);
  for (let i = 0; i < 20; i++) {
    try { await server.getAccount(publicKey); return true; } catch { await sleep(1000); }
  }
  throw new Error("account not visible after friendbot: " + publicKey);
}

/** prepare, sign, send, poll. Returns { hash, returnValue } (returnValue is an xdr.ScVal or undefined). */
export async function submit(keypair, operation) {
  const account = await server.getAccount(keypair.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(operation).setTimeout(60).build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(keypair);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") throw new Error("send error: " + sent.errorResult?.toXDR?.("base64"));
  for (let i = 0; i < 60; i++) {
    const res = await server.getTransaction(sent.hash);
    if (res.status === "SUCCESS") return { hash: sent.hash, returnValue: res.returnValue };
    if (res.status === "FAILED") throw new Error("tx failed " + sent.hash);
    await sleep(1500);
  }
  throw new Error("timeout waiting for " + sent.hash);
}

/** Simulate a read-only call and return the native JS value. */
export async function read(contractId, method, ...args) {
  const kp = loadDeployer();
  const account = await server.getAccount(kp.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(new Contract(contractId).call(method, ...args)).setTimeout(60).build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  return scValToNative(sim.result.retval);
}

/** Invoke a contract method as `keypair`; returns { hash, value } with value converted to native. */
export async function invoke(keypair, contractId, method, ...args) {
  const r = await submit(keypair, new Contract(contractId).call(method, ...args));
  return { hash: r.hash, value: r.returnValue ? scValToNative(r.returnValue) : undefined };
}

export function readContractIdFromEnv() {
  const m = fs.readFileSync(paths.env, "utf8").match(/^VITE_CONTRACT_ID=(.+)$/m);
  if (!m) throw new Error("VITE_CONTRACT_ID not found in " + paths.env);
  return m[1].trim();
}
