---
id: addresses-and-key-derivation
title: 0x02 Addresses, AuthRegistry & Wallet KDF
sidebar_label: 0x02 Addresses & AuthRegistry
sidebar_position: 1
---

# `0x02` Addresses, `AuthRegistry` & Wallet KDF

> **TL;DR:** Keep `types.Address` at **exact 20 bytes (`z1...` Bech32)** so all 12 embedded contracts, ABI words, `AccountHeader`s (`60 B`), and storage keys remain 100% unchanged. Introduce user class byte **`0x02`** (`z1q2…` / `z1qf…` / `z1qg…` / `z1qt…` under HRP `"z"`) for fresh post-quantum accounts, deploy a `13th` embedded contract **`AuthRegistryContract`** (`0x01...`) so existing `0x00` addresses with locked `Stake`, `Pillar`, or `Sentinel` state can rotate to a PQ key **in place**, and derive all PQ keys deterministically from existing 24-word `BIP-39` seeds.

---

## 1. Preserving the 20-Byte `types.Address` Invariant

In `go-zenon-v1/internal/types/address.go:11-28`, `Address` is a `[20]byte` value type permeated throughout consensus:

* Every ABI `"address"` parameter across all 12 embedded contracts (`internal/codec/abi/`) unpacks into `[20]byte`.
* `types.AccountHeader` (`internal/types/account_header.go`) is a fixed `60-byte` tuple `Address[20] || Hash[32] || Height[8]` sorted lexicographically inside `Momentum.Content`.
* `AccountBlock.ComputeHash()` (`internal/nom/account_block.go:152-153`) places `Address` at bytes `104..124` and `ToAddress` at `124..144` of the fixed `306-byte` preimage.

Changing `AddressSize` from `20` to `32` bytes would fork every ABI selector, storage key (`ProducingPillarNameKey`, `DelegationInfoKey`, etc.), RPC payload, and `AccountBlock` hash preimage. Instead, Zenon's existing **class byte `addr[0]`** cleanly namespaces post-quantum accounts within the exact 20-byte envelope:

| `addr[0]` | Constant Name | Bech32 Prefix (`HRP = "z"`) | Meaning & Payable Status |
|:---:|---|---|---|
| `0x00` | `UserAddrByte` | `z1qq…` / `z1qp…` / `z1qz…` / `z1qr…` | Legacy `Ed25519` user address (may bind a PQ key in `AuthRegistry`) |
| `0x01` | `ContractAddrByte` | `z1qxemdedded...` | Canonical Embedded Contract address |
| **`0x02`** | **`PQUserAddrByte`** | **`z1q2…` / `z1qf…` / `z1qg…` / `z1qt…`** | **Native Post-Quantum user address** (`algID` ∈ `{0x01, 0x02, 0x03, 0x81}`) |

> **Bech32 prefix note:** the class byte fills only the first 8 of the first 10 encoded bits, so every class byte from `0x00` to `0x07` encodes to a leading `z1q`. The class shows in the next character, which also carries the top 2 bits of `addr[1]`: `q`/`p`/`z`/`r` → `0x00`, `y`/`9`/`x`/`8` → `0x01`, `g`/`f`/`2`/`t` → `0x02`.

:::info Required Helper Updates in `internal/types/address.go` & `ptlc.go`
1. Update `(a Address) IsUserAddress() bool` (`address.go:197`) from `a[0] == UserAddrByte` to:
   `a[0] == UserAddrByte || (pqSporkActive && a[0] == PQUserAddrByte)`.
2. Update `ptlc.IsPayableDestination(addr)` (`internal/vm/contracts/ptlc/ptlc.go:289`) to accept both `0x00` (if not sunset) and `0x02` user addresses.
:::

---

## 2. Canonical `0x02` Address Derivation Formula

To prevent cross-algorithm preimage collisions, a `0x02` address hashes a domain-separated tag, the 1-byte `algID`, and the exact canonical public key encoding:

```text
DomainTag   = "zenon-pq-addr:v1"                 // 16 ASCII bytes
Preimage    = DomainTag || [algID] || pqPubKey   // 17 + len(pqPubKey) bytes
Digest      = FIPS202_SHA3_256(Preimage)         // 32 bytes
Address[0]  = 0x02
Address[1:] = Digest[0:19]                       // 19 bytes (152 bits)
```

| `algID` | Scheme | `len(pqPubKey)` | Exact `Preimage` Length | Allowed on `0x02` Address? |
|:---:|---|---:|---:|:---:|
| `0x01` | `ML-DSA-44` | `1,312 B` | `1,329 B` | Yes |
| `0x02` | `FN-DSA-512` | `897 B` | `914 B` | Yes *(post-Phase 2)* |
| `0x03` | `SLH-DSA-SHAKE-128s` | `32 B` | `49 B` | Yes |
| `0x81` | `Hybrid Ed25519 + ML-DSA-44` | `32 + 1,312 = 1,344 B` | `1,361 B` | Yes |

* **Bech32 vs. Bech32m Encoding:** `internal/types/address.go:175` (`ParseAddress`) **already accepts both BIP-173 Bech32 and BIP-350 Bech32m**, while `String()` emits canonical 40-character lowercase Bech32 (`z1...`) for full backwards compatibility with existing explorers and RPC clients.

---

## 3. In-Place Key Rotation via `AuthRegistryContract`

### Why Sending Funds to a New Address Is Insufficient on Zenon

On Zenon Alphanet, four embedded contracts lock high-value state to an immutable `types.Address` that **cannot** be transferred via `UserSend`:

1. **`PillarContract` (`internal/vm/contracts/pillar/pillar.go:220`):** `UpdatePillar` rotates `BlockProducingAddress` and `RewardWithdrawAddress`, **but NEVER `StakeAddress`** (`15,000 ZNN` locked; revoking destroys the Pillar slot permanently!).
2. **`StakeContract` (`internal/vm/contracts/stake/stake.go`):** Time-locked ZNN stakes (`1` to `12` months) can only be cancelled after `expirationTime` by the original `Address`.
3. **`SentinelContract` (`5,000 ZNN + 50,000 QSR`):** Bound to the registering `Address`.
4. **`LiquidityContract` & Governance (`SporkAddress`, `BridgeInfo.Administrator`):** Bound to `0x00` addresses.

### `AuthRegistryContract` Specification

Deploy **`AuthRegistryContract`** (`0x01` embedded class address `z1qxemdeddedxauthregystryxxxxxxxxxx...`) gated by `PostQuantumAccountsSpork`:

```json
[
  {"type":"function","name":"RotateKey","inputs":[
    {"name":"algId","type":"uint8"},
    {"name":"newPublicKey","type":"bytes"},
    {"name":"newKeyPopSignature","type":"bytes"},
    {"name":"revokeLegacy","type":"bool"}
  ]},
  {"type":"function","name":"RescueWithPoKoS","inputs":[
    {"name":"targetAddress","type":"address"},
    {"name":"algId","type":"uint8"},
    {"name":"newPublicKey","type":"bytes"},
    {"name":"starkProof","type":"bytes"}
  ]},
  {"type":"variable","name":"authRecord","inputs":[
    {"name":"algId","type":"uint8"},
    {"name":"publicKeyHash","type":"hash"},
    {"name":"publicKey","type":"bytes"},
    {"name":"legacyRevoked","type":"bool"},
    {"name":"updatedHeight","type":"uint64"}
  ]}
]
```

#### Storage Layout Inside `AuthRegistryContract` (`[0x04]` Contract State)

* **Key:** `[0x01] || userAddr[20]` (`21 bytes`) → ABI-packed `authRecord`.
* **Proof of Possession (`newKeyPopSignature`):** Prevents a user from bricking their account by accidentally registering a corrupted `newPublicKey` for which they do not hold the secret key. `newKeyPopSignature` MUST verify under `(algId, newPublicKey)` over the 32-byte `SHA3-256` digest of a 57-byte domain-separated preimage (`20 + 8 + 20 + 8 + 1` bytes):
  `SHA3-256("zenon-auth-rotate:v1" || be_u64(chainId) || sendBlock.Address[20] || be_u64(sendBlock.Height) || [algId])`.
* **Immediate Legacy Lockout (`revokeLegacy = true`):** Once `AuthRegistryContract` executes `ReceiveBlock`, `legacyRevoked` becomes `true`. From the next Momentum onward, `accountBlockVerifier.signature` **rejects** `Ed25519` (`algID = 0x00`) on `userAddr`—even before the Phase 3 network-wide sunset!
* **Zero-Exposure First Tx for Untouched `0x00` Accounts:** During Phase 1–2, an untouched `0x00` account (`Height = 1`) whose first block is a `UserSend` (or `UserReceive` followed immediately in the same Momentum by `RotateKey`) only exposes its `Ed25519` key for a single 10-second slot before `legacyRevoked = true` permanently locks out Shor attacks.

:::caution Open design gaps (proposed resolutions)
* **`revokeLegacy = false` is undefined.** Once a record exists, the resolution flowchart always uses the record's key, so the flag changes nothing. See [Proposed Resolutions §3](./design-gap-resolutions#revoke-legacy).
* **The rotation is not pinned to a Momentum.** "From the next Momentum onward" does not say which state verifiers read. The exposure window is also at least two Momentums plus mempool time, not one 10-second slot. See [§4](./design-gap-resolutions#auth-snapshot).
* **The Ed25519-authorized `RotateKey` can be raced by a CRQC.** See [§2](./design-gap-resolutions#authregistry-precedence).
:::

---

## 4. Deterministic `BIP-39` Key Derivation (Zero New Seed Phrases)

Zenon wallets (`syrius`, `znn_cli_dart`, `go-zenon-v1/internal/crypto/slip0010.go`) currently derive `Ed25519` keys from a 24-word `BIP-39` mnemonic (`64-byte` PBKDF2-HMAC-SHA512 seed) along:

```text
Classical Path: m / 44' / 73404' / <accountIndex>'   (HMAC-SHA512 key = "ed25519 seed")
```

To guarantee **strict cryptographic domain separation** (so compromising a classical `SLIP-0010` child key or chain code leaks zero bits about any post-quantum key, even to an unbounded quantum adversary), post-quantum keys MUST use a dedicated master HMAC domain tag and purpose subtree:

```text
Master Node:    HMAC-SHA512(Key = "zenon-pq-slip0010:v1", Data = bip39Seed64)
Derivation:     m / 44' / 73404' / 1' / <algId>' / <accountIndex>'
```

| `algId'` Segment | Target Scheme | Seed Extraction from 32-Byte Leaf `SLIP0010Key.Key` |
|:---:|---|---|
| `1'` (`0x80000001`) | `ML-DSA-44` | Pass `leaf.Key[0:32]` directly to `mldsa.NewPrivateKey(mldsa.MLDSA44(), leaf.Key[:])` |
| `2'` (`0x80000002`) | `FN-DSA-512` | Expand `SHAKE256("zenon-fndsa512-keygen:v1" \|\| leaf.Key[:], 64)` into deterministic fixed-point FIPS 206 (draft) keygen |
| `3'` (`0x80000003`) | `SLH-DSA-SHAKE-128s` | Expand `SHAKE256("zenon-slhdsa128s-keygen:v1" \|\| leaf.Key[:], 48)` → `(SK.seed[16], SK.prf[16], PK.seed[16])` |

:::tip UX Win for Syrius Users
Because all three post-quantum tiers derive deterministically from the exact same `bip39Seed64`, **existing Syrius users do not need to write down a new 24-word recovery phrase**. Restoring their existing mnemonic in a PQ-upgraded Syrius wallet automatically recovers both their legacy `0x00` accounts and their `0x02` / `AuthRegistry`-rotated PQ accounts!
:::
