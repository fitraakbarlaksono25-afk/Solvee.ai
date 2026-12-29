export interface SidebarItem {
  /** Identitas unik item, dipakai sebagai key React dan untuk pengujian. */
  id: string;
  /** Label yang ditampilkan di sidebar. */
  label: string;
  /** Path rute tujuan (react-router). */
  path: string;
  /** Nama ikon opsional (mis. key dari library ikon proyek). */
  icon?: string;
  /**
   * Jika true, item tidak akan dirender di sidebar.
   * Rute tetap dapat diakses langsung via URL.
   */
  hidden?: boolean;
}

/**
 * Sumber tunggal (single source of truth) untuk item navigasi sidebar.
 * Untuk menyembunyikan sebuah halaman dari sidebar, cukup set `hidden: true`.
 */
export const sidebarItems: SidebarItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/',
    icon: 'home',
  },
  {
    id: 'chat',
    label: 'Chat',
    path: '/chat',
    icon: 'message-square',
  },
  {
    id: 'history',
    label: 'Riwayat',
    path: '/history',
    icon: 'clock',
  },
  {
    id: 'info',
    label: 'Info',
    path: '/info',
    icon: 'info',
    // Disembunyikan dari sidebar sesuai permintaan.
    hidden: true,
  },
  {
    id: 'settings',
    label: 'Pengaturan',
    path: '/settings',
    icon: 'settings',
  },
];

/**
 * Mengembalikan hanya item sidebar yang boleh ditampilkan.
 */
export const getVisibleSidebarItems = (
  items: SidebarItem[] = sidebarItems,
): SidebarItem[] => items.filter((item) => !item.hidden);
