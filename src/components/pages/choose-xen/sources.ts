export const sources = {
  xenSupport: {
    label: 'Xen support statement (SUPPORT.md)',
    href: 'https://xenbits.xenproject.org/docs/unstable/SUPPORT.html',
  },
  dom0less: {
    label: 'Xen documentation: dom0less',
    href: 'https://xenbits.xenproject.org/docs/unstable/features/dom0less.html',
  },
  driverDomains: {
    label: 'xl.cfg: driver domains',
    href: 'https://xenbits.xenproject.org/docs/unstable/man/xl.cfg.5.html#driver_domain-BOOLEAN',
  },
  stubdom: {
    label: 'Xen documentation: stub domains',
    href: 'https://xenbits.xenproject.org/docs/unstable/misc/stubdom.txt',
  },
  qubes: {label: 'Qubes OS introduction', href: 'https://doc.qubes-os.org/en/latest/introduction/intro.html'},
  qubesCaseStudy: {label: 'Qubes OS & Xen Project case study (PDF)', href: '/pdf/Qubes-OS-and-Xen-Project.pdf'},
  xcpng: {label: 'XCP-ng architecture', href: 'https://docs.xcp-ng.org/project/architecture/'},
  xenserver: {
    label: 'XenServer technical overview',
    href: 'https://docs.xenserver.com/us/en/xenserver/8/technical-overview.html',
  },
  kvm: {label: 'Linux kernel documentation: KVM', href: 'https://docs.kernel.org/virt/kvm/api.html'},
  proxmoxSupport: {
    label: 'Proxmox VE overview and enterprise support',
    href: 'https://www.proxmox.com/en/products/proxmox-virtual-environment/overview',
  },
  nova: {
    label: 'OpenStack Compute: hypervisors',
    href: 'https://docs.openstack.org/nova/latest/admin/configuration/hypervisors.html',
  },
  pkvm: {
    label: 'Android Virtualization Framework architecture',
    href: 'https://source.android.com/docs/core/virtualization/architecture',
  },
  acrn: {label: 'ACRN introduction', href: 'https://projectacrn.github.io/latest/introduction/index.html'},
  jailhouse: {label: 'Jailhouse README', href: 'https://github.com/siemens/jailhouse'},
  bao: {label: 'Bao hypervisor README', href: 'https://github.com/bao-project/bao-hypervisor'},
  sel4: {label: 'About seL4', href: 'https://sel4.systems/About/'},
  mirage: {label: 'Overview of MirageOS', href: 'https://mirage.io/docs/overview-of-mirage'},
  unikraft: {label: 'Unikraft: virtualization', href: 'https://unikraft.org/docs/concepts/virtualization'},
  agl: {label: 'AGL SoDeV announcement', href: 'https://www.automotivelinux.org/announcements/sodev/'},
  qemu: {label: 'QEMU system emulation', href: 'https://www.qemu.org/docs/master/system/introduction.html'},
  architecture: {label: 'Xen architecture', href: '/technology/architecture/'},
  safety: {label: 'Xen safety engineering and MISRA C', href: '/technology/safety/'},
  xcpngProject: {label: 'XCP-ng and Xen Orchestra', href: '/projects/xcp-ng/'},
  pools: {
    label: 'XCP-ng pools and live migration',
    href: 'https://docs.xcp-ng.org/appendix/cli_reference/#pool-commands',
  },
  selfService: {
    label: 'Xen Orchestra self-service and quotas',
    href: 'https://docs.xen-orchestra.com/users-and-access/users/#self-service-portal',
  },
  vates: {label: 'Vates support for XCP-ng and Xen Orchestra', href: 'https://vates.tech/en/pricing-and-support/'},
  xenserverOverview: {
    label: 'XenServer overview and use cases',
    href: 'https://docs.xenserver.com/us/en/xenserver/8/overview.html',
  },
  xenserverSupport: {label: 'XenServer technical support', href: 'https://www.xenserver.com/support'},
  proxmoxPlans: {
    label: 'Proxmox VE subscriptions',
    href: 'https://www.proxmox.com/en/proxmox-virtual-environment/pricing',
  },
};

export type Source = keyof typeof sources;
export const sourceKeys = Object.keys(sources) as Source[];
