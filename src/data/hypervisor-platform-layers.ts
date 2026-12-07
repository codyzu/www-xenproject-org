import type {PlatformLayersDiagramData} from '../components/diagrams/platform-layers';

export const hypervisorPlatformLayersDiagram: PlatformLayersDiagramData = {
  title: 'A Xen system',
  metaLabel: 'Type-1 hypervisor',
  variant: 'hero',
  summary:
    'Xen runs directly on the hardware. Above it, service domains run management and device drivers, and guest domains run operating systems such as Linux, Windows, BSD, real-time operating systems, and unikernels.',
  layers: [
    {
      title: 'Guest domains',
      eyebrow: 'Workloads',
      tone: 'applications',
      description: 'Each operating system runs in its own domain with its own memory and virtual CPUs.',
      items: [
        {label: 'Linux', icon: 'i-carbon-linux'},
        {label: 'Windows', icon: 'i-carbon-window-base'},
        {label: 'RTOS', icon: 'i-carbon-time'},
        {label: 'Unikernels', icon: 'i-carbon-application'},
      ],
    },
    {
      title: 'Service domains',
      eyebrow: 'Management and devices',
      tone: 'guests',
      description:
        'Dom0, driver domains, and stub domains run the toolstack, device drivers, and device emulation outside the hypervisor.',
      items: [
        {label: 'Dom0', icon: 'i-carbon-dashboard'},
        {label: 'Drivers', icon: 'i-carbon-connect'},
        {label: 'Device models', icon: 'i-carbon-container-services'},
      ],
    },
    {
      title: 'Xen hypervisor',
      eyebrow: 'Most privileged layer',
      tone: 'xen',
      emphasis: 'primary',
      description: 'A small core that schedules CPUs, manages memory, and handles interrupts for every domain.',
    },
    {
      title: 'Hardware',
      eyebrow: 'x86 and Arm',
      tone: 'hardware',
      description: 'Servers, desktops, and embedded systems-on-chip. RISC-V and PowerPC ports are in development.',
    },
  ],
};
