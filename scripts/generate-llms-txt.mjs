import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const docsDir = path.join(rootDir, 'docs');
const staticDir = path.join(rootDir, 'static');
const rawDocsOutDir = path.join(staticDir, 'raw');

const SITE_URL = process.env.DOCUSAURUS_URL ?? 'https://0x3639.com';
const BASE_URL = (process.env.DOCUSAURUS_BASE_URL ?? '/zenon-post-quantum/').replace(/\/?$/, '/');
const FULL_BASE = `${SITE_URL}${BASE_URL}`;

const ORDERED_DOCS = [
  {
    relPath: 'intro.md',
    slug: 'docs/intro',
    title: 'Executive Overview & Architecture',
    summary:
      '60-second TL;DR, 3-tier NIST post-quantum stack (ML-DSA-44, FN-DSA-512, SLH-DSA-SHAKE-128s), architectural invariants, and LLM ingestion map.',
  },
  {
    relPath: 'landscape/quantum-threat-model.md',
    slug: 'docs/landscape/quantum-threat-model',
    title: 'Quantum Threat Model on Zenon (NoM)',
    summary:
      'Complete cryptographic audit of go-zenon-v1: Shor vs. Grover exposure across Ed25519, secp256k1, BIP-340, PTLC [k]G locks, P2P, and 152-bit address hashes.',
  },
  {
    relPath: 'landscape/bitcoin-and-solana.md',
    slug: 'docs/landscape/bitcoin-and-solana',
    title: 'Industry Survey: Bitcoin, Solana & Peer L1s',
    summary:
      'Analysis of Bitcoin BIP-360 (P2MR) & BIP-361, the Solana Falcon roadmap & Quantumglow proposal, EdDSA seed-knowledge proofs (Ed25519-PoKoS), plus Algorand, Sui, Aptos, and Ethereum.',
  },
  {
    relPath: 'landscape/signature-schemes.md',
    slug: 'docs/landscape/signature-schemes',
    title: 'Post-Quantum Signature Evaluation',
    summary:
      'Byte-exact benchmark comparison of ML-DSA-44/65 (FIPS 204), FN-DSA-512/1024 (FIPS 206 draft), SLH-DSA-SHAKE-128s (FIPS 205), and stateful XMSS/Winternitz against Zenon 10s Momentum limits.',
  },
  {
    relPath: 'specification/addresses-and-key-derivation.md',
    slug: 'docs/specification/addresses-and-key-derivation',
    title: '0x02 Addresses, AuthRegistry & Wallet KDF',
    summary:
      '20-byte types.Address ABI preservation, class byte 0x02 PQ addresses, AuthRegistry in-place key rotation for locked Stake/Pillar/Sentinel accounts, and deterministic BIP-39 KDF.',
  },
  {
    relPath: 'specification/account-blocks-and-pk-caching.md',
    slug: 'docs/specification/account-blocks-and-pk-caching',
    title: 'AccountBlock v2, Witness Envelope & PK Caching',
    summary:
      'Canonical algID wire envelope, SegWit-style 306B hash preimage preservation, sequential AccountStore public-key caching (35%-57% savings), and Stage-2 parallel pre-verifier rules.',
  },
  {
    relPath: 'specification/dynamic-plasma-and-dos.md',
    slug: 'docs/specification/dynamic-plasma-and-dos',
    title: 'Dynamic Plasma Witness Pricing & DoS Hardening',
    summary:
      'Closing the unpriced PublicKey/Signature DoS vector in GetBasePlasmaForAccountBlock with exact witness byte surcharges and verification compute weights.',
  },
  {
    relPath: 'specification/consensus-bridge-ptlc-p2p.md',
    slug: 'docs/specification/consensus-bridge-ptlc-p2p',
    title: 'Consensus, Embedded Contracts (Bridge, PTLC, Swap) & P2P',
    summary:
      'Pillar producer rotation, 21-of-30 Narwhal & Tusk BFT certificate sizing without BLS, t-of-n ML-DSA Bridge Guardians, PTLC/HTLC rules, and libp2p X25519MLKEM768.',
  },
  {
    relPath: 'specification/design-gap-resolutions.md',
    slug: 'docs/specification/design-gap-resolutions',
    title: 'Proposed Resolutions for Open Design Gaps',
    summary:
      'Review proposal (not adopted): PoKoS proof transport and pricing, AuthRegistry takeover race and PoKoS precedence, revokeLegacy semantics, MomentumAcknowledged-anchored AuthIndex snapshot rule, cross-client test vectors, user fee impact, and remaining scope gaps.',
  },
  {
    relPath: 'migration/spork-roadmap-and-pokos.md',
    slug: 'docs/migration/spork-roadmap-and-pokos',
    title: '3-Phase Spork Rollout & Ed25519-PoKoS Seed Rescue',
    summary:
      'Phased Spork activation schedule and STARK-based Zero-Knowledge Proof of Knowledge of Seed (Ed25519-PoKoS) rescue specification for dormant BIP-39 accounts.',
  },
  {
    relPath: 'migration/go-zenon-v1-blueprint.md',
    slug: 'docs/migration/go-zenon-v1-blueprint',
    title: 'go-zenon-v1 LLM Implementation Blueprint (Go 1.27)',
    summary:
      '8-stage, file-by-file AI coding agent refactoring blueprint mapped to go-zenon-v1 L0-L9 packages, zenon-rs crates, and syrius Dart wallet with Go 1.27 crypto/mldsa & crypto/mlkem code and Bend laws.',
  },
];

function stripFrontmatter(md) {
  return md.replace(/^---\n[\s\S]*?\n---\n+/, '');
}

fs.mkdirSync(rawDocsOutDir, {recursive: true});

const llmsLines = [
  '# zenon-post-quantum',
  '',
  '> Post-Quantum Cryptography Architecture, Cross-Chain Research Survey (Bitcoin BIP-360/361, Solana Falcon / Quantumglow, Ed25519-PoKoS, Algorand, Sui/Aptos), Formal Wire & State Specification, and File-by-File Go 1.27 (`go-zenon-v1`), Rust (`zenon-rs`), and Wallet (`syrius`) Implementation Blueprint for the Zenon Network of Momentum.',
  '',
  '## Single-File Complete Corpus (Recommended for LLMs & Coding Agents)',
  '',
  `- [Complete Specification & Blueprint (llms-full.txt)](${FULL_BASE}llms-full.txt): Single concatenated Markdown corpus containing every threat audit, byte-level wire layout, Dynamic Plasma formula, Spork transition rule, and Go 1.27 code blueprint.`,
  '',
  '## Documentation & Specifications',
  '',
];

const fullSections = [
  '# zenon-post-quantum — Complete LLM Specification & Implementation Corpus',
  '',
  '> Single-file post-quantum cryptography specification and AI coding agent implementation blueprint for the Zenon Network of Momentum (`go-zenon-v1`, `zenon-rs`, `syrius`).',
  '',
];

for (const doc of ORDERED_DOCS) {
  const srcPath = path.join(docsDir, doc.relPath);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Missing expected doc file for llms.txt generation: ${srcPath}`);
  }
  const rawMd = fs.readFileSync(srcPath, 'utf8');
  const cleanMd = stripFrontmatter(rawMd).trim();

  const rawDest = path.join(rawDocsOutDir, doc.relPath);
  fs.mkdirSync(path.dirname(rawDest), {recursive: true});
  fs.writeFileSync(rawDest, rawMd, 'utf8');

  llmsLines.push(
    `- [${doc.title}](${FULL_BASE}raw/${doc.relPath}): ${doc.summary} (HTML: ${FULL_BASE}${doc.slug})`,
  );

  fullSections.push(
    '================================================================================',
    `FILE: docs/${doc.relPath} | URL: ${FULL_BASE}${doc.slug}`,
    '================================================================================',
    '',
    cleanMd,
    '',
  );
}

llmsLines.push(
  '',
  '## Target Codebases Referenced',
  '',
  '- [0x3639/go-zenon-v1](https://github.com/0x3639/go-zenon-v1): Clean-room Go 1.26 full node & Pillar validator (`pebble/v2`, 4-stage sync pipeline, Bend 2.0.40 + Lean 4.34.0 proofs).',
  '- [0x3639/zenon-rs](https://github.com/0x3639/zenon-rs): Rust Network of Momentum node implementation.',
  '- [zenon-network/go-zenon](https://github.com/zenon-network/go-zenon): Legacy Alphanet Go reference node.',
  '',
);

fs.writeFileSync(path.join(staticDir, 'llms.txt'), llmsLines.join('\n'), 'utf8');
fs.writeFileSync(path.join(staticDir, 'llms-full.txt'), fullSections.join('\n'), 'utf8');
console.log(`Generated static/llms.txt, static/llms-full.txt, and ${ORDERED_DOCS.length} raw Markdown files.`);
