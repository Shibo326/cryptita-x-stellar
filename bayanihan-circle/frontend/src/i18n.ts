/**
 * English / Tagalog strings.
 *
 * t("key", { var }) reads the current language at call time, so it also works in
 * plain modules (sorobanClient error messages). Components re-render through
 * useLang(), which App calls at the top of the tree.
 */
import { useSyncExternalStore } from "react";

export type Lang = "en" | "tl";

const en = {
  langLabel: "Language",
  you: "You",
  youBadge: "you",

  /* top bar */
  getXlm: "Get test XLM",
  demoTag: "demo",
  switchWallet: "Switch",
  logout: "Log out",
  connect: "Connect wallet",
  netWrong: "Wrong network.",
  netOn: "Your wallet is on",
  netMainnet: "Mainnet",
  netOther: "another network",
  netRuns: ", but this app runs on",
  netFreighter: "open the extension, click the network name at the top (it says “Main Net”) and choose",
  netClears: ". The warning clears by itself within a few seconds.",
  netDemo1: "Can't switch? Pick a",
  netDemo2: "demo member",
  netDemo3: "below to try the app without your own wallet.",
  recheck: "Re-check",

  /* hero */
  eyebrow: "Paluwagan · on Stellar",
  heroA: "A savings circle",
  heroB: "no one can run off with.",
  heroP:
    "A smart contract holds the money, not the organizer. The pot goes out automatically once everyone has paid.",
  step1: "Start a circle",
  step2: "Contribute each round",
  step3: "Automatic payout",

  /* stats */
  statsLabel: "Network activity",
  statCircles: "Circles",
  statMembers: "Members",
  statPaid: "XLM paid out",

  /* setup */
  setupTitle: "Setup needed",
  setup1: "No contract is configured yet. Deploy it with",
  setup2: ", or set",
  setup3: "in",
  setup4: "and restart.",

  /* create form */
  startTitle: "Start a circle",
  fName: "Circle name",
  fNamePh: "e.g. Barkada Savings 2025",
  fAmount: "Contribution per round (XLM)",
  fMembers: "Members",
  fOrder: "Order = payout order",
  fAddrPh: "G… address",
  removeMember: "Remove member {n}",
  addMember: "Add member",
  addMe: "Add me",
  addDemo: "Add demo members",
  sumPot: "Pot per round",
  sumRounds: "Rounds",
  sumNote: "Each member puts in {amt} XLM in total and receives the pot once.",
  sumEmpty: "Enter a contribution and at least 2 members to see the summary.",
  waitingTx: "Waiting for the transaction…",
  create: "Create circle",
  connectToCreate: "Connect wallet to create",
  blocked1:
    "Your wallet is still on Mainnet, so Create is disabled. In Freighter, open the extension, click “Main Net” at the top and choose",
  blocked2: ", then",
  fixFirst: "Fix this first: {msg}",

  /* validation */
  pNameEmpty: "Give the circle a name.",
  pNameLong: "The name is too long (60 bytes max).",
  amountHint: "Enter an amount like 10 or 2.5 (max 7 decimals).",
  pMin: "Add at least 2 members.",
  pMax: "Up to 12 members only.",
  pBlank: "A member row is empty. Fill it in or remove it.",
  pInvalid: "One of the members is not a valid G… address.",
  pDup: "A member is listed twice.",

  /* circle list */
  circlesTitle: "Circles",
  circlesEmpty: "No circles yet. Create your first one above.",
  badgeMine: "You're in",
  completed: "Completed",
  itemMeta: "#{id} · {n} members · {amt} XLM per round",

  /* detail */
  dEmptyTitle: "Pick a circle",
  dEmptyBody: "Select a circle from the list to see who has paid and who gets the pot next.",
  dDone: "This circle is finished. Everyone has received the pot.",
  dConnect: "Connect wallet to contribute",
  dNotMember: "You are not a member of this circle.",
  dPaid: "You have paid this round",
  dPay: "Contribute · {amt} XLM",
  dOrganizer: "Circle #{id} · organizer {who}",
  dRound: "Round {r} of {n}",
  dPaidCount: "{p}/{n} paid",
  dMembers: "Members · payout order",
  chipGot: "Received pot",
  chipNext: "Next pot",
  chipPaid: "Paid",
  chipWaiting: "Waiting",
  dHistory: "Payout history",
  dHistoryEmpty: "No payouts yet. They appear here once the first round is complete.",
  thRound: "Round",
  thTo: "To",
  thAmount: "Amount",
  thLedger: "Ledger",
  viewExpert: "View contract on stellar.expert",
  viewContract: "View contract",
  viewTx: "View tx",
  footNet: "Soroban on Stellar {net}",

  /* ring + activity */
  ringAria: "Circle of members",
  ringCollected: "Collected this round",
  ringOf: "of {amt} · for {who}",
  ringAll: "Everyone received the pot",
  actTitle: "Activity",
  actEmpty: "No activity yet. Every contribution and payout shows up here live.",
  actPaid: "paid {amt} XLM",
  actPot: "Pot of {amt} XLM",
  actSeen: "seen on chain",
  actLedger: "ledger {n}",

  /* demo stage */
  stageTitle: "Demo members (testnet bots)",
  stageHint: "Click a bot to act as them, no popups.",
  stageHintWallet: "Quick demo circle puts your connected wallet first, so you receive the first pot.",
  stageHintNoWallet: "Connect a wallet to be part of the demo circle.",
  quickWorking: "Creating…",
  quickBtn: "Quick demo circle",
  autoBusyBtn: "Auto-playing…",
  autoBtn: "Auto-play round",
  noAccount: "no account",

  /* toasts + captions */
  fundBusy: "Getting test XLM…",
  fundFail: "Friendbot failed. Try again later.",
  fundOk: "You got 10,000 test XLM!",
  potSent: "Pot of {amt} XLM sent to {who}!",
  createBusy: "Creating the circle…",
  createBusySign: "Creating the circle… approve it in your wallet.",
  createOk: "Circle #{id} created!",
  payBusy: "Sending your contribution…",
  payBusySign: "Sending your contribution… approve it in your wallet.",
  payOk: "Contribution received. Thank you!",
  quickNeed: "At least 2 demo members are needed.",
  quickBusy: "The organizer is creating the circle…",
  quickOk: "Demo circle #{id} created!",
  autoDone: "This circle is already finished.",
  autoNone: "No demo member still needs to pay in this circle.",
  autoPaying: "{name} is paying…",
  autoPaid: "{name} paid.",
  autoPayingMany: "{n} members are paying at the same time…",
  autoFinished: "Auto-play finished.",
  autoStopped: "Stopped: {msg}",

  /* errors */
  e1: "The name must be 1 to 60 bytes.",
  e2: "At least 2 members are needed.",
  e3: "Up to 12 members only.",
  e4: "A member is listed twice.",
  e5: "The contribution must be more than 0.",
  e6: "This circle was not found.",
  e7: "You are not a member of this circle.",
  e8: "You already paid this round.",
  e9: "This circle is already finished.",
  eFunds: "Your XLM balance is too low.",
  eWalletCancel: "Signing was cancelled in the wallet.",
  eWalletFail: "The wallet failed: {msg}",
  eWalletCancelOrFail: "Signing was cancelled or failed in the wallet.",
  eSigner: "A different account signed than the one connected. Pick the right account in your wallet.",
  eNoAccount: "This wallet has no account on {net} yet. Get test XLM first.",
  eRejected: "The network rejected the transaction.",
  eFailed: "The transaction failed on-chain.",
  eTimeout: "Timed out waiting for confirmation.",
};

export type Key = keyof typeof en;

const tl: Record<Key, string> = {
  langLabel: "Wika",
  you: "Ikaw",
  youBadge: "ikaw",

  getXlm: "Kumuha ng test XLM",
  demoTag: "demo",
  switchWallet: "Palitan",
  logout: "Mag-log out",
  connect: "I-connect ang wallet",
  netWrong: "Maling network.",
  netOn: "Ang wallet mo ay nasa",
  netMainnet: "Mainnet",
  netOther: "ibang network",
  netRuns: ", pero tumatakbo ang app na ito sa",
  netFreighter: "buksan ang extension, i-click ang pangalan ng network sa itaas (nakasulat na “Main Net”) at piliin ang",
  netClears: ". Kusang mawawala ang babalang ito sa loob ng ilang segundo.",
  netDemo1: "Hindi makapagpalit? Pumili ng",
  netDemo2: "demo member",
  netDemo3: "sa ibaba para masubukan ang app kahit walang sariling wallet.",
  recheck: "Suriin ulit",

  eyebrow: "Paluwagan · sa Stellar",
  heroA: "Paluwagan na",
  heroB: "hindi ka tatakbuhan.",
  heroP:
    "Ang smart contract ang may hawak ng pera, hindi ang organizer. Kusang ipinapadala ang pot kapag nakapaghulog na ang lahat.",
  step1: "Bumuo ng circle",
  step2: "Maghulog bawat round",
  step3: "Kusang payout",

  statsLabel: "Aktibidad sa network",
  statCircles: "Mga circle",
  statMembers: "Mga miyembro",
  statPaid: "XLM na naipamahagi",

  setupTitle: "Kailangan i-setup",
  setup1: "Wala pang naka-configure na contract. I-deploy ito gamit ang",
  setup2: ", o i-set ang",
  setup3: "sa",
  setup4: "at i-restart.",

  startTitle: "Bumuo ng circle",
  fName: "Pangalan ng circle",
  fNamePh: "hal. Barkada Ipon 2025",
  fAmount: "Hulog bawat round (XLM)",
  fMembers: "Mga miyembro",
  fOrder: "Pagkakasunod = pagkakasunod ng payout",
  fAddrPh: "G… address",
  removeMember: "Alisin ang miyembro {n}",
  addMember: "Magdagdag ng miyembro",
  addMe: "Idagdag ako",
  addDemo: "Idagdag ang demo members",
  sumPot: "Pot bawat round",
  sumRounds: "Mga round",
  sumNote: "Bawat miyembro ay maghuhulog ng kabuuang {amt} XLM at tatanggap ng pot nang isang beses.",
  sumEmpty: "Lagyan ng hulog at hindi bababa sa 2 miyembro para makita ang buod.",
  waitingTx: "Hinihintay ang transaction…",
  create: "Gumawa ng circle",
  connectToCreate: "I-connect ang wallet para gumawa",
  blocked1:
    "Naka-Mainnet pa ang wallet mo, kaya naka-disable ang paggawa. Sa Freighter, buksan ang extension, i-click ang “Main Net” sa itaas at piliin ang",
  blocked2: ", tapos",
  fixFirst: "Ayusin muna: {msg}",

  pNameEmpty: "Lagyan ng pangalan ang circle.",
  pNameLong: "Masyadong mahaba ang pangalan (hanggang 60 bytes).",
  amountHint: "Maglagay ng halaga gaya ng 10 o 2.5 (hanggang 7 decimal).",
  pMin: "Kailangan ng hindi bababa sa 2 miyembro.",
  pMax: "Hanggang 12 miyembro lang.",
  pBlank: "May blangkong miyembro. Punan o alisin ito.",
  pInvalid: "May miyembrong hindi wastong G… address.",
  pDup: "May dobleng miyembro sa listahan.",

  circlesTitle: "Mga circle",
  circlesEmpty: "Wala pang circle. Gumawa ng una mo sa itaas.",
  badgeMine: "Kasali ka",
  completed: "Tapos na",
  itemMeta: "#{id} · {n} miyembro · {amt} XLM na hulog",

  dEmptyTitle: "Pumili ng circle",
  dEmptyBody: "Pumili ng circle sa listahan para makita kung sino na ang nakapaghulog at sino ang susunod na tatanggap ng pot.",
  dDone: "Tapos na ang circle. Lahat ay nakatanggap na ng pot.",
  dConnect: "I-connect ang wallet para maghulog",
  dNotMember: "Hindi ka kasali sa circle na ito.",
  dPaid: "Bayad ka na ngayong round",
  dPay: "Maghulog · {amt} XLM",
  dOrganizer: "Circle #{id} · organizer si {who}",
  dRound: "Round {r} sa {n}",
  dPaidCount: "{p}/{n} bayad na",
  dMembers: "Mga miyembro · pagkakasunod ng payout",
  chipGot: "Nakatanggap na",
  chipNext: "Susunod sa pot",
  chipPaid: "Bayad na",
  chipWaiting: "Hinihintay",
  dHistory: "Kasaysayan ng payout",
  dHistoryEmpty: "Wala pang payout. Lalabas dito kapag kumpleto na ang unang round.",
  thRound: "Round",
  thTo: "Para kay",
  thAmount: "Halaga",
  thLedger: "Ledger",
  viewExpert: "Tingnan ang contract sa stellar.expert",
  viewContract: "Tingnan ang contract",
  viewTx: "Tingnan ang tx",
  footNet: "Soroban sa Stellar {net}",

  ringAria: "Bilog ng mga miyembro",
  ringCollected: "Naipon ngayong round",
  ringOf: "sa {amt} · para kay {who}",
  ringAll: "Lahat ay nakatanggap na ng pot",
  actTitle: "Aktibidad",
  actEmpty: "Wala pang galaw. Lalabas dito ang bawat hulog at payout, live.",
  actPaid: "naghulog ng {amt} XLM",
  actPot: "Pot na {amt} XLM",
  actSeen: "nakita sa chain",
  actLedger: "ledger {n}",

  stageTitle: "Mga demo member (testnet bots)",
  stageHint: "I-click ang bot para kumilos bilang sila, walang popup.",
  stageHintWallet: "Sa Quick demo circle, mauuna ang naka-connect mong wallet, kaya ikaw ang tatanggap ng unang pot.",
  stageHintNoWallet: "I-connect ang wallet para makasali sa demo circle.",
  quickWorking: "Ginagawa…",
  quickBtn: "Quick demo circle",
  autoBusyBtn: "Nag-a-auto-play…",
  autoBtn: "I-auto-play ang round",
  noAccount: "walang account",

  fundBusy: "Kumukuha ng test XLM…",
  fundFail: "Nabigo ang Friendbot. Subukan ulit mamaya.",
  fundOk: "Nakakuha ka ng 10,000 test XLM!",
  potSent: "Naipadala ang pot na {amt} XLM kay {who}!",
  createBusy: "Ginagawa ang circle…",
  createBusySign: "Ginagawa ang circle… pirmahan sa wallet.",
  createOk: "Nagawa na ang circle #{id}!",
  payBusy: "Nagpapadala ng hulog…",
  payBusySign: "Nagpapadala ng hulog… pirmahan sa wallet.",
  payOk: "Natanggap ang hulog. Salamat!",
  quickNeed: "Kailangan ng hindi bababa sa 2 demo member.",
  quickBusy: "Ginagawa ng organizer ang circle…",
  quickOk: "Nagawa na ang demo circle #{id}!",
  autoDone: "Tapos na ang circle na ito.",
  autoNone: "Walang demo member na kailangan pang maghulog dito.",
  autoPaying: "Naghuhulog si {name}…",
  autoPaid: "Nakapaghulog na si {name}.",
  autoPayingMany: "Sabay-sabay naghuhulog ang {n} miyembro…",
  autoFinished: "Tapos na ang auto-play.",
  autoStopped: "Huminto: {msg}",

  e1: "Ang pangalan ay dapat 1 hanggang 60 bytes.",
  e2: "Kailangan ng hindi bababa sa 2 miyembro.",
  e3: "Hanggang 12 miyembro lang.",
  e4: "May dobleng miyembro sa listahan.",
  e5: "Dapat higit sa 0 ang hulog.",
  e6: "Hindi mahanap ang circle na ito.",
  e7: "Hindi ka kasali sa circle na ito.",
  e8: "Nakapaghulog ka na ngayong round.",
  e9: "Tapos na ang circle na ito.",
  eFunds: "Kulang ang XLM balance mo.",
  eWalletCancel: "Na-cancel ang pag-sign sa wallet.",
  eWalletFail: "Nabigo ang wallet: {msg}",
  eWalletCancelOrFail: "Na-cancel o nabigo ang pag-sign sa wallet.",
  eSigner: "Iba ang account na pumirma kaysa sa naka-connect. Piliin ang tamang account sa wallet.",
  eNoAccount: "Wala pang account ang wallet na ito sa {net}. Kumuha muna ng test XLM.",
  eRejected: "Tinanggihan ng network ang transaction.",
  eFailed: "Pumalya ang transaction on-chain.",
  eTimeout: "Naubos ang oras sa paghihintay ng kumpirmasyon.",
};

const DICT: Record<Lang, Record<Key, string>> = { en, tl };
const STORAGE_KEY = "bayanihan.lang";

const initial = (): Lang => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "tl") return saved;
  } catch {
    /* storage unavailable */
  }
  const nav = typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "";
  return nav.startsWith("fil") || nav.startsWith("tl") ? "tl" : "en";
};

let lang: Lang = initial();
const listeners = new Set<() => void>();
const applyHtmlLang = () => {
  if (typeof document !== "undefined") document.documentElement.lang = lang === "tl" ? "fil" : "en";
};
applyHtmlLang();

export const getLang = () => lang;

export function setLang(next: Lang) {
  if (next === lang) return;
  lang = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* storage unavailable */
  }
  applyHtmlLang();
  listeners.forEach((fn) => fn());
}

/** Translate a key, filling {placeholders} from vars. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  const s = DICT[lang][key] ?? en[key];
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/** Subscribe a component to language changes. */
export function useLang(): [Lang, (l: Lang) => void] {
  const current = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getLang,
    getLang,
  );
  return [current, setLang];
}
