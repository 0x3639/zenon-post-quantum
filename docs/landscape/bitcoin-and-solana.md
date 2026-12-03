---
id: bitcoin-and-solana
title: "Industry Survey: Bitcoin, Solana & Peer L1s"
sidebar_label: Bitcoin, Solana & Peer L1s
sidebar_position: 2
---

# Industry Survey: Bitcoin, Solana & Peer L1s

> **TL;DR:** Across 2025–2026, major Layer-1 ecosystems split into two camps based on their blockspace and consensus constraints:
> - **Bitcoin (`BIP-360` & `BIP-361`)** prioritizes ultra-conservative assumptions—stripping exposed Schnorr public keys first (`P2MR`) and favoring stateless/stateful hash-based signatures (`SLH-DSA` / Winternitz) despite painful `4 MWU` block-weight pressure.
> - **Solana (`Transaction v1`, `FN-DSA-512` / `ML-DSA`, `Quantumglow`, `Ed25519-PoKoS`)** expanded packet limits (`1,232 B → 4,096 B`), adopted compact lattice signatures for 18,500+ TPS user throughput, moved consensus off `BLS12-381` to hash trees, and pioneered zero-knowledge BIP-39 seed migration (`Ed25519-PoKoS`).
> - **Zenon** can combine the best of both worlds: Solana-style `Ed25519-PoKoS` seed continuity + Sui/Aptos-style in-place key rotation + `ML-DSA-44`/`FN-DSA-512` throughput + Bitcoin/Ethereum-style `SLH-DSA` hash-only vaults.

---

## 1. Bitcoin: `BIP-360 (P2MR)`, Hash Opcodes & `BIP-361` Sunset

Bitcoin faces two acute structural constraints: ~6–7 million BTC sitting in **key-exposed outputs** (early `P2PK` "Satoshi-era" coins, reused `P2PKH` addresses, and every Taproot `P2TR` UTXO!) and a rigid **4,000,000 weight-unit (`4 MWU` / 1–4 MB)** block cap every 10 minutes.

### `BIP-360`: From `P2QRH` → `P2TSH` → `P2MR` (Pay-to-Merkle-Root)
Originally drafted by Hunter Beast (and refined with Ethan Heilman and Isabel Foxen Duke through late 2025 and early 2026), **BIP-360** intentionally **decouples hiding public keys from picking a permanent post-quantum signature opcode**:

* **Why Taproot (`P2TR`, SegWit v1) Made Quantum Exposure Worse:** Taproot encodes a 32-byte tweaked `secp256k1` x-only Schnorr public key *directly in the `scriptPubKey`* on-chain, exposing funds to long-exposure Shor attacks the instant an output is *created* (even before spending).
* **How `P2MR` (SegWit v2) Fixes Long-Exposure:** `P2MR` keeps Tapscript Merkle trees (MAST) while **completely removing the elliptic-curve key-path spend**. Funds are locked solely to a 32-byte SHA-256 Merkle root (`OP_2 <32-byte-hash>`), restoring hash-level preimage protection for resting UTXOs via a clean soft fork.

### Bitcoin's Post-Quantum Signature Debate
To protect the spend transaction itself in the mempool (short-exposure), Bitcoin researchers are evaluating three paths:
1. **`SLH-DSA` / `SPHINCS+` Variants (`SPHINCS+C` / tailored parameter sets):** Favored by Bitcoin conservatives because security reduces purely to SHA-256—matching Bitcoin's existing Proof-of-Work trust assumption—with 32-byte public keys. However, ~4–8 KB signatures cut Bitcoin's effective throughput by **60%–85%** without a witness-weight discount Increase.
2. **`OP_CAT` (`BIP-347`) + Lamport / Winternitz One-Time Signatures:** Re-enabling `OP_CAT` allows users to build stateful/one-time hash-based covenants in Tapscript today without waiting for a dedicated PQ opcode, at the cost of strict single-use address hygiene.
3. **`FN-DSA` (Falcon) / `ML-DSA` Tapscript Opcodes:** Advocated by throughput-focused engineers (`666 B` Falcon-512 vs. `7,856 B` SLH-DSA), though debated by Bitcoin minimalists wary of algebraic lattice assumptions.

### `BIP-361`: Post-Quantum Migration & Legacy Signature Sunset
Authored by Jameson Lopp and collaborators, **BIP-361** confronts the economic catastrophe of millions of dormant `P2PK` coins becoming lootable by the first CRQC:
* **Phase A:** Disallow sending *new* outputs to quantum-vulnerable output types.
* **Phase B:** Enforce a flag-day sunset (~5 years post-activation) disabling classical `ECDSA`/`Schnorr` verification on unmigrated UTXOs so lost coins freeze rather than flood the market via quantum theft.
* **Phase C:** Evaluate zero-knowledge BIP-39 seed proofs allowing legitimate owners who missed the deadline (and never had a raw P2PK without a hash/seed) to recover frozen UTXOs.

---

## 2. Solana: High-Throughput Lattice PQC, `Quantumglow` & `Ed25519-PoKoS`

Unlike Bitcoin, Solana optimizes for sub-second slots (`400 ms`) and tens of thousands of TPS, where every account address *is* a raw 32-byte `Ed25519` public key (meaning **100% of Solana accounts have exposed public keys**!). Core teams at **Anza** (Agave), **Jump Crypto** (Firedancer), and **Blueshift** executed an aggressive 2025–2027 engineering roadmap:

### Expanding the Wire (`Transaction v1`: `1,232 B → 4,096 B`)
Solana's legacy transaction format was hard-capped at `1,232 bytes` (single IPv6 UDP MTU). Because even the smallest NIST PQ scheme (`FN-DSA-512`: `897 B` PK + `666 B` sig = `1,563 B`) overflows `1,232 bytes`, Solana introduced **Transaction v1**, raising maximum transaction payload capacity to **`4,096 bytes`** alongside dedicated `Keccak-p[1600]` / lattice verification syscalls. In October 2026, Solana PQ test clusters demonstrated **18,500 TPS** end-to-end.

### Solana's Three Cryptographic Layers
1. **Cold Custody Today (`Winternitz Vaults`):** Blueshift deployed on-chain hash-based Winternitz one-time signature vaults (`~896 B` witness, zero lattice assumptions) so treasuries and whales can lock SOL behind SHA-256/Keccak commitments immediately, rotating to a fresh vault address on spend.
2. **Retail Accounts (`FN-DSA-512` & `ML-DSA-44`):** Both Anza and Firedancer converged on **`FN-DSA-512` (Falcon-512)** for high-frequency user transactions due to its `666-byte` signature footprint, paired with **`ML-DSA-44`** (FIPS 204) in standardized ecosystem wallets.
3. **Validator Consensus (`Quantumglow`):** Solana's Alpenglow consensus relied on `BLS12-381` aggregate signatures across ~1,500 validators. Because post-quantum lattice schemes lack sub-kilobyte non-interactive aggregation at 1,500-signer scale, **Quantumglow** replaces BLS aggregation with tailored **hash-based Merkle signatures (`Ax` / XMSS-style epoch trees)** bounded to validator epochs.

### `Ed25519-PoKoS` (Zero-Knowledge Proof of Knowledge of Seed)
To avoid forcing hundreds of millions of wallet users to generate new seed phrases or manually migrate before a hard deadline, Anza introduced **`Ed25519-PoKoS`** (building on Mysten Labs' ZK-seed research):
* Standard wallets derive `sk_ed25519 = HMAC-SHA512(seed)` (`SLIP-0010` / `BIP-39`).
* Even **after** a quantum computer breaks `Ed25519` (recovering the scalar `s` from the public point `A = [s]B`), the quantum computer **cannot invert `SHA-512`** to find the 32-byte pre-hash seed!
* A rightful owner generates a post-quantum **STARK proof** demonstrating knowledge of a 32-byte `seed` that hashes via `SHA-512` to `s` such that `[s]B = A`, binding a new post-quantum public key to the account **without ever revealing `seed` or signing with `Ed25519`**.

---

## 3. Peer L1 Benchmarks: Algorand, Sui, Aptos & Ethereum

| Ecosystem | Live / Approved Upgrades | Key Architectural Takeaway for Zenon |
|---|---|---|
| **Algorand** | `Falcon-1024` State Proofs + native AVM `falcon_verify` & `Falcon-1024` accounts (`v4.3`–`v5.0`) + Trezor Safe 5 PoC | Proves **Falcon integer NTT verification** runs deterministically and safely in production L1 consensus. |
| **Sui** | Native **`ML-DSA-65`** (FIPS 204) accounts + **`SLH-DSA-SHA2-128s`** Move vaults + **Address Aliases** | Maps `ML-DSA` keys directly to **32-byte BIP-39 seeds** and uses on-chain **Address Aliases** so users keep their existing address. |
| **Aptos** | **`AIP-137`** (`SLH-DSA-SHA2-128s`) + **`AIP-55`** Hybrid `MultiKey` (`Ed25519 + PQ`) | Decouples `AccountAddress` from `AuthenticationKey` in account state—allowing **zero-transfer in-place key rotation**. |
| **Ethereum** | `EIP-8051` (`ML-DSA` precompile), `EIP-8052` (`Falcon` precompile), `EIP-7702`/`8141` AA + Lean Consensus (STARK-aggregated XMSS) | Uses smart-account verification abstraction for EOAs; only needs heavy STARK signature aggregation because Ethereum has ~1,000,000 validators (vs. Zenon's 30 Pillars). |

---

## Synthesis: What Zenon Should Adopt vs. Skip

| Design Question | Bitcoin / Solana / Peer Pattern | Optimal Choice for Zenon (`NoM`) |
|---|---|---|
| **Primary User Signature** | Solana: `FN-DSA-512` + `ML-DSA-44`; Sui: `ML-DSA-65` | **`ML-DSA-44` (`0x01`)** immediately (Go 1.26 stdlib `crypto/mldsa`, zero CGo) + **`FN-DSA-512` (`0x02`)** once FIPS 206 finalizes |
| **Conservative Vaults** | Bitcoin / Aptos / Sui: `SLH-DSA-128s`; Solana: Winternitz | **`SLH-DSA-SHAKE-128s` (`0x03`)** — stateless (no state-reuse footguns!) and uses pure Keccak/SHAKE256 |
| **Address Migration** | Sui Aliases / Aptos AuthKey rotation | **Keep 20B `types.Address`**, add `0x02` PQ class byte + **`AuthRegistry` in-place rotation** for locked `0x00` stakes/Pillars |
| **Bandwidth Control** | Solana `Tx v1` (`4 KiB`); Bitcoin SegWit weight | **Sequential Account-Chain PK Caching** (omit `PublicKey` after `Height = 1`) + **Dynamic Plasma witness byte pricing** |
| **Consensus Signing** | Solana `Quantumglow`; Ethereum STARK-XMSS | **Direct `ML-DSA-44` / `FN-DSA-512`** (`1` sig per 10s in `LegacyDposV1`; `21` sigs = `14–51 KB` in Narwhal v3 — **skip complex STARK aggregation!**) |
| **Dormant Account Rescue** | Solana `Ed25519-PoKoS`; Bitcoin `BIP-361` Phase C | **Adopt `Ed25519-PoKoS`** over Zenon's exact `BIP-39` → `SLIP-0010` (`m/44'/73404'/i'`) derivation circuit in Phase 3 |
