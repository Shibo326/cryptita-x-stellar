/**
 * Demo members ("testnet bots"). VITE_DEMO_WALLETS="Name|SECRET,Name|SECRET,..." (testnet keys only).
 * Secrets are parsed into keypairs and never logged or rendered.
 */
import { Keypair } from "@stellar/stellar-sdk";

export interface Persona {
  name: string;
  address: string;
  keypair: Keypair;
}

const parse = (raw: string): Persona[] => {
  const out: Persona[] = [];
  raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((entry, i) => {
      const [name, secret] = entry.split("|").map((x) => x?.trim());
      try {
        if (!name || !secret) throw new Error("bad entry");
        const keypair = Keypair.fromSecret(secret);
        out.push({ name, address: keypair.publicKey(), keypair });
      } catch {
        console.warn(`VITE_DEMO_WALLETS: skipped invalid entry #${i + 1}`);
      }
    });
  return out;
};

export const personas: Persona[] = parse((import.meta.env.VITE_DEMO_WALLETS ?? "").toString());
export const demoAvailable = personas.length > 0;
export const ORGANIZER = personas.find((p) => p.name.toLowerCase() === "organizer");

const byAddress = new Map(personas.map((p) => [p.address, p]));
export const personaOf = (address: string) => byAddress.get(address);
export const personaNamed = (name: string) => personas.find((p) => p.name === name);

/** Persona name for an address, or null. */
export const nameOf = (address: string): string | null => byAddress.get(address)?.name ?? null;

/** Persisted identity: "demo:<Name>" or "wallet" (the connected real wallet). */
const KEY = "bayanihan.identity.v2";
export const loadIdentity = (): string => {
  try {
    return localStorage.getItem(KEY) ?? "wallet";
  } catch {
    return "wallet";
  }
};
export const saveIdentity = (v: string) => {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* storage unavailable */
  }
};

export const REDUCED_MOTION =
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
