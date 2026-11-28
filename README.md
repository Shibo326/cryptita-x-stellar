# cryptita-x-stellar

Hackathon project built during **Cryptita Plays: Builder Workshop** at STI College Global City.

Powered by Velo · Noir · Highrable · GigPay · TyFi

---

## Project: GigPay Escrow Smart Contract

A milestone-based escrow contract built on **Stellar** using **Soroban** smart contracts and **Rust**.

Inspired by GigPay — designed to protect Filipino freelancers by locking client payments in a smart contract before work begins, releasing only upon client approval.

### How it works

```
Client → fund() → [Escrow Contract] → release() → Freelancer
```

1. **Client** calls `fund()` locking tokens into the contract
2. **Freelancer** completes the work
3. **Client** calls `release()` to send payment to freelancer
4. Anyone can call `get_escrow()` to view contract state on-chain

### Contract Functions

| Function | Description |
|----------|-------------|
| `fund(client, freelancer, token, amount)` | Lock tokens in escrow |
| `release()` | Release funds to freelancer |
| `get_escrow()` | View escrow state |

---

## Stack

- **Language:** Rust
- **Smart Contract Platform:** Soroban (Stellar)
- **SDK:** soroban-sdk v30.0.0
- **Network:** Stellar Testnet
- **CLI:** Stellar CLI 30.0.1

---

## Build & Test

```bash
# Run unit tests
cargo test

# Build WASM for deployment
cargo build --target wasm32v1-none --release
```

---

## Deploy to Testnet

```bash
# Generate identity
stellar keys generate --global alice --network testnet

# Deploy contract
stellar contract deploy \
  --wasm target/wasm32v1-none/release/gigpay_escrow.wasm \
  --source alice \
  --network testnet

# Invoke a function
stellar contract invoke \
  --id <CONTRACT_ID> \
  --source alice \
  --network testnet \
  -- get_escrow
```

---

## Project Structure

```
gigpay-escrow/
├── Cargo.toml          # soroban-sdk v30 config
├── src/
│   └── lib.rs          # Smart contract code + unit tests
└── target/
    └── wasm32v1-none/  # Compiled WASM output
```

---

## Workshop Partners

| Partner | Role |
|---------|------|
| **Velo** | Developer infrastructure — build, verify, observe |
| **Noir** | Contactless Web3 payments via NFC + x402 |
| **Highrable** | Fairer freelancing platform |
| **GigPay** | Milestone escrow for Filipino freelancers |
| **TyFi** | Parametric insurance for Philippine farmers |

---

## Resources

- [Stellar Docs](https://developers.stellar.org/docs/smart-contracts)
- [Soroban SDK Docs](https://docs.rs/soroban-sdk/30.0.0)
- [Stellar CLI Docs](https://developers.stellar.org/docs/tools/cli)
- [Stellar Testnet Explorer](https://stellar.expert/explorer/testnet)
- [Velo Build](https://velo-build.dev)

---

*Learn → Build → Deploy* 💜