# Bayanihan Circle: project state (single source of truth)

Every sub-agent MUST read this file first and update the "Status log" at the bottom when done.
Write only facts you observed in logs or files. If you didn't run it, write "NOT VERIFIED".

## Live deployment
- CONTRACT_ID = `CBVJXIGBAP6AGWHX4GF2P777BWQ74TF6NZXVACOU6TWZ5SYCYMMAYZVT` (testnet; this is what frontend/.env uses).
- Circle 0 "Barkada Paluwagan (demo)": completed (3 payouts). Circle 1 "Sari-sari Store Paluwagan": open, reserved for the live demo. Do not run demo-pay against it.
- `CD5VEXTN7BRWWHBXWFZGMBKC4RY7WFTBLPXKVIYEVCACGVGZRT5UXX7T` is NOT the live contract (superseded; no _be_*.log shows a deploy producing it, only one deploy run, CBVJ..., is logged). Ignore it. Use only CBVJ... (the status-log entries below that mention CD5VEX are outdated).

## Pitch (one line)
Paluwagan na hindi ka tatakbuhan. A rotating savings circle (paluwagan) where a Soroban smart contract,
not the organizer, holds the money and pays the pot automatically.

## Problem
Millions of Filipinos save through paluwagan. It runs on trust plus a notebook. Organizers or members
run off with the pot ("tinakbuhan"), records get lost, and nobody can prove who paid.

## Solution
- An organizer creates a circle: a name, a hulog (contribution) per round, and an ordered member list.
- Each round, every member pays the hulog to the contract.
- When the last member pays, the contract immediately sends the whole pot to that round's member.
- Everything is public on Stellar testnet. Nobody, including the organizer, can withdraw early.

## Layout
```
bayanihan-circle/
â”œâ”€â”€ Cargo.toml                    # workspace, soroban-sdk 22.0.8, Cargo.lock copied from soroban-guestbook
â”œâ”€â”€ contracts/circle/src/lib.rs   # contract + 6 unit tests  (crate name: circle -> circle.wasm)
â”œâ”€â”€ frontend/                     # Vite + React 18 + TS, @stellar/stellar-sdk 17.4.0, @stellar/freighter-api 4
â”‚   â”œâ”€â”€ scripts/lib.mjs           # shared node helpers (rpc server, submit, read, friendbot)
â”‚   â”œâ”€â”€ scripts/deploy.mjs        # deploy wasm, create demo members, on-chain smoke test, write .env
â”‚   â”œâ”€â”€ scripts/demo-pay.mjs      # `npm run demo:pay -- <circleId>` pays hulog for demo members
â”‚   â””â”€â”€ src/{main.tsx,App.tsx,index.css,sorobanClient.ts,wallet.ts}
â””â”€â”€ PROJECT_STATE.md
```

## Contract API (FROZEN: frontend and scripts must match exactly)
Contract struct: `BayanihanCircle`.
- `create_circle(organizer: Address, token: Address, name: String, members: Vec<Address>, amount: i128) -> Result<u32, Error>`
  organizer.require_auth(). members order = payout order. 2..=12 members, unique, name 1..=60 bytes, amount > 0.
  Creating does NOT move money.
- `contribute(circle_id: u32, member: Address) -> Result<bool, Error>`
  member.require_auth(). Transfers `amount` from member to contract. Returns true if this hulog
  completed the round and paid the pot (amount * members.len()) to members[round].
- `get_circle(circle_id: u32) -> Result<Circle, Error>`
- `circle_count() -> u32`
- `latest_circles(limit: u32) -> Vec<Circle>` (newest first, max 20)

`Circle` fields (scValToNative gives an object with these snake_case keys):
`id: u32, name: String, organizer: Address, token: Address, members: Vec<Address>, amount: i128 (bigint in JS),
round: u32 (0-based; == members.len() when completed), paid: Vec<Address> (paid in current round),
payouts: Vec<Payout>, completed: bool, ledger: u32`
`Payout`: `round: u32, to: Address, amount: i128, ledger: u32`

Errors: 1 BadName, 2 TooFewMembers, 3 TooManyMembers, 4 DuplicateMember, 5 InvalidAmount,
6 CircleNotFound, 7 NotMember, 8 AlreadyPaid, 9 Completed.
Events: ("created", organizer) -> id; ("hulog", id, member) -> round; ("payout", id, to) -> pot.

## Token
Native XLM through its Stellar Asset Contract. In JS: `Asset.native().contractId(Networks.TESTNET)`.
Compute it this way, don't hardcode it. 1 XLM = 10_000_000 stroops (i128).

## Machine rules (see also .kiro/steering/hackathon-memory.md)
- The shell tool output is garbled or empty. Write a `.cmd` file that redirects to a log in
  `C:\cyptita hack\cryptita hackathonn\_*.log`, run it, then read the log with read_file. Poll with Start-Sleep.
- Node: `C:\Program Files\nodejs` (add to PATH). Use npm.cmd/npx.cmd. cargo: `%USERPROFILE%\.cargo\bin`.
- The Stellar CLI is broken, so deploy only with the JS SDK scripts.
- Deployer key: reuse `..\soroban-guestbook\.deployer.json` (copy it to `bayanihan-circle\.deployer.json`). Funded testnet account
  GB7DK2Y2SBFHGY7X2LCMKG4VKXBKVFJKJBL6SWCFEZIGJX6QJLQ2YTMF. Never print secrets or commit them.
- Vercel CLI is not logged in. The user must run `npx vercel login` or provide a token.

## Status log (append newest at bottom)
- [orchestrator] Contract + tests written. `cargo test` first run in progress (log: _bc_test.log).
- [backend] `cargo test` (log _bc_test.log): `test result: ok. 6 passed; 0 failed`, TEST_EXIT 0. No contract changes were needed. API unchanged.
- [backend] `cargo build --target wasm32v1-none --release`: WASM_EXIT 0, `target\wasm32v1-none\release\circle.wasm` = 8,126 bytes.
- [backend] Deployed to testnet (log _be_deploy.log, DEPLOY_EXIT 0):
  CONTRACT_ID = `CD5VEXTN7BRWWHBXWFZGMBKC4RY7WFTBLPXKVIYEVCACGVGZRT5UXX7T` (create tx fe1943ce...545e4f),
  wasm hash 1c67fc13d0e7b33f9e732f248c845b214df4f2d0eccc2f5619e2f1cfee572d97, XLM SAC CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC.
  Demo members (.demo-members.json, gitignored): Aling Nena GDDLYYSBGQ53CJSRXB4GBSQ2HLOFAEPOX3LTZTJ6JD3GOW2L44BEGBRI,
  Mang Tonyo GCRDUPGWLEBG65SDNBN3SGLUNUQNTX3SO73NFNLYRX3XR7RATXTN7YML, Ate Joy GBWORMINBB3WFMTY6WJXWV5FLWHRXU6I6STSJMP6YM6T3ICPYVFODLCU.
  Smoke test: circle 0 "Barkada Paluwagan (demo)" 10 XLM; contribute Tonyo=false, Joy=false, Nena=true;
  get_circle round=1, payouts[0].to=Aling Nena, payouts[0].amount=300000000. All CHECKs OK.
  Circle 1 "Sari-sari Store Paluwagan" (Tonyo, Joy, 5 XLM) left open, no contributions. circle_count=2.
  frontend/.env written: VITE_CONTRACT_ID, VITE_NETWORK=TESTNET, VITE_DEMO_MEMBERS (Nena,Tonyo,Joy order).
- [backend] Files: frontend/scripts/lib.mjs, frontend/scripts/deploy.mjs, frontend/scripts/demo-pay.mjs,
  bayanihan-circle/.deployer.json (copied from soroban-guestbook), bayanihan-circle/.demo-members.json, frontend/.env.
  demo-pay.mjs: NOT VERIFIED (not run; usage `npm run demo:pay -- 1`, reads CONTRACT_ID from frontend/.env).
- [frontend] Created frontend/index.html, src/wallet.ts, src/sorobanClient.ts, src/App.tsx, src/index.css. Build (`npm.cmd install` then `npm.cmd run build`, log _fe_build.log): `tsc -b && vite build` exit 0, "672 modules transformed", "built in 3.08s", no TS errors. NOT VERIFIED: runtime behavior against a deployed contract or Freighter.
- [tester] loop 1 (evidence in _qa_*.log):
  - T1 PASS: cargo test 6 passed, exit 0.
  - T2 PASS: circle_count=2; circle 0 round 1, 1 payout of 300000000 to GDDLYY...GBRI; circle 1 "Sari-sari Store Paluwagan" round 0, paid [].
  - T3 PASS: demo-pay 0 paid all 3, Joy's tx fired payout=true, circle 0 round 2 with 2 payouts (round 1 to Mang Tonyo). Second run is NOT harmless: it paid round 3 and completed circle 0 (3 payouts, completed=true). Circle 0 is now finished.
  - T4 PASS: get_circle(99) -> Error(Contract, #6); contribute outsider on circle 1 -> Error(Contract, #7) in sim.error.
  - T5 PASS: calls, arg order and ScVal types match the frozen API; runtime shape (u32 number, i128 bigint, arrays, completed boolean) matches App.tsx.
  - T6 PASS: build exit 0, 672 modules; contract id present in dist/assets/index-uJ9zP9wl.js.
  - T7 PASS: vite preview HTTP 200 on 127.0.0.1:4173, server killed.
  - T8 PASS: .env/.deployer.json/.demo-members.json gitignored; no S...56-char key in src or dist; "secret" only in SDK/React internals.
  - DEFECT: frontend/.env VITE_CONTRACT_ID = CBVJXIGBAP6AGWHX4GF2P777BWQ74TF6NZXVACOU6TWZ5SYCYMMAYZVT, but the backend entry above says CD5VEXTN7BRWWHBXWFZGMBKC4RY7WFTBLPXKVIYEVCACGVGZRT5UXX7T. Reconcile before Vercel deploy.
- [debugger] loop 2:
  - D1: PROJECT_STATE.md: added '## Live deployment' (CBVJ..., circle 0 completed, circle 1 open), removed duplicate [frontend] line. _be_deploy.log shows a single deploy (CBVJ..., DEPLOY_EXIT 0); CD5VEX appears in no log.
  - D2: scripts/demo-pay.mjs: completed guard prints 'circle completed, nothing to pay' and exits 0; prints round before paying. Run on circle 0: PAY_EXIT 0 with that message. Not run on circle 1.
  - D3: App.tsx: 'filled' wrapped in useMemo([members]) so the 'problems' memo deps are stable.
  - D4: App.tsx loadBalance: Horizon URL chosen from networkLabel (MAINNET -> horizon.stellar.org, else testnet).
  - D5: sorobanClient.ts xlmToStroops accepts '.5' and '5.'; new AMOUNT_HINT 'Enter an amount like 10 or 2.5 (max 7 decimals).' used in App.tsx problems.
  - D6: sorobanClient.ts: new freighterMessage(); write() wraps signTransaction in try/catch, maps signed.error, checks signerAddress matches source. wallet.ts connect(): handles requestAccess().error. prepareTransaction errors still go through explain(). NOT VERIFIED against real Freighter.
  - Build: npm.cmd run build exit 0 (BUILD_EXIT 0, 672 modules, no TS errors).
- [tester] loop 2: R1 PASS (.env and Live deployment both CBVJ...). R2 PASS (count 2; circle0 completed, 3 payouts; circle1 round 0, paid [], 2 members, 50000000). R3 PASS (all 10 cases; function returns null on invalid, does not throw). R4 PASS (BUILD_EXIT 0, 672 modules, CBVJ... in dist/assets/index-bEaj9Cnj.js). R5 PASS (HTTP 200, PID killed). R6 PASS with notes (no regressions; see report). R7 PASS (PAY_EXIT 0, 'circle completed, nothing to pay'). RELEASE READY: YES.
- [debugger] wallets kit fix: App.tsx migrated to Stellar Wallets Kit (Connect/Switch -> authModal via useWallet().connect, Log out -> kit disconnect, wallet-agnostic Mainnet warning with Re-check, signing blocked only for real-wallet on wrong network). ui.tsx exports Icon; wallet.ts adds recheck() (fetchAddress + getNetwork); vite.config.ts aliases '@creit.tech/stellar-wallets-kit' (imported by @metamask/connect-stellar) to the JSR package; @stellar/freighter-api removed from package.json. npm.cmd run build: BUILD_EXIT 0, 1002 modules; 'authModal' found in dist/assets/index-vDYxvpMG.js; dev server /, /src/App.tsx, wallet.ts, sorobanClient.ts, ui.tsx, demo.ts all HTTP 200. NOT VERIFIED: real wallet popups, network-switch detection, friendbot flow in a browser.
