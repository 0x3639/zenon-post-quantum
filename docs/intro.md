---
id: intro
title: Executive Overview & Architecture
sidebar_label: Executive Overview
sidebar_position: 1
---

# Post-Quantum Zenon (`zenon-post-quantum`)

> **For Humans & AI Coding Agents:** Every page in this documentation portal opens with a **60-second TL;DR**, followed by **byte-exact wire layouts, state-machine invariants, and source-grounded file maps** against [`0x3639/go-zenon-v1`](https://github.com/0x3639/go-zenon-v1), [`0x3639/zenon-rs`](https://github.com/0x3639/zenon-rs), and [`syrius`](https://syrius.zenon.foo/).
>
> **Single-File LLM Ingestion:** Point any AI coding agent at [`/llms-full.txt`](pathname:///llms-full.txt) (full concatenated corpus) or [`/llms.txt`](pathname:///llms.txt) (structured index + raw `.md` endpoints).

---

## 60-Second TL;DR

Cryptographically Relevant Quantum Computers (CRQCs) running **Shor's algorithm** break every elliptic-curve primitive currently securing the Zenon Network of Momentum (`Ed25519` account & Momentum signatures, `secp256k1` Bridge TSS / Swap / P2P keys, `BIP-340` & `[k]G` PTLC locks, and `X25519` Noise handshakes). By contrast, Zenon's symmetric and hash primitives (`FIPS-202 SHA3-256`, `Argon2id`, `AES-256-GCM`, `HMAC-SHA512`, and 24-word `BIP-39` mnemonics) retain **≥ 128-bit post-quantum security** against Grover's algorithm.

Rather than betting the ledger on a single mathematical family, Zenon should deploy an **algorithm-agile, 3-tier NIST post-quantum signature framework** via Spork (`AccountBlockVersion = 2`):

| `algID` | Algorithm | NIST Standard | Math Family | PK / Sig Size | Cached Repeat-Tx Witness | Primary Role on Zenon |
|---|---|---|---|:---:|:---:|---|
| `0x00` | `Ed25519` *(Legacy)* | RFC 8032 | Twisted Edwards | `32 B` / `64 B` | `96 B` *(v1, no cache; `65 B` cached under v2)* | Legacy `v1` compatibility; sunset in Phase 3 |
| **`0x01`** | **`ML-DSA-44`** | **FIPS 204** | Module-LWE Lattice | `1,312 B` / `2,420 B` | **`2,421 B`** | **Primary Default:** User `AccountBlock`s & Pillar `Momentum`s (Go 1.27+ stdlib `crypto/mldsa`, 32B seed, zero CGo) |
| **`0x02`** | **`FN-DSA-512`** *(Falcon)* | **FIPS 206** *(draft)* | NTRU Lattice | `897 B` / `666 B` | **`667 B`** | **Compact / BFT Tier:** High-frequency accounts & 21-of-30 Narwhal/Tusk BFT quorum certificates (`~14 KB`) |
| **`0x03`** | **`SLH-DSA-SHAKE-128s`** | **FIPS 205** | Stateless Hash (Keccak) | `32 B` / `7,856 B` | **`7,857 B`** | **Zero-Lattice Vaults:** `SporkAddress`, `BridgeAdministrator`, Pillar `StakeAddress`es, and cold custody |
| `0x81` | `Ed25519 + ML-DSA-44` | Hybrid | Curve + Module-LWE | `1,344 B` / `2,484 B` | **`2,485 B`** | Optional Phase 1–2 defense-in-depth transition mode |

---

## Why Zenon Upgrades Cleaner Than Bitcoin or Solana

Inspecting `go-zenon-v1` reveals three structural properties of the **Network of Momentum (`NoM`) dual ledger** that eliminate the hardest post-quantum bottlenecks faced by UTXO and monolithic chains:

1. **SegWit-Style Witness Separation Already Exists in `v1`:**
   In `internal/nom/account_block.go:124` and `internal/nom/momentum.go:132`, `PublicKey` and `Signature` are **already excluded** from `AccountBlock.ComputeHash()` (fixed `306-byte` preimage), client PoW (`SHA3-256(Address || PreviousHash)`), and `Momentum.Content` (`60-byte` `AccountHeader`s). Upgrading to multi-kilobyte witnesses mutates **zero** block hashes, **zero** `FromBlockHash` links, and **zero** PoW nonces.
2. **Sequential Per-Account Chains Enable Public-Key Caching:**
   Every user account is an ordered chain (`Height = 1, 2, 3, ...`). Recording an account's post-quantum `PublicKey` once in `AccountStore` (at `Height = 1` or via `AuthRegistry`) lets every subsequent `AccountBlock` omit `PublicKey` (`Protobuf tag 22`), slashing steady-state witness sizes by **35% (`ML-DSA-44`)** to **57% (`FN-DSA-512`)**.
3. **30-Pillar Consensus Avoids the BLS12-381 Aggregation Crisis:**
   Ethereum (~1M validators) and Solana (~1,500 validators) rely on pairing-based `BLS12-381` signature aggregation, which Shor's algorithm breaks completely. Zenon's `LegacyDposV1` uses **1 Pillar signature per 10-second `Momentum`**, and future `MomentumVersionV3` Narwhal & Tusk (`NodeCount = 30`, `f = 9`, quorum `n − f = 21` (> 2/3 of 30; stake-weighted `Certificate` in `internal/consensus/engine/seam.go:202`)) requires only **`~14 KB` (`FN-DSA-512`)** or **`~51 KB` (`ML-DSA-44`)** per quorum certificate with **zero aggregation**.

```mermaid
flowchart TD
    BIP39["Existing 24-Word BIP-39 Mnemonic (256-bit Entropy)"] --> KDF["Hardened PQ Derivation Path m/44'/73404'/1'/alg'/idx'"]
    KDF --> S1["0x01 ML-DSA-44 (Go 1.27 crypto/mldsa)"]
    KDF --> S2["0x02 FN-DSA-512 (Integer NTT Verify)"]
    KDF --> S3["0x03 SLH-DSA-SHAKE-128s (Pure Keccak)"]

    S1 & S2 & S3 --> ADDR["0x02 PQ Native Address OR AuthRegistry Rotation on 0x00 Address"]
    ADDR --> AB["AccountBlock v2 (Unchanged 306B SHA3-256 Hash Preimage)"]
    AB --> CACHE["AccountStore PK Cache (Omit Tag 22 PublicKey for Height > 1)"]
    CACHE --> PLASMA["Dynamic Plasma Witness Surcharge (QSR Fusion / PoW)"]
    PLASMA --> MOM["10s Momentum (60B AccountHeaders + ML-DSA/FN-DSA Seal)"]
```

---

## Five Protocol Traps That Must Be Solved Together

:::warning Critical Consensus & Economic Findings from `go-zenon-v1`
A naive drop-in replacement of `crypto.VerifyEd25519` fails five Zenon-specific invariants. Every compliant implementation MUST address all five:
:::

1. **Address-Locked Stakes & Pillars Require In-Place Key Rotation (`AuthRegistry`):**
   `PillarInfo.StakeAddress`, `Sentinel` registrations, and 1–12 month `Stake` entries are bound to existing `0x00` addresses (`internal/vm/contracts/pillar/pillar.go:220`). Users cannot transfer locked positions to a new address. Zenon must decouple an account's **20-byte `Address` identity** from its **active authentication key** via an embedded `AuthRegistry` contract while keeping `types.Address` at 20 bytes (`0x00` legacy, `0x01` contract, `0x02` PQ user) so all 12 embedded contract ABIs remain untouched.
2. **Unpriced Witness Bytes in Dynamic Plasma (`GetBasePlasmaForAccountBlock`):**
   In `internal/pow/plasma.go:269`, `ABByteDataPlasma = 68` is charged **only on `block.Data`**, charging **`0` plasma** for `PublicKey` and `Signature`. Leaving `1.5 KB – 7.9 KB` PQ witnesses free in a feeless PoW/QSR network opens a trivial bandwidth and `pebble/v2` storage bloat attack.
3. **First-Receive Public-Key Exposure on `0x00` Addresses:**
   Untouched `z1q...` addresses hide `Ed25519` public keys behind `SHA3-256(pub)[0..19]` (`152` bits → `2^76` sequential Grover cost). However, **claiming funds requires publishing a `BlockTypeUserReceive` (`3`) block**, which attaches `block.PublicKey` on-chain! Phase 1 must let receive-only `0x00` holders atomically rotate to a PQ key on their very first transaction—and Phase 3 provides **`Ed25519-PoKoS`** STARK seed proofs for dormant accounts.
4. **Classical Curve Assumptions Inside Embedded Contracts:**
   `PtlcContract` (`PointTypeSecp256k1Point` `[k]G` adapter locks), `BridgeContract` (`DecompressedTssECDSAPubKey` single-key ECDSA), and `Pillar.RegisterLegacy` (`secp256k1` recovery) require targeted PQ upgrades or Spork sunsets.
5. **P2P Harvest-Now-Decrypt-Later (`Noise_XX_25519` & `RLPx`):**
   Modern `go-libp2p` (`internal/p2p/libp2p/server.go:65`) uses `X25519` ECDH and `Secp256k1` peer IDs. Upgrading stream security to hybrid **`X25519 + ML-KEM-768`** (via the Go standard library's `crypto/mlkem`, Go 1.24+) protects Pillar and Sentinel gossip immediately.

---

## Documentation Map

| Section | Document | Purpose |
|---|---|---|
| **Threat & Survey** | [Quantum Threat Model on Zenon](./landscape/quantum-threat-model) | Primitive-by-primitive audit of `go-zenon-v1` under Shor & Grover |
| **Threat & Survey** | [Bitcoin, Solana & Peer L1 Survey](./landscape/bitcoin-and-solana) | `BIP-360`/`361`, Solana Falcon roadmap / `Quantumglow` proposal, EdDSA seed proofs (`PoKoS`), Algorand, Sui, Aptos |
| **Threat & Survey** | [Post-Quantum Signature Evaluation](./landscape/signature-schemes) | Exact byte sizes, verification µs, floating-point determinism & Momentum math |
| **Specification** | [`0x02` Addresses, `AuthRegistry` & KDF](./specification/addresses-and-key-derivation) | 20B address preservation, in-place key rotation ABI, and BIP-39 KDF |
| **Specification** | [`AccountBlock v2` & PK Caching](./specification/account-blocks-and-pk-caching) | `algID` wire format, `AccountStore` PK cache, and Stage-2 pre-verification |
| **Specification** | [Dynamic Plasma Witness Pricing](./specification/dynamic-plasma-and-dos) | Exact witness Plasma formula & Momentum byte-cap enforcement |
| **Specification** | [Consensus, Contracts & P2P](./specification/consensus-bridge-ptlc-p2p) | Pillar rotation, Narwhal BFT certs, `t-of-n` PQ Bridge, PTLC/HTLC & `ML-KEM-768` |
| **Specification** | [Open Design Gaps (Proposed)](./specification/design-gap-resolutions) | Proposed rules for PoKoS transport, `AuthRegistry` precedence & snapshots, `revokeLegacy`, test vectors and fee impact |
| **Migration** | [3-Phase Spork & `Ed25519-PoKoS`](./migration/spork-roadmap-and-pokos) | Activation timeline, legacy sunset rules, and STARK seed-ownership rescue |
| **Migration** | [`go-zenon-v1` Go 1.27 Blueprint](./migration/go-zenon-v1-blueprint) | 8-stage LLM coding blueprint mapped to `L0`–`L9` packages + Bend proof laws |
