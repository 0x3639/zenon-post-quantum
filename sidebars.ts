import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  docsSidebar: [
    {
      type: 'doc',
      id: 'intro',
      label: 'Executive Overview',
    },
    {
      type: 'category',
      label: 'Threat & Industry Survey',
      collapsed: false,
      items: [
        'landscape/quantum-threat-model',
        'landscape/bitcoin-and-solana',
        'landscape/signature-schemes',
      ],
    },
    {
      type: 'category',
      label: 'Protocol Specification',
      collapsed: false,
      items: [
        'specification/addresses-and-key-derivation',
        'specification/account-blocks-and-pk-caching',
        'specification/dynamic-plasma-and-dos',
        'specification/consensus-bridge-ptlc-p2p',
        'specification/design-gap-resolutions',
      ],
    },
    {
      type: 'category',
      label: 'Migration & Blueprint',
      collapsed: false,
      items: [
        'migration/spork-roadmap-and-pokos',
        'migration/go-zenon-v1-blueprint',
      ],
    },
  ],
};

export default sidebars;
