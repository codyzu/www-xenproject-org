// Technical references live with the explanations; geometry stays in Scene.astro.
const introduction = 'https://xenbits.xenproject.org/docs/latest/admin-guide/introduction.html';

export const architectureComponents = [
  {
    id: 'dom0',
    title: 'Dom0 · control domain',
    label: 'Management is a domain, too.',
    description:
      'In a conventional deployment, Dom0 is a privileged VM. Its toolstack creates and manages guests; its operating system usually also hosts device drivers and I/O backends. These responsibilities sit outside the hypervisor. Dom0 is trusted with broad access by default, so its boundary is not the same as an unprivileged guest’s.',
    href: introduction,
    link: 'Read about control and hardware domains',
  },
  {
    id: 'guest',
    title: 'DomU · guest domains',
    label: 'Separate operating systems. Shared hardware.',
    description:
      'Each guest has its own virtual CPUs and assigned memory, and runs its own operating system and workloads. Xen mediates access to platform resources. Guests can use virtual I/O frontends, emulated devices, or assigned hardware, depending on the platform and configuration.',
    href: 'https://handbook.xenproject.org/users/introduction.html',
    link: 'Explore guest types and I/O',
  },
  {
    id: 'io',
    title: 'I/O path · split drivers',
    label: 'Guests reach devices through a backend, or directly.',
    description:
      'With paravirtualized I/O, a guest’s frontend driver shares memory with a backend through grant tables and signals it through event channels. The backend, in Dom0 or a driver domain, hands requests to the real device driver. A guest can instead be assigned a device directly, as in the dom0less view; safe DMA isolation then depends on an IOMMU. Xen provides these mechanisms but does not run network or storage drivers itself.',
    href: introduction,
    link: 'Read about event channels and grant tables',
  },
  {
    id: 'driver',
    title: 'Driver domain · optional',
    label: 'Move device services behind another boundary.',
    description:
      'A separate domain can host a physical device driver and an I/O backend for guests. The example moves a network backend out of Dom0; other services may remain there. Driver domains need explicit device access and configuration. Separation can reduce what must run in Dom0, but does not eliminate trust in the backend or guarantee fault containment.',
    href: 'https://xenbits.xenproject.org/docs/unstable/man/xl-network-configuration.5.html',
    link: 'Read about network backend domains',
  },
  {
    id: 'boot',
    title: 'Boot-time domains · dom0less',
    label: 'Domains start with Xen, not after Dom0.',
    description:
      'Xen can create a fixed set of domains at boot from its configuration, such as a device tree on Arm. Each domain can be assigned the devices it needs, so a Linux domain and a real-time domain can share one processor without a control domain brokering their I/O. A Dom0 can still be added for management, or left out. Availability varies by architecture and release.',
    href: 'https://xenbits.xenproject.org/docs/unstable/features/dom0less.html',
    link: 'Read the dom0less feature documentation',
  },
  {
    id: 'xen',
    title: 'Xen · hypervisor',
    label: 'The virtualization boundary, directly on hardware.',
    description:
      'Xen schedules virtual CPUs, manages memory, handles interrupts, and enforces domain isolation. Hypercalls, event channels, and grant tables provide mechanisms for domain services and controlled communication. General-purpose network and storage drivers run in domains rather than in Xen.',
    href: introduction,
    link: 'Read the Xen architecture introduction',
  },
  {
    id: 'hardware',
    title: 'Physical hardware',
    label: 'One machine, explicitly managed resources.',
    description:
      'Processors, memory, interrupt controllers, and devices underpin the deployment. Device passthrough can give a domain direct access to assigned hardware; safe DMA isolation depends on suitable hardware support, such as an IOMMU, and correct configuration. The diagram shows layers and responsibilities, not every I/O path.',
    href: 'https://xenbits.xenproject.org/docs/unstable/man/xl.cfg.5.html#pci-PCI_SPEC_STRING-PCI_SPEC_STRING',
    link: 'Read the PCI passthrough options',
  },
] as const;

// Building blocks beyond the two diagrammed configurations. Availability varies by
// architecture, release, and configuration, so the page points to the support matrix.
export const deploymentModels = [
  {
    title: 'Driver domains',
    description:
      'A physical device driver and its I/O backend run in a separate, unprivileged domain instead of Dom0. Less device code runs with Dom0’s privileges, and a failed driver domain can be restarted without restarting the host.',
    href: 'https://xenbits.xenproject.org/docs/unstable/man/xl.cfg.5.html#driver_domain-BOOLEAN',
    link: 'The driver_domain option in xl.cfg',
  },
  {
    title: 'Stub domains',
    description:
      'The device model that emulates hardware for a guest can run in its own small domain rather than in Dom0. A flaw in emulation then reaches that stub domain first, not the control domain.',
    href: 'https://xenbits.xenproject.org/docs/unstable/misc/stubdom.txt',
    link: 'Stub domain documentation',
  },
  {
    title: 'Dom0less',
    description:
      'Xen creates a fixed set of domains at boot, without waiting for Dom0 to start them. Dom0 can then be kept minimal or left out entirely, which suits static partitioning in embedded and safety-conscious systems.',
    href: 'https://xenbits.xenproject.org/docs/unstable/features/dom0less.html',
    link: 'Dom0less feature documentation',
  },
  {
    title: 'XSM and FLASK',
    description:
      'Xen Security Modules with the FLASK policy restrict which hypercalls and resources each domain may use, including Dom0. Management privileges can then be divided between domains instead of granted all at once.',
    href: 'https://xenbits.xenproject.org/docs/unstable/misc/xsm-flask.txt',
    link: 'XSM/FLASK documentation',
  },
] as const;

export const architectureViews = [
  {
    id: 'conventional',
    title: 'Conventional',
    heading: 'Conventional deployment',
    summary: 'Dom0 combines management with device services. Guest I/O passes through a backend in Dom0.',
    steps: [
      'The guest’s network frontend places a request in memory it shares with the backend through a grant table, and signals the backend over an event channel.',
      'The network backend in Dom0 picks up the request and passes it to Dom0’s network device driver.',
      'The driver in Dom0 sends the request to the physical network device.',
    ],
    components: ['dom0', 'guest', 'io', 'xen', 'hardware'],
  },
  {
    id: 'disaggregated',
    title: 'Driver domains',
    heading: 'Deployment with a driver domain',
    summary: 'Management stays in Dom0. A separate driver domain serves the guest’s network I/O.',
    steps: [
      'The guest’s network frontend places a request in memory it shares with the backend through a grant table, and signals the backend over an event channel.',
      'The network backend in the driver domain picks up the request and passes it to that domain’s network device driver.',
      'The driver in the driver domain sends the request to the physical network device, which is assigned to the driver domain. Dom0 is not on this path.',
    ],
    components: ['dom0', 'guest', 'io', 'driver', 'xen', 'hardware'],
  },
  {
    id: 'dom0less',
    title: 'Dom0less',
    heading: 'Dom0less deployment',
    summary: 'Xen starts each domain at boot and assigns devices directly. A control domain is optional.',
    steps: [
      'Xen creates the Linux domain and the real-time domain at boot from its boot configuration, without waiting for Dom0.',
      'Each domain is assigned the device it needs: the network device to the Linux domain, another device to the real-time domain.',
      'Each domain’s own driver accesses its assigned device directly. No backend in another domain is involved.',
    ],
    components: ['boot', 'io', 'dom0', 'xen', 'hardware'],
  },
] as const;

export type ArchitectureViewId = (typeof architectureViews)[number]['id'];
