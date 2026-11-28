# Cryptita Plays Builder Workshop — Project Memory & Hackathon Prep

## GitHub Repo
**URL:** https://github.com/Shibo326/cryptita-x-stellar
**Username:** Shibo326
**Repo:** cryptita-x-stellar
**Branch:** main

## Push gigpay-escrow to GitHub (run in Windows Terminal)
```powershell
cd "C:\cyptita hack\cryptita hackathonn\gigpay-escrow"

# Set identity (once)
git config --global user.name "Shibo326"
git config --global user.email "your@email.com"

# If repo already has remote, remove it first
git remote remove origin 2>$null

# Add the correct remote
git remote add origin https://github.com/Shibo326/cryptita-x-stellar.git

# Stage and commit
git add .
git commit -m "feat: GigPay escrow Soroban smart contract (Cryptita Plays workshop)"

# Push (force since remote already has initial commit)
git push -u origin main
```

---

## Environment Status (as of Nov 28, 2026)

| Tool | Version | Status |
|------|---------|--------|
| Git | 2.56.1.windows.1 | ✅ |
| Rust | 1.100.1 | ✅ |
| Cargo | 1.100.1 | ✅ |
| Stellar CLI | 30.0.1 | ✅ |
| VS Code | 1.140.0 | ✅ |
| rust-analyzer | 0.3.3113 | ✅ |
| VS C++ Build Tools | 14.44.35207 | ✅ |
| wasm32v1-none target | installed | ✅ |
| soroban-sdk | 30.0.0 | ✅ |

---

## Workshop Project: GigPay Escrow

**Location:** `C:\cyptita hack\cryptita hackathonn\gigpay-escrow`
**GitHub:** https://github.com/Shibo326/cryptita-x-stellar
**Contract:** Milestone-based escrow smart contract on Stellar Soroban

**Functions:**
- `fund(env, client, freelancer, token, amount)` — locks tokens in escrow
- `release(env)` — client approves payout to freelancer
- `get_escrow(env)` — view current escrow state

**Test status:** `cargo test` → `test result: ok. 1 passed` ✅

**Remaining steps (do in Windows Terminal):**
```powershell
$env:PATH = "$env:USERPROFILE\.cargo\bin;C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Tools\MSVC\14.44.35207\bin\Hostx64\x64;$env:PATH"
cd "C:\cyptita hack\cryptita hackathonn\gigpay-escrow"

# 1. Build WASM
cargo build --target wasm32v1-none --release

# 2. Generate Stellar identity
$s = "C:\Program Files (x86)\Stellar CLI\stellar.exe"
& $s keys generate --global alice --network testnet
& $s keys address alice   # copy the G... address

# 3. Deploy to testnet
& $s contract deploy `
  --wasm target\wasm32v1-none\release\gigpay_escrow.wasm `
  --source alice `
  --network testnet
# Save the CONTRACT_ID it returns

# 4. Test invoke
& $s contract invoke `
  --id CONTRACT_ID `
  --source alice `
  --network testnet `
  -- get_escrow

# 5. Push to GitHub
git remote add origin https://github.com/Shibo326/cryptita-x-stellar.git
git add .
git commit -m "feat: GigPay escrow Soroban smart contract (Cryptita Plays workshop)"
git push -u origin main
```

---

## Ecosystem Partners & Their Contract Patterns

### Velo — Developer Infrastructure
- Role: Sponsored txns, wallet integration, payment checkout, monitoring
- Useful for: wrapping your contract calls with sponsored fees
- Key CLI: `stellar contract invoke` via Velo Build dashboard

### Noir — Contactless Web3 Payments (x402 protocol)
- NFC card/wearable payments via Soroban
- Contract pattern: **spending limit escrow** — card owner sets max per-tx
- Testnet: live
- SDK: Android, Chrome extension, open-source SDK

### Highrable — Freelancing Platform
- Trust + secure payments + low fees
- Contract pattern: **reputation/rating storage** on-chain

### GigPay — Milestone Escrow (what we built!)
- Filipino freelancer focus
- Contract pattern: client locks → freelancer submits proof → client releases
- Testnet: live
- Zero commission, on-chain dispute protection

### TyFi — Parametric Insurance
- Philippine farmers + climate disasters
- Contract pattern: **oracle-triggered auto-payout**
- Weather oracle feeds wind data → contract auto-pays if threshold exceeded

---

## Possible Hackathon Project Ideas

### Idea 1: GigPay+ Multi-Milestone Escrow ⭐ RECOMMENDED
**Concept:** Upgrade single escrow to support multiple milestones per job
**Contract additions:**
- `add_milestone(env, description, amount)`
- `complete_milestone(env, index)`
- `dispute(env, index)` → locks for arbitration
**Complexity:** Low — builds directly on today's contract
**Time to build:** ~2-3 hours

---

### Idea 2: TyFi-lite Parametric Insurance
**Concept:** Simplified weather-triggered payout
**Contract:**
- `register_policy(env, farmer, threshold_wind_speed, payout_amount)`
- `submit_oracle_data(env, oracle, wind_speed)`
- `auto_payout(env)` — if wind >= threshold, transfer to farmer
**Complexity:** Medium
**Time to build:** ~3-4 hours

---

### Idea 3: Noir-style Spending Limit Wallet Contract
**Concept:** Smart contract wallet with configurable daily spending limits
**Contract:**
- `configure(env, owner, daily_limit, token)`
- `pay(env, recipient, amount)` — checks daily limit
- `reset_day(env)` — owner resets daily counter
**Complexity:** Medium
**Time to build:** ~3 hours

---

### Idea 4: Highrable Reputation System
**Concept:** On-chain freelancer rating per address
**Contract:**
- `rate(env, rater, freelancer, score)` — 1-5 stars
- `get_score(env, freelancer)` → average + count
**Complexity:** Low-Medium
**Time to build:** ~2 hours

---

### Idea 5: CJC Race — Web3 Game Item Ownership
**Concept:** NFT-style game item registry on Soroban
**Contract:**
- `mint_item(env, player, item_type, rarity)`
- `transfer_item(env, from, to, item_id)`
- `get_inventory(env, player)`
**Complexity:** Medium-High
**Time to build:** ~4-5 hours

---

## Soroban Cheatsheet

### Cargo.toml (soroban-sdk v30 — always use this)
```toml
[package]
name = "my-contract"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["cdylib"]

[dependencies]
soroban-sdk = { version = "30.0.0", features = ["alloc"] }

[dev-dependencies]
soroban-sdk = { version = "30.0.0", features = ["testutils"] }

[profile.release]
opt-level = "z"
overflow-checks = true
debug = 0
strip = "symbols"
debug-assertions = false
panic = "abort"
codegen-units = 1
lto = true
```

### Contract skeleton
```rust
#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env};

#[contracttype]
pub enum DataKey { MyData }

#[contract]
pub struct MyContract;

#[contractimpl]
impl MyContract {
    pub fn my_fn(env: Env) -> u32 { 42 }
}
```

### Test skeleton
```rust
#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env};

    #[test]
    fn test_basic() {
        let env = Env::default();
        env.mock_all_auths();
        let id = env.register(MyContract, ());
        let client = MyContractClient::new(&env, &id);
        assert_eq!(client.my_fn(), 42);
    }
}
```

### Full Build + Deploy flow
```bash
cargo test
cargo build --target wasm32v1-none --release
stellar keys generate --global alice --network testnet
stellar contract deploy \
  --wasm target/wasm32v1-none/release/my_contract.wasm \
  --source alice --network testnet
stellar contract invoke \
  --id CONTRACT_ID --source alice --network testnet \
  -- my_fn
```

### Common patterns
```rust
// Token transfer
use soroban_sdk::token;
let token_client = token::Client::new(&env, &token_address);
token_client.transfer(&from, &to, &amount);

// Auth
caller.require_auth();

// Storage
env.storage().instance().set(&key, &value);
env.storage().instance().get(&key).unwrap();
env.storage().persistent().set(&key, &value);
```

---

## Key Links

| Resource | URL |
|----------|-----|
| **Our GitHub** | https://github.com/Shibo326/cryptita-x-stellar |
| Stellar Testnet Explorer | https://stellar.expert/explorer/testnet |
| Friendbot | https://friendbot.stellar.org/?addr=YOUR_G_ADDRESS |
| Soroban Docs | https://developers.stellar.org/docs/smart-contracts |
| soroban-sdk 30.0.0 docs | https://docs.rs/soroban-sdk/30.0.0 |
| Stellar CLI docs | https://developers.stellar.org/docs/tools/cli |
| Velo Build | https://velo-build.dev |
| Noir Wallet | https://noirx402.com |

---

## Hackathon Day Checklist

- [ ] Pick idea (see above) or wait for brief
- [ ] `stellar contract init project-name --name project-name`
- [ ] Copy Cargo.toml template from above
- [ ] Write contract functions in `src/lib.rs`
- [ ] Write at least 1 unit test
- [ ] `cargo test` → must pass ✅
- [ ] `cargo build --target wasm32v1-none --release`
- [ ] `stellar keys generate --global alice --network testnet`
- [ ] `stellar contract deploy ...` → save CONTRACT_ID
- [ ] `stellar contract invoke ...` → test on-chain
- [ ] `git add . && git commit -m "..."` 
- [ ] `git push origin main` → https://github.com/Shibo326/cryptita-x-stellar
- [ ] Submit GitHub link to judges