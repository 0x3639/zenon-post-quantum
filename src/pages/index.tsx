import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import styles from './index.module.css';

interface DocCard {
  index: string;
  title: string;
  desc: string;
  to: string;
  cta: string;
}

const CARDS: DocCard[] = [
  {
    index: '01 · THREAT',
    title: 'Quantum Threat Model on Zenon',
    desc: 'Audit of every cryptographic surface in go-zenon-v1: why SHA3-256 and BIP-39 survive Grover, while exposed Ed25519, secp256k1, and PTLC [k]G locks fall to Shor.',
    to: '/docs/landscape/quantum-threat-model',
    cta: 'Audit surfaces →',
  },
  {
    index: '02 · SURVEY',
    title: 'Bitcoin, Solana & Peer L1 Survey',
    desc: 'Deep dive into Bitcoin BIP-360 (P2MR) & BIP-361, the Solana Falcon roadmap & Quantumglow proposal, EdDSA seed-knowledge proofs (Ed25519-PoKoS), plus Algorand, Sui, and Aptos.',
    to: '/docs/landscape/bitcoin-and-solana',
    cta: 'Compare ecosystems →',
  },
  {
    index: '03 · IDENTITY',
    title: '0x02 Addresses & AuthRegistry',
    desc: 'Keep 20-byte types.Address ABI parity across all 12 embedded contracts while enabling in-place PQ key rotation for locked Stake, Pillar, and Sentinel accounts.',
    to: '/docs/specification/addresses-and-key-derivation',
    cta: 'Read address spec →',
  },
  {
    index: '04 · WITNESS',
    title: 'AccountBlock v2 & PK Caching',
    desc: 'Leverage Zenon’s SegWit-like 306-byte hash preimage and sequential per-account chains to cache PQ public keys once—slashing repeat witnesses by up to 57%.',
    to: '/docs/specification/account-blocks-and-pk-caching',
    cta: 'Inspect wire spec →',
  },
  {
    index: '05 · PLASMA',
    title: 'Dynamic Plasma Witness Pricing',
    desc: 'Close the unpriced-witness DoS gap in GetBasePlasmaForAccountBlock with deterministic QSR fusion and PoW pricing for multi-kilobyte post-quantum witnesses.',
    to: '/docs/specification/dynamic-plasma-and-dos',
    cta: 'Review economics →',
  },
  {
    index: '06 · BLUEPRINT',
    title: '3-Phase Spork, PoKoS & Go 1.27 Code',
    desc: 'Zero-CGo Go 1.27 crypto/mldsa & crypto/mlkem implementation guide for go-zenon-v1, Narwhal & Tusk BFT sizing, and STARK-based Ed25519-PoKoS seed rescue.',
    to: '/docs/migration/go-zenon-v1-blueprint',
    cta: 'View Go blueprint →',
  },
];

const WITNESS_BARS = [
  {
    name: 'Ed25519 (Alphanet v1)',
    meta: 'RFC 8032 · Broken by Shor',
    sigPct: '0.81%',
    pkPct: '0.41%',
    firstTx: '96 B total',
    cachedTx: '64 B sig · 32 B pk',
  },
  {
    name: 'FN-DSA-512 (algID 0x02)',
    meta: 'FIPS 206 (draft) · Falcon NTRU Lattice',
    sigPct: '8.44%',
    pkPct: '11.37%',
    firstTx: '1,563 B 1st tx',
    cachedTx: '666 B cached tx',
  },
  {
    name: 'ML-DSA-44 (algID 0x01)',
    meta: 'FIPS 204 · Go 1.27 crypto/mldsa',
    sigPct: '30.68%',
    pkPct: '16.63%',
    firstTx: '3,732 B 1st tx',
    cachedTx: '2,420 B cached tx',
  },
  {
    name: 'ML-DSA-65',
    meta: 'FIPS 204 · NIST Category 3',
    sigPct: '41.95%',
    pkPct: '24.75%',
    firstTx: '5,261 B 1st tx',
    cachedTx: '3,309 B cached tx',
  },
  {
    name: 'SLH-DSA-SHAKE-128s (algID 0x03)',
    meta: 'FIPS 205 · Pure Keccak Vaults',
    sigPct: '99.59%',
    pkPct: '0.41%',
    firstTx: '7,888 B total',
    cachedTx: '7,856 B sig · 32 B pk',
  },
];

export default function Home(): ReactNode {
  return (
    <Layout
      title="zenon-post-quantum · Post-Quantum Architecture for Network of Momentum"
      description="Algorithm-agile Post-Quantum Cryptography specification for the Zenon Network of Momentum: ML-DSA-44, FN-DSA-512, SLH-DSA-SHAKE-128s, PK caching, Dynamic Plasma pricing, and Ed25519-PoKoS.">
      <main className={styles.page}>
        {/* Hero Card */}
        <section className={styles.heroCard}>
          <div className={styles.heroTop}>
            <span className="znn-chip znn-chip-ok">
              <span className="znn-dot" />
              FIPS 204 · 205 · 206 AGILE
            </span>
            <span className="znn-chip znn-chip-wait">
              GO 1.27 STDLIB · ZERO CGO
            </span>
            <span className="znn-chip znn-chip-pink">
              PK-CACHED ACCOUNT CHAINS · ED25519-POKOS
            </span>
          </div>

          <div className={styles.heroMain}>
            <div>
              <h1 className={styles.heroTitle}>
                Post-Quantum Security for{' '}
                <span className={styles.heroAccent}>
                  Zenon Network of Momentum.
                </span>
              </h1>
              <p className={styles.heroSub}>
                An engineering specification and migration roadmap upgrading
                Zenon from classical <code>Ed25519</code> &amp;{' '}
                <code>secp256k1</code> to an algorithm-agile post-quantum stack
                (<code>ML-DSA-44</code>, <code>FN-DSA-512</code>, and{' '}
                <code>SLH-DSA-SHAKE-128s</code>)—exploiting dual-ledger witness
                separation, per-account public-key caching, and native Go 1.27{' '}
                <code>crypto/mldsa</code>.
              </p>
              <div className={styles.heroActions}>
                <Link className={styles.btnPrimary} to="/docs/intro">
                  Read Executive Spec
                </Link>
                <Link
                  className={styles.btnSecondary}
                  to="/docs/migration/go-zenon-v1-blueprint">
                  LLM Go 1.27 Blueprint
                </Link>
                <Link
                  className={styles.btnSecondary}
                  href="pathname:///llms-full.txt">
                  llms-full.txt ↗
                </Link>
              </div>
            </div>

            <div className={styles.termCard}>
              <div className={styles.termHd}>
                <span>ACCOUNTBLOCK V2 · GO 1.27 STDLIB</span>
                <span>CRYPTO/MLDSA</span>
              </div>
              <pre className={styles.termBody}>
                <code>
                  <span className={styles.termComment}>
                    // Deterministic 32B seed from existing BIP-39 mnemonic
                  </span>
                  {'\n'}
                  sk, _ := mldsa.NewPrivateKey(mldsa.MLDSA44(), seed32){'\n'}
                  pk := sk.PublicKey().Bytes(){' '}
                  <span className={styles.termComment}>// 1,312B (cached at H=1)</span>
                  {'\n\n'}
                  <span className={styles.termComment}>
                    // AccountBlock.ComputeHash() stays fixed 306B SHA3-256
                  </span>
                  {'\n'}
                  sig, _ := sk.SignDeterministic(blk.Hash[:], &amp;mldsa.Options&#123;Context: "zenon-ab:v2"&#125;){'\n'}
                  blk.Signature = append([]byte&#123;AlgMLDSA44&#125;, sig...){' '}
                  <span className={styles.termComment}>// 2,421B</span>
                </code>
              </pre>
            </div>
          </div>
        </section>

        {/* Telemetry Metric Strip */}
        <section className={styles.stripCard} aria-label="Post-quantum metrics">
          <div className={styles.stat}>
            <span className={styles.statLabel}>Primary Scheme</span>
            <span className={`${styles.statValue} ${styles.statZnn}`}>
              ML-DSA-44
            </span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Compact / BFT</span>
            <span className={`${styles.statValue} ${styles.statQsr}`}>
              FN-DSA-512
            </span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Hash Vaults</span>
            <span className={`${styles.statValue} ${styles.statPink}`}>
              SLH-DSA-128s
            </span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Cached Repeat Tx</span>
            <span className={`${styles.statValue} ${styles.statZnn}`}>
              666–2,420 B
            </span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>200-Tx Momentum</span>
            <span className={styles.statValue}>6.5% of 8 MiB</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>21-Pillar Cert</span>
            <span className={`${styles.statValue} ${styles.statQsr}`}>
              ~14–51 KB
            </span>
          </div>
        </section>

        {/* Witness Size Visual Comparison */}
        <section className={styles.chartCard}>
          <div className={styles.cardHd}>
            <span>AccountBlock Witness Footprint (First Tx vs. PK-Cached Repeat Tx)</span>
            <div className={styles.chartLegend}>
              <span className={styles.legendItem}>
                <span className={styles.swatchSig} />
                Signature (every tx)
              </span>
              <span className={styles.legendItem}>
                <span className={styles.swatchPk} />
                PublicKey (omitted after H=1)
              </span>
            </div>
          </div>
          <div className={styles.chartBody}>
            {WITNESS_BARS.map((row) => (
              <div key={row.name} className={styles.barRow}>
                <div className={styles.barLabel}>
                  <span className={styles.barName}>{row.name}</span>
                  <span className={styles.barMeta}>{row.meta}</span>
                </div>
                <div className={styles.barTrack}>
                  <div
                    className={styles.barFillSig}
                    style={{width: row.sigPct}}
                  />
                  <div
                    className={styles.barFillPk}
                    style={{width: row.pkPct}}
                  />
                </div>
                <div className={styles.barStats}>
                  <div>{row.firstTx}</div>
                  <div className={styles.barCached}>{row.cachedTx}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Documentation Navigation Cards */}
        <section className={styles.grid}>
          {CARDS.map((card) => (
            <Link key={card.to} className={styles.card} to={card.to}>
              <div className={styles.cardHd}>
                <span>{card.title}</span>
                <span className={styles.cardTag}>{card.index}</span>
              </div>
              <div className={styles.cardBd}>
                <p className={styles.cardDesc}>{card.desc}</p>
                <span className={styles.cardLink}>{card.cta}</span>
              </div>
            </Link>
          ))}
        </section>

        {/* L1 Ecosystem Comparison Matrix */}
        <section className={styles.matrixCard}>
          <div className={styles.cardHd}>
            <span>Cross-Chain Post-Quantum Strategy Matrix (2026)</span>
            <span className={styles.cardTag}>INDUSTRY BENCHMARK</span>
          </div>
          <table className={styles.matrixTable}>
            <thead>
              <tr>
                <th>Network</th>
                <th>Account / Witness Strategy</th>
                <th>Consensus &amp; Migration Path</th>
                <th>Primary Primitives</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Bitcoin</td>
                <td>
                  <code>BIP-360 (P2MR)</code> strips exposed Schnorr key-path;
                  evaluates hash opcodes within 4 MWU cap
                </td>
                <td>
                  <code>BIP-361</code> legacy P2PK/ECDSA sunset + ZK seed rescue
                  proposals
                </td>
                <td>
                  <span className="znn-chip znn-chip-wait">
                    P2MR · SLH-DSA / OP_CAT
                  </span>
                </td>
              </tr>
              <tr>
                <td>Solana</td>
                <td>
                  Falcon-512 named primary PQ signature (Apr 2026 roadmap,
                  SIMD-0416 syscall); Winternitz cold vaults
                </td>
                <td>
                  <code>Quantumglow</code> hash consensus (research proposal) +
                  EdDSA seed-knowledge proofs (Mysten Labs research)
                </td>
                <td>
                  <span className="znn-chip znn-chip-wait">
                    FN-DSA-512 · XMSS (proposed)
                  </span>
                </td>
              </tr>
              <tr>
                <td>Algorand / Sui / Aptos</td>
                <td>
                  Native Falcon-1024 accounts (Algorand); address-to-auth-key
                  decoupling &amp; aliases (Sui / Aptos AIP-137)
                </td>
                <td>
                  Falcon state proofs; opt-in hybrid MultiKey &amp; deterministic
                  32B BIP-39 seeds
                </td>
                <td>
                  <span className="znn-chip znn-chip-pink">
                    Falcon-1024 · ML-DSA-65 · SLH-DSA
                  </span>
                </td>
              </tr>
              <tr>
                <td>Zenon (Recommended)</td>
                <td>
                  <code>0x02</code> PQ addresses + <code>AuthRegistry</code>{' '}
                  in-place rotation + Account-Chain PK caching + Witness Plasma
                </td>
                <td>
                  3-Phase Spork + 30-Pillar unaggregated BFT certs +{' '}
                  <code>Ed25519-PoKoS</code> rescue
                </td>
                <td>
                  <span className="znn-chip znn-chip-ok">
                    ML-DSA-44 · FN-DSA-512 · SLH-DSA-128s
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </section>
      </main>
    </Layout>
  );
}
