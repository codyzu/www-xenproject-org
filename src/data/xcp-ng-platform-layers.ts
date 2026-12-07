import type {PlatformLayersDiagramData} from '../components/diagrams/platform-layers';

export const xcpNgPlatformLayersDiagram: PlatformLayersDiagramData = {
  title: 'An XCP-ng pool',
  metaLabel: 'Turnkey platform',
  variant: 'hero',
  summary:
    'Xen Orchestra manages pools of XCP-ng hosts through the XAPI toolstack, which runs in the control domain above the Xen hypervisor on x86 servers. Virtual machines run as separate guest domains.',
  layers: [
    {
      title: 'Xen Orchestra',
      eyebrow: 'Management',
      tone: 'applications',
      description: 'A web interface and API for pools, backups, monitoring, and access control across many hosts.',
      items: [
        {label: 'Web UI', icon: 'i-carbon-dashboard'},
        {label: 'Backups', icon: 'i-carbon-data-backup'},
        {label: 'API', icon: 'i-carbon-api'},
      ],
    },
    {
      title: 'Virtual machines and XAPI',
      eyebrow: 'Domains',
      tone: 'guests',
      description:
        'Guests run in their own domains. The XAPI toolstack in the control domain manages pools, storage, networking, and live migration.',
      items: [
        {label: 'Linux VMs', icon: 'i-carbon-linux'},
        {label: 'Windows VMs', icon: 'i-carbon-window-base'},
        {label: 'XAPI', icon: 'i-carbon-container-services'},
      ],
    },
    {
      title: 'Xen hypervisor',
      eyebrow: 'Virtualization boundary',
      tone: 'xen',
      emphasis: 'primary',
      description: 'The same open-source Xen hypervisor, packaged and tested as part of each XCP-ng release.',
    },
    {
      title: 'x86 servers',
      eyebrow: 'Hardware',
      tone: 'hardware',
      description: 'From a single homelab machine to pools of data-center hosts with shared storage.',
    },
  ],
};
