/**
 * Stellar SDK wrapper for the Bayanihan Circle contract.
 *
 * - read() simulates a call from a throwaway account (no wallet needed).
 * - write() prepares a tx, has Freighter sign it, submits it and waits.
 */
import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { StellarWalletsKit } from "@creit-tech/stellar-wallets-kit/sdk";
import { t, type Key } from "./i18n";

const NETWORK = (import.meta.env.VITE_NETWORK ?? "TESTNET").toString().toUpperCase();
const CONTRACT_ID = (import.meta.env.VITE_CONTRACT_ID ?? "").toString().trim();

const NETWORKS = {
  TESTNET: { rpcUrl: "https://soroban-testnet.stellar.org", passphrase: Networks.TESTNET, explorer: "testnet" },
  MAINNET: { rpcUrl: "https://soroban.stellar.org", passphrase: Networks.PUBLIC, explorer: "public" },
} as const;
type NetworkKey = keyof typeof NETWORKS;

export const networkLabel: NetworkKey = NETWORK in NETWORKS ? (NETWORK as NetworkKey) : "TESTNET";
const config = NETWORKS[networkLabel];
export const networkPassphrase: string = config.passphrase;
export const contractId = CONTRACT_ID;
export const server = new rpc.Server(config.rpcUrl);

/** Native XLM Stellar Asset Contract id, computed rather than hardcoded. */
export const XLM_SAC_ID = Asset.native().contractId(networkPassphrase);

export const explorerTx = (hash: string) => `https://stellar.expert/explorer/${config.explorer}/tx/${hash}`;
export const explorerContract = (id: string) => `https://stellar.expert/explorer/${config.explorer}/contract/${id}`;

/* ---------- XLM <-> stroops (bigint, no floats) ---------- */
export const STROOPS = 10_000_000n;



/** Parse "12.5", ".5" or "5." into stroops. Returns null when invalid or not positive. */
export function xlmToStroops(input: string): bigint | null {
  const s = input.trim();
  const m = s.match(/^(\d*)(?:\.(\d{0,7}))?$/);
  if (!m || (!m[1] && !m[2])) return null;
  const v = BigInt(m[1] || "0") * STROOPS + BigInt((m[2] ?? "").padEnd(7, "0") || "0");
  return v > 0n ? v : null;
}

/** Format stroops as a trimmed XLM string, e.g. 125000000n -> "12.5". */
export function stroopsToXlm(v: bigint): string {
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const whole = abs / STROOPS;
  const frac = (abs % STROOPS).toString().padStart(7, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole.toLocaleString("en-US")}${frac ? "." + frac : ""}`;
}

/* ---------- argument helpers ---------- */
export const arg = {
  address: (a: string) => new Address(a).toScVal(),
  string: (s: string) => nativeToScVal(s, { type: "string" }),
  u32: (n: number) => nativeToScVal(n, { type: "u32" }),
  i128: (n: bigint) => nativeToScVal(n, { type: "i128" }),
  addressVec: (list: string[]) => xdr.ScVal.scvVec(list.map((a) => new Address(a).toScVal())),
};

/* ---------- contract types (frozen API) ---------- */
export interface Payout {
  round: number;
  to: string;
  amount: bigint;
  ledger: number;
}
export interface Circle {
  id: number;
  name: string;
  organizer: string;
  token: string;
  members: string[];
  amount: bigint;
  round: number;
  paid: string[];
  payouts: Payout[];
  completed: boolean;
  ledger: number;
}

const contract = () => {
  if (!CONTRACT_ID) throw new Error("VITE_CONTRACT_ID is not set.");
  if (!CONTRACT_ID.startsWith("C")) throw new Error("VITE_CONTRACT_ID must be a contract ID (starts with C).");
  return new Contract(CONTRACT_ID);
};

const CONTRACT_ERRORS: Record<number, Key> = { 1: "e1", 2: "e2", 3: "e3", 4: "e4", 5: "e5", 6: "e6", 7: "e7", 8: "e8", 9: "e9" };
export const explain = (raw: string) => {
  const m = raw.match(/Error\(Contract, #(\d+)\)/);
  if (m && CONTRACT_ERRORS[+m[1]]) return t(CONTRACT_ERRORS[+m[1]]);
  if (/op_underfunded|insufficient|balance is not sufficient/i.test(raw)) return t("eFunds");
  return raw;
};

/** Turn a wallet error (object, Error or string) into a friendly message. */
export const walletMessage = (err: unknown): string => {
  const raw =
    typeof err === "string"
      ? err
      : err && typeof err === "object" && "message" in err
        ? String((err as { message?: unknown }).message ?? "")
        : "";
  if (/clos|reject|declin|denied|cancel|dismiss/i.test(raw)) return t("eWalletCancel");
  return raw ? t("eWalletFail", { msg: raw }) : t("eWalletCancelOrFail");
};

const buildTx = (source: Account, method: string, args: xdr.ScVal[]) =>
  new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase })
    .addOperation(contract().call(method, ...args))
    .setTimeout(60)
    .build();

export async function read<T>(method: string, ...args: xdr.ScVal[]): Promise<T> {
  const throwaway = new Account(Keypair.random().publicKey(), "0");
  const sim = await server.simulateTransaction(buildTx(throwaway, method, args));
  if (rpc.Api.isSimulationError(sim)) throw new Error(explain(sim.error));
  const retval = sim.result?.retval;
  return (retval ? scValToNative(retval) : undefined) as T;
}

/** Something that can sign a prepared transaction XDR for one address. */
export type Signer = { address: string; sign: (xdr: string) => Promise<string> };

/** Signs through the wallet picked in the Stellar Wallets Kit (extension popup, Albedo window, ...). */
export const kitSigner = (address: string): Signer => ({
  address,
  sign: async (txXdr) => {
    let signed;
    try {
      signed = await StellarWalletsKit.signTransaction(txXdr, { networkPassphrase, address });
    } catch (e) {
      throw new Error(walletMessage(e));
    }
    if (!signed.signedTxXdr) throw new Error(walletMessage(null));
    if (signed.signerAddress && signed.signerAddress !== address) {
      throw new Error(t("eSigner"));
    }
    return signed.signedTxXdr;
  },
});

/** Signs locally with a keypair (testnet demo wallets only). */
export const keypairSigner = (kp: Keypair): Signer => ({
  address: kp.publicKey(),
  sign: async (txXdr) => {
    const tx = TransactionBuilder.fromXDR(txXdr, networkPassphrase);
    tx.sign(kp);
    return tx.toXDR();
  },
});

export async function write<T>(
  signer: Signer,
  method: string,
  ...args: xdr.ScVal[]
): Promise<{ value: T; hash: string }> {
  let account: Account;
  try {
    account = await server.getAccount(signer.address);
  } catch {
    throw new Error(t("eNoAccount", { net: networkLabel }));
  }

  let prepared;
  try {
    prepared = await server.prepareTransaction(buildTx(account, method, args));
  } catch (e) {
    throw new Error(explain(e instanceof Error ? e.message : String(e)));
  }

  const signedXdr = await signer.sign(prepared.toXDR());

  const signedTx = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);
  /* The RPC answers TRY_AGAIN_LATER when it is busy. Waiting on that hash would only time out, so resend. */
  let sent = await server.sendTransaction(signedTx);
  for (let i = 0; i < 6 && sent.status === "TRY_AGAIN_LATER"; i++) {
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    sent = await server.sendTransaction(signedTx);
  }
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") throw new Error(t("eRejected"));

  const deadline = Date.now() + 40_000;
  while (Date.now() < deadline) {
    try {
      const res = await server.getTransaction(sent.hash);
      if (res.status === "SUCCESS") {
        const value = (res.returnValue ? scValToNative(res.returnValue) : undefined) as T;
        return { value, hash: sent.hash };
      }
      if (res.status === "FAILED") throw new Error(t("eFailed"));
    } catch (e) {
      /* a transient RPC/parse error while polling must not abort a transaction that may still land */
      if (e instanceof Error && e.message === t("eFailed")) throw e;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(t("eTimeout"));
}
