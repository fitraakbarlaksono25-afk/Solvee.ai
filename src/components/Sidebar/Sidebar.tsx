import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  getVisibleSidebarItems,
  type SidebarItem,
} from '../../config/sidebarItems';

export interface SidebarProps {
  /** Class tambahan dari parent (opsional). */
  className?: string;
  /** Override daftar item (opsional, berguna untuk testing). */
  items?: SidebarItem[];
}

/**
 * Sidebar navigasi utama.
 * Hanya merender item yang tidak di-flag `hidden` pada konfigurasi.
 */
export const Sidebar: React.FC<SidebarProps> = ({ className, items }) => {
  const visibleItems = getVisibleSidebarItems(items);

  return (
    <aside
      className={className}
      aria-label="Navigasi utama"
      data-testid="app-sidebar"
    >
      <nav>
        <ul className="flex flex-col gap-1">
          {visibleItems.map((item) => (
            <li key={item.id}>
              <NavLink
                to={item.path}
                end={item.path === '/'}
                data-testid={`sidebar-item-${item.id}`}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-2 rounded px-3 py-2 text-sm transition-colors',
                    isActive
                      ? 'bg-slate-200 font-semibold text-slate-900'
                      : 'text-slate-600 hover:bg-slate-100',
                  ].join(' ')
                }
              >
                {item.icon ? (
                  <span
                    aria-hidden="true"
                    data-icon={item.icon}
                    className="inline-block h-4 w-4"
                  />
                ) : null}
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
};

export default Sidebar;
