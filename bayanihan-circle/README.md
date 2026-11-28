# Bayanihan Circle

**Paluwagan na hindi ka tatakbuhan.** A rotating savings circle (paluwagan) on Stellar, where a Soroban
smart contract holds the money and pays the pot automatically. The organizer never touches the funds.

Built for the Cryptita x Stellar hackathon (Solara Collectives).

| | |
|---|---|
| Network | Stellar testnet |
| Live contract | `CBVJXIGBAP6AGWHX4GF2P777BWQ74TF6NZXVACOU6TWZ5SYCYMMAYZVT` ([stellar.expert](https://stellar.expert/explorer/testnet/contract/CBVJXIGBAP6AGWHX4GF2P777BWQ74TF6NZXVACOU6TWZ5SYCYMMAYZVT)) |
| Token | Native XLM through its Stellar Asset Contract (computed in JS with `Asset.native().contractId(Networks.TESTNET)`) |
| Contract | Rust, `soroban-sdk` 22.0.8, crate `circle` |
| Frontend | Vite + React 18 + TypeScript, `@stellar/stellar-sdk` 17.4.0, Stellar Wallets Kit |
| Languages | English and Tagalog (switchable in the app) |
| Repo | https://github.com/Shibo326/cryptita-x-stellar |

## Problem
Millions of Filipinos save through **paluwagan**: a group pays a fixed amount every payday, and each
round one member takes home the whole pot. It's how families pay tuition, start sari-sari stores, and
cover emergencies without a bank. It runs on trust and a notebook, so:
- an organizer or an early recipient runs off with the money ("tinakbuhan"),
- records get lost or disputed, and nobody can prove who paid,
- the group can't grow beyond people who already know each other.

## Solution
Bayanihan Circle keeps the paluwagan everyone knows and takes out the trust problem:
1. **Bumuo ng circle.** The organizer sets the hulog (contribution) per round and the member order.
   Creating a circle moves no money.
2. **Maghulog bawat round.** Each member pays the hulog from their own wallet into the contract.
3. **Kusang payout.** When the last member pays, the contract sends the full pot (hulog x members) to
   that round's member in the same transaction. Nobody can withdraw early, including the organizer.

Every hulog and payout is public on-chain, so members get a verifiable savings history that can become
the start of a credit record for the unbanked.

## Why Stellar
Fees are a fraction of a centavo, settlement takes about 5 seconds, the asset contract works with XLM
and stablecoins (USDC), and Stellar anchors in the Philippines can cash out to banks and e-wallets.

## Business model
- 0.5 to 1% fee on each payout.
- Partner channels: cooperatives, OFW communities, and employee groups that already run paluwagan.
- Next: USDC circles, GCash/bank cash-out through anchors, SMS reminders, and a credit score from on-time hulog.

## Architecture
```
Browser (React + Stellar Wallets Kit)  --sign-->  Wallet (Freighter, xBull, etc.)
        |                                              
        | simulate / submit via Soroban RPC (testnet)
        v
Soroban contract BayanihanCircle  --token transfer-->  XLM Stellar Asset Contract
```
- The frontend reads state by simulating `get_circle`, `circle_count` and `latest_circles`.
- Writes (`create_circle`, `contribute`) are prepared with the SDK, signed by the user's wallet, and submitted to the RPC.
- A **demo mode** can sign with built-in testnet keys, so a presenter can play several members without
  switching wallets.

## Repository layout
```
bayanihan-circle/
  Cargo.toml                     workspace, soroban-sdk 22.0.8
  contracts/circle/src/lib.rs    contract + 6 unit tests
  PROJECT_STATE.md               frozen contract API and status log
  frontend/
    src/App.tsx                  main UI
    src/ui.tsx                   shared components and icons
    src/wallet.ts                wallet connection (Wallets Kit), network check
    src/sorobanClient.ts         contract reads/writes, XLM <-> stroops, error messages
    src/demo.ts                  demo personas (testnet keys from env)
    src/i18n.ts                  English / Tagalog strings
    scripts/lib.mjs              shared Node helpers (RPC, submit, read, friendbot)
    scripts/deploy.mjs           deploy wasm, create demo members, on-chain smoke test, write .env
    scripts/demo-pay.mjs         pay the hulog for demo members of a circle
    scripts/wallets.mjs          create/fund/health-check the 5 demo wallets
    vercel.json, .env.example
```

## Smart contract
`contracts/circle/src/lib.rs`, struct `BayanihanCircle`.

| Function | Auth | What it does |
|---|---|---|
| `create_circle(organizer, token, name, members, amount) -> u32` | organizer | Creates a circle. 2 to 12 unique members, name 1 to 60 bytes, amount > 0. Member order is the payout order. |
| `contribute(circle_id, member) -> bool` | member | Transfers `amount` from the member to the contract. Returns `true` if this hulog completed the round and paid the pot to `members[round]`. |
| `get_circle(id) -> Circle` | none | Reads one circle. |
| `circle_count() -> u32` | none | Number of circles. |
| `latest_circles(limit) -> Vec<Circle>` | none | Newest first, max 20. |

`Circle`: `id`, `name`, `organizer`, `token`, `members`, `amount` (i128, stroops), `round` (0-based; equals
`members.len()` when completed), `paid` (addresses paid in the current round), `payouts`, `completed`, `ledger`.
`Payout`: `round`, `to`, `amount`, `ledger`.

Errors: 1 BadName, 2 TooFewMembers, 3 TooManyMembers, 4 DuplicateMember, 5 InvalidAmount,
6 CircleNotFound, 7 NotMember, 8 AlreadyPaid, 9 Completed.

Events: `("created", organizer) -> id`, `("hulog", id, member) -> round`, `("payout", id, to) -> pot`.

Units: 1 XLM = 10,000,000 stroops.

Unit tests (6): input validation, outsider and double-hulog rejection, member auth required, last hulog pays
the pot, full cycle where everyone breaks even, `latest_circles` ordering.

## App features
- Browse recent circles and open one to see members, round progress ("ring" of who has paid), and payout history.
- Create a circle: name, hulog per round, ordered member list. Invalid input is explained inline.
- **Maghulog** (contribute) with the connected wallet. The last payer of a round triggers the automatic payout.
- Connect any Stellar Wallets Kit wallet, switch or log out. The app warns when the wallet is on Mainnet and
  blocks signing on the wrong network, with a re-check button.
- **Get test XLM** through Friendbot when the balance is empty.
- Demo personas (Aling Nena, Mang Tonyo, Ate Joy, Kuya Ben, Lola Rosa) with quick pay and auto-pay buttons.
- English and Tagalog UI.
- Wallet and contract errors are mapped to readable messages.

## Demo data on testnet
- Circle 0 "Barkada Paluwagan (demo)": completed, 3 rounds, 3 payouts, everyone breaks even.
- Circle 1 "Sari-sari Store Paluwagan": open, **reserved for the live demo**. Do not run `demo:pay` against it before presenting.
- Five demo wallets, each funded with about 10,000 testnet XLM: Aling Nena, Mang Tonyo, Ate Joy, Kuya Ben, Lola Rosa.
- The deployer/organizer account is `GB7DK2Y2SBFHGY7X2LCMKG4VKXBKVFJKJBL6SWCFEZIGJX6QJLQ2YTMF`.
- Secret keys live only in gitignored files (`.deployer.json`, `.demo-members.json`, `DEMO_WALLETS.local.md`).
  They are testnet keys. Never commit them and never reuse them on mainnet.

## Demo script (3 minutes)
1. Open the app. Connect a wallet set to **Testnet**, or use a demo persona. Click **Get test XLM** if the balance is empty.
2. Open **Barkada Paluwagan (demo)** to show a finished circle with its payout history.
3. **Start a circle**: add members, set the hulog (for example 5 XLM), and sign.
4. Click **Maghulog** as each member (or use quick pay and auto-pay for the demo personas).
   When the last member pays, the ring fills and the pot goes to the round's member automatically.
5. Open the transaction on stellar.expert to show the payout is on-chain.

## Setup

### Prerequisites
- Rust with the `wasm32v1-none` target (`rustup target add wasm32v1-none`)
- Node.js 18 or newer
- `@stellar/stellar-sdk` must be 14 or newer. Version 13 fails on current testnet with "Bad union switch: 4".

### Contract
```bash
cargo test                                   # 6 contract tests
cargo build --target wasm32v1-none --release # target/wasm32v1-none/release/circle.wasm
```

### Frontend and deploy
```bash
cd frontend
npm install
npm run deploy:contract   # deploys, creates demo members, runs an on-chain smoke test, writes .env
npm run dev               # http://127.0.0.1:5173
npm run build             # tsc -b && vite build
```
`deploy.mjs` uses the JS SDK and expects a funded testnet key in `.deployer.json` (fund it at
https://friendbot.stellar.org/?addr=G...). The Stellar CLI is not required.

### Environment variables (`frontend/.env`)
| Variable | Meaning |
|---|---|
| `VITE_CONTRACT_ID` | Deployed contract ID |
| `VITE_NETWORK` | `TESTNET` |
| `VITE_DEMO_MEMBERS` | Comma-separated demo `G...` addresses, used to prefill members |
| `VITE_DEMO_WALLETS` | Optional. `Name\|SECRET,Name\|SECRET,...` testnet keys for demo mode. Keys are parsed in the browser, so use throwaway testnet keys only. |

### Helper scripts (run from `frontend/`)
```bash
node scripts/wallets.mjs          # create/fund and health-check the 5 demo wallets
npm run demo:pay -- <circleId>    # pay the hulog for the demo members of a circle
```
`demo:pay` exits with "circle completed, nothing to pay" on a finished circle. Running it repeatedly on an
open circle advances rounds, so avoid it on circle 1.

## Deploy the frontend (Vercel)
```bash
cd frontend
npx vercel login
npx vercel --prod --yes --build-env VITE_CONTRACT_ID=CBVJXIGBAP6AGWHX4GF2P777BWQ74TF6NZXVACOU6TWZ5SYCYMMAYZVT --build-env VITE_NETWORK=TESTNET --build-env VITE_DEMO_MEMBERS=GDDLYYSBGQ53CJSRXB4GBSQ2HLOFAEPOX3LTZTJ6JD3GOW2L44BEGBRI,GCRDUPGWLEBG65SDNBN3SGLUNUQNTX3SO73NFNLYRX3XR7RATXTN7YML,GBWORMINBB3WFMTY6WJXWV5FLWHRXU6I6STSJMP6YM6T3ICPYVFODLCU
```
Vercel is not yet logged in on the dev machine, so the frontend is not deployed yet.

## Test status
Last full run:
- Contract: 6/6 tests pass.
- Demo wallets and testnet accounts: all healthy.
- Frontend build: **failing**. `tsc` reports 16 errors in `src/App.tsx` (undefined names such as
  `ConnectModal`, `modalOpen`, `freighterSigner`, and a missing `hasWallet` prop). This must be fixed
  before deploying.
- Not verified: real wallet popups, network-switch detection, and the Friendbot flow in a browser.

## Known limitations
- Testnet only. No audit.
- XLM only in the UI. The contract accepts any token address, but USDC is untested.
- No late-payment penalties, no way to cancel or refund an open circle, and the member list is fixed once created.
- Demo mode keys are bundled into the browser build, so it is for testnet demos only.

## Roadmap
USDC circles, anchor cash-out to GCash and banks, SMS reminders, on-time-hulog credit score, and a
protocol fee on payouts.
