---
id: design-gap-resolutions
title: Proposed Resolutions for Open Design Gaps
sidebar_label: Open Design Gaps (Proposed)
sidebar_position: 5
---

# Proposed Resolutions for Open Design Gaps

:::info Status: proposal, not adopted
This page is a review proposal. It lists gaps in the current specification pages and proposes wording to close each one, using RFC 2119 keywords (MUST, SHOULD, MAY). Nothing here is part of the specification until the author adopts it. Parameters marked *proposed* still need a decision or a benchmark. Pages affected by a proposal link back to the relevant section here.
:::

> **TL;DR:** Seven gaps need a decision before Phase 1 code freezes. The `Ed25519-PoKoS` proof does not fit any current transaction limit. An Ed25519-authorized `AuthRegistry.RotateKey` can be raced by a quantum attacker, and the rightful owner then has no way back. `revokeLegacy = false` has no defined meaning. The `AuthRegistry` state used to verify a block is not pinned to a Momentum, which can split clients. The remaining gaps are cross-client test vectors, user-facing fee impact, and smaller scope items. Most fixes reuse rules `go-zenon-v1` already applies to sporks.

| § | Gap | Severity | Pages affected |
|:---:|---|:---:|---|
| [1](#pokos-transport) | `Ed25519-PoKoS` proof cannot be carried or priced | Critical | Spork Roadmap & PoKoS, Dynamic Plasma, Blueprint |
| [2](#authregistry-precedence) | `RotateKey` takeover race; PoKoS cannot undo it | High | Addresses & AuthRegistry, Spork Roadmap & PoKoS |
| [3](#revoke-legacy) | `revokeLegacy` flag is undefined | Medium | Addresses & AuthRegistry, AccountBlock v2 |
| [4](#auth-snapshot) | `AuthRegistry` snapshot not pinned; exposure window understated | High | Addresses & AuthRegistry, AccountBlock v2, Blueprint |
| [5](#cross-client-parity) | No cross-client test vectors; FN-DSA keygen not reproducible | High | Addresses & KDF, Blueprint |
| [6](#economics) | Fee and capacity impact on users not stated | Medium | Dynamic Plasma |
| [7](#remaining-gaps) | Sunset sends, Pillar key caching, libp2p authentication, ecosystem scope | Medium | Consensus & P2P, Threat Model |

---

## 1. Carrying and Pricing `Ed25519-PoKoS` Proofs {#pokos-transport}

### Problem

* `RescueWithPoKoS` passes `starkProof` as ABI calldata, and the spec estimates the proof at `~65–110 KB` ([Spork Roadmap §3](../migration/spork-roadmap-and-pokos#3-exact-ed25519-pokos-relation-on-zenon)). `go-zenon-v1` rejects calldata above `MaxDataLength = 16,384` bytes (`internal/pow/plasma.go:25`; enforced for embedded calls at `plasma.go:295`).
* Even with that limit lifted, calldata costs `ABByteDataPlasma = 68` per byte. A `65–110 KB` proof would cost `~4.4M–7.5M` plasma, more than the whole default `MaxBasePlasmaInMomentum = 4,200,000`. No Momentum could include it.
* The size and prove-time figures (`~45,000` trace rows, `~0.8 s`) have no benchmark behind them. The circuit has to compute SHA-512 (64-bit word arithmetic) and a fixed-base Edwards25519 scalar multiplication over `GF(2^255 − 19)`. Neither is native to the 31- or 64-bit fields that STARKs use. The research this design builds on (IACR ePrint 2025/1368, Project Eleven) treats proving cost as the main open engineering question. Treat the current figures as unverified.
* The blueprint's eight stages contain no STARK verifier. Its "no new `go.mod` dependency" statement is scoped to Phase 1 and stays true, but the Phase 3 verifier is a new consensus-critical component that nobody has planned yet.

### Proposed rules

1. **Method-specific calldata limit.** `GetBasePlasmaForAccountBlock` already resolves the embedded method selector before it checks `MaxDataLength` (`internal/pow/plasma.go:290-296`). For `AuthRegistry.RescueWithPoKoS` only, the limit MUST be `MaxPoKoSDataLength` (*proposed* `131,072` bytes) instead of `MaxDataLength`. Every other method keeps `16,384`.
2. **Witness-rate pricing for the proof.** The proof is verified once and never written to contract state, so it MUST be priced like witness bytes, not like calldata:

   ```text
   RescuePlasma = EmbeddedSimplePlasma
                + (len(Data) − 4) × ABWitnessBytePlasma     // 17, see Dynamic Plasma §2
                + PoKoSVerifyPlasma                         // set from benchmark (rule 5)
   ```

   For a `65–110 KB` proof the first two terms come to `~1.16M–1.92M` plasma (`~550–915` QSR of fusion at `2,100` plasma per QSR). That fits under the default Momentum cap.
3. **Per-Momentum cap.** A Momentum MUST NOT include more than `MaxRescuesPerMomentum` (*proposed* `4`) `RescueWithPoKoS` calls. The cap is independent of plasma because the `~2.5 ms` verify-time estimate is unmeasured.
4. **Sponsorship.** Any account MAY send `RescueWithPoKoS` for any `targetAddress`. The proof binds `newKeyDigest`, so a sponsor or a front-runner cannot redirect the result. Wallets, exchanges and community relayers can therefore pay the plasma for dormant holders who have no fused QSR. PoW alone also works but is slow: `difficulty = plasma × 1,500` means `~1.7–2.9 × 10⁹` expected SHA3 evaluations (today: `31.5M`), minutes to tens of minutes on one core. This is still within `PostDPMaxDifficultyForAccountBlock = 315,000,000,000,000` (`internal/pow/plasma.go:41`).
5. **Benchmark gate.** `LegacyCryptoSunsetSpork` MUST NOT be scheduled until all of the following hold:
   * a reference prover and a consensus verifier exist in both Go and Rust;
   * proof size, prove time on a consumer laptop and on a phone, and verify time are measured and published;
   * `MaxPoKoSDataLength`, `PoKoSVerifyPlasma` and `MaxRescuesPerMomentum` are set from those measurements.
6. **Blueprint.** Add a Stage 9 for the PoKoS verifier (for example `internal/crypto/pokos`, layer `L1`). State whether it will be written in-house or ported from an existing FRI verifier, and who audits it.

:::note Alternative: prunable proof witness
The proof could instead travel as a prunable witness field, with only `SHA3-256(starkProof)` in `Data`. That avoids storing `~100 KB` per rescue forever. However, it adds a field to the `AccountBlock v2` wire format: Protobuf tag `24` and one more RLP element. That field would have to be reserved in v2 at Phase 1, even though nothing uses it until rescue is enabled. Decide between the two options before Phase 1 freezes the v2 format.
:::

---

## 2. `AuthRegistry` Takeover Race and PoKoS Precedence {#authregistry-precedence}

### Problem

* `RotateKey` is authorized by the Ed25519 signature on the send block that calls it. Between the arrival of a CRQC and the activation of `LegacyCryptoSunsetSpork`, any account whose Ed25519 public key is on-chain can be impersonated. That includes every Pillar owner, staker and Sentinel operator who has sent a block. The attacker recovers the scalar and sends `RotateKey` with the attacker's own PQ key.
* `RescueWithPoKoS` requires that `authRecord` "MUST NOT already exist" ([Spork Roadmap §3](../migration/spork-roadmap-and-pokos#public-inputs-x)). After a hijack, the rightful owner still holds the mnemonic but can never use PoKoS on that address. Locked positions (Pillar stake, time-locked stakes, Sentinel collateral) go to whoever holds the hijacked registration, even after Phase 3.
* PoKoS is enabled only in Phase 3, so it cannot help during the period when the race actually happens.

### Proposed rules

1. **Sticky legacy provenance.** Add `legacyRooted` (`bool`) to `authRecord`.
   * An Ed25519-authorized `RotateKey` that creates a record sets it to `true`.
   * A PQ-authorized `RotateKey` keeps its current value.
   * Only `RescueWithPoKoS` sets it to `false`.
2. **One Ed25519 registration per address.** If an address already has a record, `RotateKey` MUST be authorized by the registered key. That means the calling send block's `algID ≠ 0x00` and its signature verifies against the record. An Ed25519-signed `RotateKey` for such an address MUST be rejected. If two Ed25519 rotations race during the activation window (see [§4](#auth-snapshot)), whichever the contract processes first wins and the other fails. A wrong winner can then be undone with PoKoS (rule 3).
3. **PoKoS precedence.** `RescueWithPoKoS` MUST succeed if no record exists **or** the existing record has `legacyRooted = true`. On success it replaces the record. PoKoS proves knowledge of the seed, which a CRQC attacker does not have. Letting it override any Ed25519-rooted registration therefore hands the address back to whoever holds the seed.
4. **Replay protection.** Add `recordNonce` (`uint64`, incremented on every write) to `authRecord`, and add it to the PoKoS public inputs: `x = (chainId, targetAddress, newKeyDigest, recordNonce)`. Without a record, `recordNonce = 0`. A proof made against an older record state then fails after the record changes.
5. **Enable PoKoS early.** `RescueWithPoKoS` SHOULD activate as soon as its verifier passes the [§1](#pokos-transport) gate, ideally no later than `PostQuantumConsensusSpork`, instead of waiting for Phase 3. This gives two things:
   * Untouched `0x00` accounts can register a PQ key without ever revealing their Ed25519 key, which is the only path with zero exposure.
   * Hijacked accounts can be reclaimed during Phases 1–2.
6. **Pre-built emergency switch.** The `LegacyCryptoSunsetSpork` code MUST ship, inactive, in the same release as Phases 1–2. An early CRQC warning then needs only a spork activation (`EnforcementDelay = 6` Momentums), not a software release. Optionally, add an intermediate `LegacyRotationFreezeSpork`: it rejects Ed25519-authorized `RotateKey`, so new registrations must go through PoKoS, while ordinary Ed25519 transfers keep working.

:::caution Trade-off of rule 3
Under rule 3, anyone holding the mnemonic can always reclaim a legacy-rooted address. If the mnemonic itself leaks, the thief can do the same. In the default setup this adds no new loss, because every PQ key is derived from the same mnemonic ([Addresses §4](./addresses-and-key-derivation#4-deterministic-bip-39-key-derivation-zero-new-seed-phrases)) and the thief has those keys too. It does matter for an owner who registered a key from a *different* seed, such as a separate hardware device. For that case, an optional `SealRecord()` (callable only with the registered PQ key) MAY clear `legacyRooted` after `SealDelay` Momentums. A PoKoS rescue during the delay cancels the seal.
:::

---

## 3. Defining `revokeLegacy` {#revoke-legacy}

### Problem

The resolution flowchart ([AccountBlock v2 §3](./account-blocks-and-pk-caching#deterministic-resolution-order-during-verification)) works as follows. If an `AuthRegistry` record exists, `ActiveKey` is the record's key and every block must omit `PublicKey`. An Ed25519 block from that address then fails the signature check whether `legacyRevoked` is `true` or `false`. So `revokeLegacy = false` changes nothing, unless a dual-key mode is intended. No page specifies such a mode: which key verifies a `Version == 1` block, whether `ErrABPublicKeyMustBeCached` applies to it, or how the flag is later set.

### Option A (recommended): remove the flag

* Remove `revokeLegacy` from `RotateKey` and `legacyRevoked` from `authRecord`.
* Once a record is in effect ([§4](#auth-snapshot)), the address accepts only blocks signed by the registered key. `Version == 1` and `algID = 0x00` blocks from it MUST be rejected.

This matches the existing flowchart and gives each address exactly one valid key at any Momentum height. It also removes a mode that would leave a registered address open to Shor's algorithm until Phase 3.

### Option B: define a transition mode

Choose this only if a transition mode is truly needed, for example for hardware wallets that cannot yet sign ML-DSA. The mode then needs a full definition:

* While `legacyRevoked = false`, the verifier accepts two kinds of block:
  * v2 blocks signed with the registered key, with `PublicKey` omitted;
  * v1 Ed25519 blocks that carry the 32-byte Ed25519 key. These are checked against the address itself, not the record. `ErrABPublicKeyMustBeCached` does not apply to `algID = 0x00` blocks.
* A new `RevokeLegacy()` method, callable only with the registered PQ key, sets `legacyRevoked = true`. No method can set it back.
* An Ed25519-signed block MUST NOT call any `AuthRegistry` method (this combines with [§2](#authregistry-precedence) rule 2).
* `LegacyCryptoSunsetSpork` sets `legacyRevoked = true` on every record.
* Wallets MUST show that the address stays quantum-vulnerable until revocation.

---

## 4. Deterministic `AuthRegistry` Snapshot Rule {#auth-snapshot}

### Problem

* Verifying a user block depends on `AuthRegistry` contract state, and that state changes asynchronously. The `RotateKey` send is confirmed in one Momentum. The contract can receive it only after that, because `GenerateContractReceive` requires the send's confirmation height (`internal/vm/supervisor/vm.go:549`). The contract's receive block is confirmed in a later Momentum.
* The spec says only "from the next Momentum onward". It does not say which state a verifier reads: the frontier at mempool admission, the parent of the Momentum being checked, or the block's own `MomentumAcknowledged`. Mempool admission and Momentum validation can then disagree about the same block. Two independent clients (`go-zenon-v1`, `zenon-rs`) can disagree about a Momentum, which forks the network.
* The claim that a first transaction exposes the Ed25519 key "for a single 10-second slot" ([Addresses §3](./addresses-and-key-derivation#authregistrycontract-specification)) is optimistic. Ed25519 blocks from the address stay valid in the Momentum that confirms the send and at least the next one, which confirms the contract receive. On top of that comes the time the send waits in the mempool.

`go-zenon-v1` already solves the same problem for sporks, in four parts:

| Mechanism | Where |
|---|---|
| Spork state is evaluated at `block.MomentumAcknowledged` | `isSporkActiveAtHeight(…, block.MomentumAcknowledged.Height, …)` in `internal/vm/verifier/account_block.go:903` |
| A block is rejected if its acknowledged Momentum is older than a spork enforced at the frontier | Recency Rule 5, `ErrABMAStale`, `internal/chain/recency.go:127-130` |
| `MomentumAcknowledged` never decreases along an account chain | `ErrABMAGap`, `internal/vm/verifier/account_block.go:848` |
| A height-indexed spork record that rolls back with reorgs | `internal/chain/spork_index.go` |

### Proposed rules

1. **`AuthIndex`.** Nodes MUST keep a height-indexed `AuthIndex`, modelled on the spork index. For every address it records the sequence of `(effectiveHeight, recordDigest)`. Here `effectiveHeight` is the height of the Momentum that confirms the `AuthRegistry` receive block that wrote the record. Rolling back a Momentum (`VersionedStore.Pop()`) MUST roll back its `AuthIndex` entries.
2. **Key resolution anchor.** For a user block `B`, the record used in the resolution flowchart is the one in effect at `B.MomentumAcknowledged.Height`. If no record is in effect there, verification falls back to `AccountStore[0x09]` or the first-reveal path, as the flowchart already says.
3. **Staleness.** Let `P` be the parent of the Momentum being built or verified; for mempool admission, `P` is the current frontier. If `B.Address` has an `AuthIndex` entry whose `effectiveHeight` satisfies `B.MomentumAcknowledged.Height < effectiveHeight ≤ P.Height`, then `B` MUST be rejected with `ErrABAuthStale`. Combined with rule 2, every accepted block is verified against the record in effect at `P`, and the decision depends only on `(B, P)`.
4. **Pipeline placement.** Stage 2 pre-verification uses rule 2. The state at an acknowledged Momentum is historical and immutable, so it can be read without locks. Stage 4 applies rule 3 as an `O(1)` check against the frontier. This fits the existing two-path pre-verification ([AccountBlock v2 §4](./account-blocks-and-pk-caching#4-preserving-lock-free-stage-2-parallel-pre-verification)).
5. **Corrected exposure statement.** Replace the "single 10-second slot" sentence with the following. An Ed25519 key revealed by a `RotateKey` send stays usable from the moment the send is broadcast until the Momentum that confirms the `AuthRegistry` receive, inclusive. That is at least two Momentums (`~20 s`) after the send is confirmed, plus its mempool time. Only a PoKoS-first registration ([§2](#authregistry-precedence) rule 5) has zero exposure.

---

## 5. Cross-Client Verification Parity {#cross-client-parity}

### Problem

Phase 1 puts three new verifiers into consensus, and the blueprint plans two independent implementations: Go stdlib `crypto/mldsa` and RustCrypto `ml-dsa`, with `slh-dsa` and `fn-dsa` to follow. If the two clients ever disagree about whether one signature encoding is valid, the network forks. The spec has no shared test vectors and no differential testing requirement. Many of its numbers (address prefixes, PoP length, wire sizes, plasma) are also hand-computed and have already drifted between pages.

### Proposed rules

1. **Spec-level test vectors, checked in CI.** Publish JSON vectors under `static/test-vectors/`. Both `go-zenon-v1` and `zenon-rs` MUST pass them, and the site build SHOULD recompute them so pages cannot drift. They cover:
   * mnemonic → per-`algId` leaf seed → public key → `0x02` address (Bech32);
   * the `RotateKey` proof-of-possession preimage and digest;
   * witness wire lengths per `algID`;
   * `CanonicalBasePlasma` for sample blocks;
   * snapshot scenarios: stale `MomentumAcknowledged`, a rotation in flight, and a reorg across a rotation.
2. **Primitive vectors.** Both clients' CI MUST run the NIST ACVP vectors for ML-DSA (FIPS 204) and SLH-DSA (FIPS 205), plus the C2SP Wycheproof vectors for malformed encodings.
3. **Differential fuzzing.** Feed the same `(publicKey, message, context, signature)` to both verifiers. Any accept/reject disagreement is a consensus bug. The corpus MUST include:
   * non-canonical encodings;
   * wrong lengths;
   * context strings at the 255-byte limit;
   * `algID`/length mismatches in the wire parser.
4. **FN-DSA key generation.** FIPS 206 is still a draft, and generating an FN-DSA key from a seed is not standardized. Implementations differ in how they consume the seed and in floating- versus fixed-point arithmetic. The spec asks for a "deterministic fixed-point" keygen but does not pin an algorithm. A `0x02` FN-DSA address is a hash of the public key, so a wallet whose keygen differs cannot recover the account from the mnemonic. Until FIPS 206 is final:
   * the spec MUST pin one keygen implementation and version;
   * the project MUST publish mnemonic → FN-DSA public-key vectors, and wallets MUST pass them;
   * ML-DSA-44 SHOULD be the default for seed-derived user wallets. FN-DSA-512 SHOULD be limited to keys that are generated once and backed up as key files, such as Pillar and Guardian keys.

---

## 6. User-Facing Economics {#economics}

### Problem

The plasma page prices witness bytes correctly but does not spell out what users will experience. Plasma from fusion is a budget that frees up as blocks confirm. With the same fused QSR, a user can therefore keep only `21,000 / CanonicalBase` as many blocks in flight as today. Per-Momentum capacity drops in the same proportion until `MaxBasePlasmaInMomentum` is raised.

| Block type | `CanonicalBase` | vs. today | Expected PoW hashes | Max blocks per Momentum at `4.2M` | at `12.6M` |
|---|---:|---:|---:|---:|---:|
| `Ed25519` *(today)* | `21,000` | `1.0×` | `31.5M` | `200` | `600` |
| `FN-DSA-512`, key cached | `31,757` | `1.5×` | `47.6M` | `132` | `396` |
| `ML-DSA-44`, key cached | `62,625` | `3.0×` | `93.9M` | `67` | `201` |
| `ML-DSA-44`, first block | `84,946` | `4.0×` | `127.4M` | `49` | `148` |
| `SLH-DSA-SHAKE-128s` | `194,937` | `9.3×` | `292.4M` | `21` | `64` |

Fused-QSR equivalents for each row are in [Dynamic Plasma §3](./dynamic-plasma-and-dos#3-resulting-plasma--qsr-fusion-schedule-across-schemes).

### Proposed rules

1. **Raise capacity as part of the spork.** `PostQuantumAccountsSpork` itself MUST raise `MaxBasePlasmaInMomentum` from `4,200,000` to `12,600,000`; it should not be left to a separate `Plasma.SetVariables` call. `FusedPlasmaTarget` and `PowPlasmaTarget` (both `1,050,000` by default, `internal/pow/dynamic_plasma.go:21-22`) MUST scale by the same factor so the price controller's equilibrium does not shift. The same change also triples the Ed25519 ceiling to `600` blocks per Momentum during the transition; node bandwidth tests should cover that rate.
2. **State the impact.** The spec and wallet release notes MUST say plainly what changes for users with the same fused QSR:
   * on cached ML-DSA-44 they can keep about one third as many blocks in flight as today, and about two thirds on FN-DSA-512;
   * PoW-only users wait `3–9×` longer per block.

   Wallets SHOULD show the plasma cost of each block before signing.
3. **Cheaper default after FIPS 206.** Once FIPS 206 is final and the [§5](#cross-client-parity) keygen vectors exist, wallets SHOULD default new accounts to FN-DSA-512, which costs `1.5×` today's plasma instead of `3×`.
4. **Open policy question.** It is up to the author whether to soften the transition, for example with a time-limited lower `ABWitnessBytePlasma` for v2 blocks or by rebalancing fusion units. Any discount MUST leave `VerifyComputePlasma` unchanged, so that the CPU bound in [Dynamic Plasma §4](./dynamic-plasma-and-dos#4-consensus-invariants-preserved-by-this-formula) still holds.

---

## 7. Remaining Gaps {#remaining-gaps}

### 7.1 Sends to unmigrated `0x00` addresses after the sunset

After `LegacyCryptoSunsetSpork`, a `0x00` address without a record cannot sign anything. Funds sent to it can only be reached through PoKoS. Nothing stops users or exchanges from sending there anyway. Bitcoin's `BIP-361` handles the same situation by blocking new sends to vulnerable outputs in its first phase.

* From `PostQuantumConsensusSpork` on, wallets MUST warn before a send to a `0x00` address that has no record.
* From `LegacyCryptoSunsetSpork` on, a `UserSend` MUST be rejected with `ErrABToLegacyAddress` if its `ToAddress` is a `0x00` address with no record in effect at the block's `MomentumAcknowledged`. This uses the same anchor as [§4](#auth-snapshot), so the check is deterministic.
* Sends from embedded contracts are exempt, because they cannot fail. They stay claimable after a PoKoS rescue.

### 7.2 Pillar keys in Momentum headers

After Phase 2, every Momentum carries `Momentum.PublicKey` (`1,313 B` for ML-DSA-44) and `Momentum.Signature` (`2,421 B`) ([Consensus §1](./consensus-bridge-ptlc-p2p)). At `8,640` Momentums a day that is `~32 MB/day`, of which `~11 MB` is the producer's key repeated over and over. Instead, each Pillar's producing key SHOULD be recorded once, in `PillarContract` or as an `AuthRegistry` entry for `BlockProducingAddress`. Momentums would then omit `PublicKey` and resolve it from the producer address at the parent Momentum, using the same rule as user blocks in [§4](#auth-snapshot). That removes about 35% of Momentum header witness bytes.

### 7.3 libp2p: key exchange versus authentication

* **Confidentiality.** Go's `crypto/tls` negotiates `X25519MLKEM768` by default since Go 1.24. libp2p's TLS 1.3 transport therefore gets harvest-now-decrypt-later protection without new code, as long as it does not override `tls.Config.CurvePreferences`. `go-libp2p`'s Noise transport offers no ML-KEM handshake today. The "PQ-Noise (`Noise_XX_25519_MLKEM768`)" option in [Consensus §4](./consensus-bridge-ptlc-p2p#4-p2p-transport-go-libp2p--rlpx-retirement) should be marked as future work.
* **Authentication.** [Consensus §4](./consensus-bridge-ptlc-p2p#4-p2p-transport-go-libp2p--rlpx-retirement) item 3 proposes an ML-DSA-44 libp2p host key. However, libp2p's key-type enum covers only RSA, Ed25519, secp256k1 and ECDSA. Adding ML-DSA needs upstream changes to the libp2p specification, `go-libp2p` and `rust-libp2p`, or else a Zenon fork of each. The spec should plan for that work explicitly. Until it lands, Pillars SHOULD bind their PQ keys to each session at the application layer. After the TLS handshake, each side signs `ExportKeyingMaterial("zenon-p2p-pq-auth:v1", nil, 32)` (Go `tls.ConnectionState.ExportKeyingMaterial`) with its ML-DSA producing key. Peers check that signature against the Pillar registry.
* **Overhead.** `X25519MLKEM768` adds `1,184 B` (the ML-KEM-768 encapsulation key, client to server) plus `1,088 B` (the ciphertext, server to client). That is `~2.2 KB` per handshake.

### 7.4 Ecosystem scope

The specification targets `go-zenon-v1` only. Every other component that parses blocks or signs for users must ship before the spork that affects it:

| Component | Required change |
|---|---|
| Official `go-zenon` node (if it keeps running beside `go-zenon-v1`) | The same consensus rules, or a defined cut-over; otherwise a mixed network forks at Phase 1 |
| `zenon-rs` | `AuthIndex`, the [§5](#cross-client-parity) vectors, and the PoKoS verifier |
| Dart SDK, `syrius`, `znn_cli_dart` | v2 block encoding, the PQ KDF, the `AuthRegistry` ABI, and a plasma estimate before signing |
| TypeScript SDK and web wallets | Same as Dart, plus ML-DSA in JavaScript/WASM |
| Ledger app | ML-DSA-44 signing on the device within its memory and screen limits, or a documented "rotate through a hot wallet" path |
| Explorers and indexers | Parse `algID`-prefixed witness fields, show the `0x02` address class, and show each address's registered key |
| Bridge orchestrators / Guardians | The `UnwrapTokenPQ` quorum flow ([Consensus §2](./consensus-bridge-ptlc-p2p)) |
| Exchanges and custodians | Deposit-address migration and the [§7.1](#71-sends-to-unmigrated-0x00-addresses-after-the-sunset) send restriction |

Each row needs a named owner and a release date before the spork that affects it is scheduled.

---

## 8. Edits to Existing Pages If Adopted

| Page | Change |
|---|---|
| [Addresses & AuthRegistry §3](./addresses-and-key-derivation#3-in-place-key-rotation-via-authregistrycontract) | Update the `authRecord` ABI: add `legacyRooted` and `recordNonce`, and remove `revokeLegacy`/`legacyRevoked` (Option A). Add §2 rules 1–3 and §4 rule 5 |
| [AccountBlock v2 §3](./account-blocks-and-pk-caching#deterministic-resolution-order-during-verification) | Add the `AuthIndex` anchor and `ErrABAuthStale` to the resolution flowchart |
| [Dynamic Plasma](./dynamic-plasma-and-dos) | Add `RescuePlasma`, the impact table from §6, and the spork-coupled cap and target raise |
| [Consensus & P2P §4](./consensus-bridge-ptlc-p2p#4-p2p-transport-go-libp2p--rlpx-retirement) | Mark PQ-Noise as future work and add the TLS-exporter binding |
| [Spork Roadmap & PoKoS](../migration/spork-roadmap-and-pokos) | Move `RescueWithPoKoS` activation earlier, add `recordNonce` to the public inputs, add the benchmark gate, and require the Phase 3 code to ship inactive |
| [Blueprint](../migration/go-zenon-v1-blueprint) | Add Stage 9 (PoKoS verifier) and the `AuthIndex` to Stage 5, and wire the test vectors into CI |
