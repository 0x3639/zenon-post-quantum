import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const siteUrl = process.env.DOCUSAURUS_URL ?? 'https://0x3639.com';
const baseUrl = process.env.DOCUSAURUS_BASE_URL ?? '/zenon-post-quantum/';

const config: Config = {
  title: 'zenon-post-quantum',
  tagline:
    'Post-Quantum Cryptography Architecture, NIST Signature Evaluation & Migration Specification for the Zenon Network of Momentum.',
  favicon: 'img/favicon.svg',

  url: siteUrl,
  baseUrl,

  organizationName: '0x3639',
  projectName: 'zenon-post-quantum',

  onBrokenLinks: 'throw',
  onBrokenAnchors: 'warn',

  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: 'throw',
    },
  },

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  stylesheets: [
    {
      href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap',
      type: 'text/css',
    },
  ],

  themes: ['@docusaurus/theme-mermaid'],

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/0x3639/zenon-post-quantum/tree/main/',
          showLastUpdateAuthor: false,
          showLastUpdateTime: false,
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: {
      defaultMode: 'dark',
      disableSwitch: false,
      respectPrefersColorScheme: true,
    },
    announcementBar: {
      id: 'zenon_phase_2_unified',
      content:
        '⚡ <strong>Unified into Zenon Phase 2:</strong> This Post-Quantum specification (with all 10 PQ-01..10 consensus &amp; pure-hash STARK fixes) is now unified at <a target="_blank" rel="noopener noreferrer" href="https://0x3639.com/zenon-phase-2/"><strong>0x3639.com/zenon-phase-2</strong></a> →',
      backgroundColor: '#101b17',
      textColor: '#d9fbee',
      isCloseable: false,
    },
    navbar: {
      title: 'zenon-post-quantum',
      logo: {
        alt: 'zenon-post-quantum mark',
        src: 'img/logo.svg',
        width: 28,
        height: 28,
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'docsSidebar',
          position: 'left',
          label: 'Overview',
        },
        {
          to: '/docs/landscape/bitcoin-and-solana',
          label: 'Bitcoin & Solana Survey',
          position: 'left',
        },
        {
          to: '/docs/specification/account-blocks-and-pk-caching',
          label: 'Protocol Spec',
          position: 'left',
        },
        {
          to: '/docs/migration/spork-roadmap-and-pokos',
          label: 'Migration & PoKoS',
          position: 'left',
        },
        {
          to: '/docs/migration/go-zenon-v1-blueprint',
          label: 'Go 1.26 Blueprint',
          position: 'left',
        },
        {
          href: 'pathname:///llms-full.txt',
          label: 'llms-full.txt',
          position: 'right',
        },
        {
          href: 'https://github.com/0x3639/zenon-post-quantum',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Threat & Landscape',
          items: [
            {label: 'Executive Overview', to: '/docs/intro'},
            {label: 'NoM Quantum Threat Model', to: '/docs/landscape/quantum-threat-model'},
            {label: 'Bitcoin, Solana & Peer L1s', to: '/docs/landscape/bitcoin-and-solana'},
            {label: 'NIST Signature Evaluation', to: '/docs/landscape/signature-schemes'},
          ],
        },
        {
          title: 'Protocol Specification',
          items: [
            {label: '0x02 Addresses & AuthRegistry', to: '/docs/specification/addresses-and-key-derivation'},
            {label: 'AccountBlock v2 & PK Caching', to: '/docs/specification/account-blocks-and-pk-caching'},
            {label: 'Dynamic Plasma Witness Pricing', to: '/docs/specification/dynamic-plasma-and-dos'},
            {label: 'Consensus, Bridge, PTLC & P2P', to: '/docs/specification/consensus-bridge-ptlc-p2p'},
          ],
        },
        {
          title: 'Migration & LLM Corpus',
          items: [
            {label: '3-Phase Spork & Ed25519-PoKoS', to: '/docs/migration/spork-roadmap-and-pokos'},
            {label: 'go-zenon-v1 Go 1.26 Blueprint', to: '/docs/migration/go-zenon-v1-blueprint'},
            {label: 'llms.txt (Agent Index)', href: 'pathname:///llms.txt'},
            {label: 'llms-full.txt (Full Spec)', href: 'pathname:///llms-full.txt'},
            {label: '0x3639/zenon-post-quantum', href: 'https://github.com/0x3639/zenon-post-quantum'},
          ],
        },
      ],
      copyright:
        'zenon-post-quantum · Post-Quantum Cryptography Architecture for the Zenon Network of Momentum',
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.vsDark,
      additionalLanguages: ['go', 'bash', 'json', 'yaml', 'protobuf'],
    },
    mermaid: {
      theme: {light: 'neutral', dark: 'dark'},
    },
    tableOfContents: {
      minHeadingLevel: 2,
      maxHeadingLevel: 4,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
