---
id: bitcoin-and-solana
title: "Industry Survey: Bitcoin, Solana & Peer L1s"
sidebar_label: Bitcoin, Solana & Peer L1s
sidebar_position: 2
---

# Industry Survey: Bitcoin, Solana & Peer L1s

> **TL;DR:** Across 2025–2026, major Layer-1 ecosystems split into two camps based on their blockspace and consensus constraints:
> - **Bitcoin (`BIP-360` & `BIP-361`)** prioritizes ultra-conservative assumptions—stripping exposed Schnorr public keys first (`P2MR`) and favoring stateless/stateful hash-based signatures (`SLH-DSA` / Winternitz) despite painful `4 MWU` block-weight pressure.
> - **Solana (Falcon roadmap, `Quantumglow` proposal, EdDSA seed proofs)** named `FN-DSA-512` (Falcon-512) its primary post-quantum signature in an April 2026 roadmap (Solana Foundation, Anza, Jump/Firedancer; `SIMD-0416` Falcon verification syscall), published `Quantumglow` as a *research proposal* for hash-based (`Ax` / XMSS-style) Alpenglow consensus, and—like every RFC 8032 chain—can use zero-knowledge proofs of seed knowledge (Mysten Labs research) to migrate dormant accounts. None of these is activated on mainnet as of late 2026.
> - **Zenon** can combine the best of both worlds: EdDSA seed-proof (`Ed25519-PoKoS`) continuity + Sui/Aptos-style in-place key rotation + `ML-DSA-44`/`FN-DSA-512` throughput + Bitcoin/Ethereum-style `SLH-DSA` hash-only vaults.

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

Unlike Bitcoin, Solana optimizes for sub-second slots (`400 ms`) and tens of thousands of TPS, where every account address *is* a raw 32-byte `Ed25519` public key (meaning **100% of Solana accounts have exposed public keys**!). In April 2026 the Solana Foundation, **Anza** (Agave), and **Jump Crypto** (Firedancer) published a phased roadmap (research and testing → PQ signatures for new wallets once the threat is credible → full migration), while ecosystem teams such as **Blueshift** ship opt-in tooling today. Status as of late 2026:

### Expanding the Wire (Transaction Size)
Solana's legacy transaction format is hard-capped at `1,232 bytes` (single IPv6 UDP MTU). Because even the smallest NIST PQ scheme (`FN-DSA-512`: `897 B` PK + `666 B` sig = `1,563 B`) overflows `1,232 bytes`, PQ user transactions need a larger transaction format. Proposals to raise the limit (such as a `4 KiB` "Transaction v1" format) have been discussed, but no activated limit or official PQ throughput benchmark could be confirmed as of late 2026. The concrete near-term step is **`SIMD-0416`**, a Falcon signature-verification syscall that lets programs verify Falcon without a network-wide signature change.

### Solana's Three Cryptographic Layers
1. **Cold Custody Today (`Winternitz Vaults`):** Blueshift deployed on-chain hash-based Winternitz one-time signature vaults (`~896 B` witness, zero lattice assumptions) so treasuries and whales can lock SOL behind SHA-256/Keccak commitments immediately, rotating to a fresh vault address on spend.
2. **Retail Accounts (`FN-DSA-512`):** The April 2026 roadmap names **`FN-DSA-512` (Falcon-512)** as Solana's primary post-quantum signature scheme, chosen for its `666-byte` signature footprint; both Agave and Firedancer have initial Falcon implementations, and `SIMD-0416` proposes a Falcon verification syscall.
3. **Validator Consensus (`Quantumglow`, research proposal):** Solana's Alpenglow consensus relies on `BLS12-381` aggregate signatures across ~1,500 validators. Because post-quantum lattice schemes lack sub-kilobyte non-interactive aggregation at 1,500-signer scale, Anza's **Quantumglow** proposal (incorporated in the Alpenglow white paper v1.2) would replace BLS aggregation with a tailored **hash-based scheme (`Ax`, "Alpenglow XMSS")** bounded to validator epochs. It is research with no committed deployment timeline.

### `Ed25519-PoKoS` (Zero-Knowledge Proof of Knowledge of Seed)
The underlying idea comes from Mysten Labs research (Baldimtsi, Chalkias, Roy & Sedaghat, *Post-Quantum Readiness in EdDSA Chains*, IACR ePrint 2025/1368) and applies to Solana, Sui, Near and any chain that derives keys per RFC 8032; this specification calls the resulting mechanism **`Ed25519-PoKoS`**. It avoids forcing hundreds of millions of wallet users to generate new seed phrases or manually migrate before a hard deadline:
* Standard wallets derive `sk_ed25519 = HMAC-SHA512(seed)` (`SLIP-0010` / `BIP-39`).
* Even **after** a quantum computer breaks `Ed25519` (recovering the scalar `s` from the public point `A = [s]B`), the quantum computer **cannot invert `SHA-512`** to find the 32-byte pre-hash seed!
* A rightful owner generates a post-quantum **STARK proof** demonstrating knowledge of a 32-byte `seed` that hashes via `SHA-512` to `s` such that `[s]B = A`, binding a new post-quantum public key to the account **without ever revealing `seed` or signing with `Ed25519`**.

---

## 3. Peer L1 Benchmarks: Algorand, Sui, Aptos & Ethereum

| Ecosystem | Live, Approved or Proposed Upgrades (status late 2026) | Key Architectural Takeaway for Zenon |
|---|---|---|
| **Algorand** | `Falcon-1024` State Proofs + native AVM `falcon_verify` & `Falcon-1024` accounts (`v4.3`–`v5.0`) + Trezor Safe 5 PoC | Proves **Falcon integer NTT verification** runs deterministically and safely in production L1 consensus. |
| **Sui** | *Planned:* native **`ML-DSA-65`** (FIPS 204) accounts (testnet targeted end-2026, mainnet 2027) + **`SLH-DSA-SHA2-128s`** Move vaults + **Address Aliases** | Maps `ML-DSA` keys directly to **32-byte BIP-39 seeds** and uses on-chain **Address Aliases** so users keep their existing address. |
| **Aptos** | **`AIP-137`** (`SLH-DSA-SHA2-128s`; accepted, devnet-only as of October 2026) + **`AIP-55`** Hybrid `MultiKey` (`Ed25519 + PQ`) | Decouples `AccountAddress` from `AuthenticationKey` in account state—allowing **zero-transfer in-place key rotation**. |
| **Ethereum** | `EIP-8051` (`ML-DSA` precompile, draft), `EIP-8052` (`Falcon` precompile, draft), `EIP-7702`/`8141` AA + Lean Consensus (STARK-aggregated XMSS) | Uses smart-account verification abstraction for EOAs; only needs heavy STARK signature aggregation because Ethereum has ~1,000,000 validators (vs. Zenon's 30 Pillars). |

---

## Synthesis: What Zenon Should Adopt vs. Skip

| Design Question | Bitcoin / Solana / Peer Pattern | Optimal Choice for Zenon (`NoM`) |
|---|---|---|
| **Primary User Signature** | Solana: `FN-DSA-512` (roadmap); Sui: `ML-DSA-65` (planned) | **`ML-DSA-44` (`0x01`)** immediately (Go 1.27+ stdlib `crypto/mldsa`, zero CGo) + **`FN-DSA-512` (`0x02`)** once FIPS 206 finalizes |
| **Conservative Vaults** | Bitcoin / Aptos / Sui: `SLH-DSA-128s`; Solana: Winternitz | **`SLH-DSA-SHAKE-128s` (`0x03`)** — stateless (no state-reuse footguns!) and uses pure Keccak/SHAKE256 |
| **Address Migration** | Sui Aliases / Aptos AuthKey rotation | **Keep 20B `types.Address`**, add `0x02` PQ class byte + **`AuthRegistry` in-place rotation** for locked `0x00` stakes/Pillars |
| **Bandwidth Control** | Solana: larger-transaction proposals; Bitcoin SegWit weight | **Sequential Account-Chain PK Caching** (omit `PublicKey` after `Height = 1`) + **Dynamic Plasma witness byte pricing** |
| **Consensus Signing** | Solana `Quantumglow` (proposal); Ethereum STARK-XMSS | **Direct `ML-DSA-44` / `FN-DSA-512`** (`1` sig per 10s in `LegacyDposV1`; `21` sigs = `14–51 KB` in Narwhal v3 — **skip complex STARK aggregation!**) |
| **Dormant Account Rescue** | EdDSA seed-knowledge proofs (Mysten Labs, ePrint 2025/1368); Bitcoin `BIP-361` Phase C | **Adopt `Ed25519-PoKoS`** over Zenon's exact `BIP-39` → `SLIP-0010` (`m/44'/73404'/i'`) derivation circuit in Phase 3 |
