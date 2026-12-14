// Projects, products and organizations that use Xen, grouped by use case.
// Rendered on /resources/use-cases/ and, for featured entries, on the
// homepage.
//
// Every `usage` sentence must be supported by its `sources`: link a public
// page that states the claim itself, not one that only mentions the name.
// Get maintainer or Advisory Board sign-off before adding an organization
// whose use of Xen is not already public.

export type AdopterCategoryId =
  | 'security-isolation'
  | 'server-virtualization'
  | 'cloud'
  | 'embedded-automotive'
  | 'safety'
  | 'unikernels';

export type AdopterLink = {
  label: string;
  href: string;
};

export type Adopter = {
  id: string;
  name: string;
  category: AdopterCategoryId;
  /** One or two plain sentences on what it uses Xen for. */
  usage: string;
  /** Public sources for `usage`. At least one is required. */
  sources: [AdopterLink, ...AdopterLink[]];
  /** Shown in the homepage adopters section. */
  featured?: boolean;
  /** Past use, described with dates. */
  historical?: boolean;
};

export type AdopterCategory = {
  id: AdopterCategoryId;
  title: string;
  summary: string;
  links: AdopterLink[];
};

export const adopterCategories: AdopterCategory[] = [
  {
    id: 'security-isolation',
    title: 'Security isolation',
    summary:
      'Xen keeps applications, device drivers and I/O emulation in separate domains, so a compromised component can reach less of the system.',
    links: [{label: 'Explore isolation and security', href: '/technology/isolation-and-security/'}],
  },
  {
    id: 'server-virtualization',
    title: 'Server virtualization and VMware alternatives',
    summary:
      'Complete virtualization platforms package the Xen hypervisor with the XAPI toolstack and management tools for running pools of servers.',
    links: [
      {label: 'Explore XCP-ng', href: '/projects/xcp-ng/'},
      {label: 'Explore XAPI', href: '/projects/xapi/'},
    ],
  },
  {
    id: 'cloud',
    title: 'Cloud and hosting',
    summary:
      'Xen ran the early generations of Amazon EC2. The Cloud & Infrastructure section below covers what Xen offers cloud, hosting and infrastructure platforms today.',
    links: [{label: 'Go to Cloud & Infrastructure', href: '#cloud-and-infrastructure'}],
  },
  {
    id: 'embedded-automotive',
    title: 'Embedded and automotive',
    summary:
      'On Arm systems-on-chip, Xen runs Linux, Android and real-time operating systems side by side, each in its own domain.',
    links: [{label: 'Explore embedded and automotive', href: '/projects/embedded-and-automotive/'}],
  },
  {
    id: 'safety',
    title: 'Safety-critical systems',
    summary:
      'The Xen Safety Committee coordinates certification-oriented engineering, such as shared requirements, tests, tooling and evidence, that integrators can use when they build a safety case for a complete system.',
    links: [{label: 'Explore safety engineering', href: '/technology/safety/'}],
  },
  {
    id: 'unikernels',
    title: 'Unikernels',
    summary:
      'Unikernel projects compile an application together with only the operating system code it needs into a small virtual machine that runs on Xen.',
    links: [
      {label: 'Explore MirageOS', href: '/projects/mirage-os/'},
      {label: 'Explore Unikraft', href: '/projects/unikraft/'},
    ],
  },
];

export const adopters: Adopter[] = [
  {
    id: 'qubes-os',
    name: 'Qubes OS',
    category: 'security-isolation',
    usage:
      'Qubes OS is a security-focused desktop operating system that compartmentalizes user and system activities into separate Xen domains, and moves network and USB drivers into driver domains of their own.',
    sources: [
      {label: 'Qubes OS & Xen Project case study (PDF)', href: '/pdf/Qubes-OS-and-Xen-Project.pdf'},
      {label: 'Qubes OS introduction', href: 'https://www.qubes-os.org/intro/'},
    ],
    featured: true,
  },
  {
    id: 'xenserver',
    name: 'XenServer',
    category: 'server-virtualization',
    usage:
      'XenServer, formerly Citrix Hypervisor, is a commercial server virtualization platform based on the Xen Project hypervisor, with the XAPI toolstack running in its control domain.',
    sources: [
      {
        label: 'XenServer technical overview',
        href: 'https://docs.xenserver.com/us/en/xenserver/8/technical-overview.html',
      },
      {label: 'About XenServer 8.4', href: 'https://docs.xenserver.com/us/en/xenserver/8/overview.html'},
    ],
    featured: true,
  },
  {
    id: 'xcp-ng',
    name: 'XCP-ng',
    category: 'server-virtualization',
    usage:
      'XCP-ng is an open source virtualization platform built around the Xen hypervisor and managed with Xen Orchestra. It started as a friendly fork of XenServer.',
    sources: [
      {label: 'XCP-ng documentation', href: 'https://docs.xcp-ng.org/'},
      {label: 'About XCP-ng', href: 'https://docs.xcp-ng.org/project/about/'},
    ],
  },
  {
    id: 'aws-ec2',
    name: 'Amazon EC2',
    category: 'cloud',
    usage:
      'Amazon EC2 launched in beta in 2006, and its early instance generations ran on Xen with a Linux control domain. Starting with the C5 instance type in 2017, new instance types moved to the AWS Nitro System, and the EC2 documentation still lists older families such as M4, C4 and R4 as Xen-based.',
    sources: [
      {
        label: 'The Security Design of the AWS Nitro System (PDF)',
        href: 'https://docs.aws.amazon.com/pdfs/whitepapers/latest/security-design-of-aws-nitro-system/security-design-of-aws-nitro-system.pdf',
      },
      {
        label: 'Amazon EC2 instance types: hypervisor type',
        href: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-types.html',
      },
    ],
    historical: true,
  },
  {
    id: 'agl-sodev',
    name: 'Automotive Grade Linux',
    category: 'embedded-automotive',
    usage:
      'The AGL SoDeV reference platform for software-defined vehicles, announced in December 2025, integrates the Xen hypervisor with the AGL Unified Code Base, Zephyr, VirtIO and Linux containers.',
    sources: [{label: 'AGL SoDeV announcement', href: 'https://www.automotivelinux.org/announcements/sodev/'}],
  },
  {
    id: 'honda',
    name: 'Honda',
    category: 'embedded-automotive',
    usage:
      'In May 2026, Honda demonstrated its Android Automotive infotainment system, AGL instrument cluster software and a Zephyr ASIL domain running side by side under Xen on one Renesas R-Car V4H, then ran the same infotainment code unmodified on the R-Car X5H.',
    sources: [
      {
        label: 'AGL: Honda’s chief architect on SDV',
        href: 'https://www.automotivelinux.org/blog/hondas-chief-architect-on-sdv-it-is-impossible-to-achieve-it-alone/',
      },
    ],
  },
  {
    id: 'mirageos',
    name: 'MirageOS',
    category: 'unikernels',
    usage:
      'MirageOS compiles OCaml applications into specialized unikernels that run directly on Xen hypervisor interfaces.',
    sources: [{label: 'Overview of MirageOS', href: 'https://mirage.io/docs/overview-of-mirage'}],
  },
  {
    id: 'unikraft',
    name: 'Unikraft',
    category: 'unikernels',
    usage: 'Unikraft builds unikernels that run as virtual machines on Xen or on KVM.',
    sources: [{label: 'Unikraft: supported platforms', href: 'https://unikraft.org/docs/concepts/virtualization'}],
  },
];

export const adoptersByCategory = adopterCategories.map((category) => ({
  ...category,
  adopters: adopters.filter((adopter) => adopter.category === category.id),
}));

export const featuredAdopters = adopters.filter((adopter) => adopter.featured);
