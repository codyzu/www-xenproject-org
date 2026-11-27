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
    id: 'driver',
    title: 'Driver domain · optional',
    label: 'Move device services behind another boundary.',
    description:
      'A separate domain can host a physical device driver and an I/O backend for guests. The example moves a network backend out of Dom0; other services may remain there. Driver domains need explicit device access and configuration. Separation can reduce what must run in Dom0, but does not eliminate trust in the backend or guarantee fault containment.',
    href: 'https://xenbits.xenproject.org/docs/unstable/man/xl-network-configuration.5.html',
    link: 'Read about network backend domains',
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
    href: 'https://wiki.xenproject.org/wiki/Xen_PCI_Passthrough',
    link: 'Explore device passthrough',
  },
] as const;

export const architectureViews = [
  {
    id: 'conventional',
    title: 'Conventional',
    summary: 'Dom0 combines management with device services. Guest VMs run beside it, above Xen.',
  },
  {
    id: 'disaggregated',
    title: 'Driver domains',
    summary: 'Management stays in Dom0. A separate driver domain provides an example network service to a guest.',
  },
] as const;
