/**
 * Real wallets through the Stellar Wallets Kit (Freighter/Varial, xBull, Albedo, Lobstr, Hana, Rabet, ...).
 * The kit renders its own wallet picker and remembers the selected wallet across reloads.
 */
import { useCallback, useEffect, useState } from "react";
import { StellarWalletsKit } from "@creit-tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit-tech/stellar-wallets-kit/modules/utils";
import { KitEventType, type Networks } from "@creit-tech/stellar-wallets-kit/types";
import { networkPassphrase } from "./sorobanClient";

StellarWalletsKit.init({
  modules: defaultModules(),
  network: networkPassphrase as Networks,
});

/** True when the error only means the user closed or declined a wallet dialog. */
export const isUserDismissal = (e: unknown): boolean => {
  const raw = e instanceof Error ? e.message : typeof e === "string" ? e : String((e as { message?: unknown })?.message ?? "");
  return /clos|cancel|reject|declin|denied|dismiss/i.test(raw);
};

/** The network the wallet itself reports, or null when the wallet can't tell. */
async function walletNetwork(): Promise<string | null> {
  try {
    const n = await StellarWalletsKit.getNetwork();
    return n.networkPassphrase || null;
  } catch {
    return null;
  }
}

export function useWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [walletNetworkPassphrase, setWalletNetwork] = useState<string | null>(null);

  /* restore a previous session and follow kit events */
  useEffect(() => {
    let alive = true;
    StellarWalletsKit.getAddress()
      .then((r) => alive && setAddress(r.address || null))
      .catch(() => {
        /* nothing connected yet */
      });
    const offState = StellarWalletsKit.on(KitEventType.STATE_UPDATED, (e) => {
      if (alive && e.payload.address) setAddress(e.payload.address);
    });
    const offDisconnect = StellarWalletsKit.on(KitEventType.DISCONNECT, () => {
      if (!alive) return;
      setAddress(null);
      setWalletNetwork(null);
    });
    return () => {
      alive = false;
      offState();
      offDisconnect();
    };
  }, []);

  /* the wallet's own network: check on connect, on kit state changes and whenever the tab regains focus */
  useEffect(() => {
    if (!address) return;
    let alive = true;
    const check = () => void walletNetwork().then((p) => alive && setWalletNetwork(p));
    check();
    window.addEventListener("focus", check);
    const poll = window.setInterval(check, 4000); // picks up a network switch inside the extension
    const offState = StellarWalletsKit.on(KitEventType.STATE_UPDATED, check);
    return () => {
      alive = false;
      window.clearInterval(poll);
      window.removeEventListener("focus", check);
      offState();
    };
  }, [address]);

  /** Re-reads the address and network straight from the wallet (the "Re-check" button). */
  const recheck = useCallback(async () => {
    try {
      const { address: a } = await StellarWalletsKit.fetchAddress();
      if (a) setAddress(a);
    } catch {
      /* wallet not ready: still re-read the network below */
    }
    setWalletNetwork(await walletNetwork());
  }, []);

  /** Opens the kit's wallet picker. Resolves null when the user closes it. */
  const connect = useCallback(async (): Promise<string | null> => {
    setConnecting(true);
    try {
      const { address: a } = await StellarWalletsKit.authModal();
      setAddress(a);
      return a;
    } catch (e) {
      if (isUserDismissal(e)) return null;
      throw e;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await StellarWalletsKit.disconnect();
    } finally {
      setAddress(null);
      setWalletNetwork(null);
    }
  }, []);

  return { address, connecting, connect, disconnect, recheck, walletNetworkPassphrase };
}
