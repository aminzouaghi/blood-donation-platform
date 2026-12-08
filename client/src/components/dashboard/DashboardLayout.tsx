import type { ReactNode } from 'react';
import { Lock, type LucideIcon } from 'lucide-react';

export interface SidebarNavItem<T extends string = string> {
  id: T;
  label: string;
  icon: LucideIcon;
  locked?: boolean;
  badgeCount?: number;
}

interface DashboardLayoutProps<T extends string> {
  sectionTitle?: string;
  items: SidebarNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  children: ReactNode;
}

export function DashboardLayout<T extends string>({
  sectionTitle = 'مساحة العمل',
  items,
  activeId,
  onSelect,
  children,
}: DashboardLayoutProps<T>) {
  return (
    <div className="w-full min-h-[calc(100vh-4.5rem)] -mb-12 flex flex-col lg:flex-row">
      {/* Desktop Right-Hand Sidebar (RTL: first flex item sits on the right) */}
      <aside
        aria-label={sectionTitle}
        className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 bg-surface border-e border-border-subtle lg:sticky lg:top-[73px] lg:h-[calc(100vh-73px)] lg:overflow-y-auto p-5"
      >
        <p className="text-xs font-medium text-ink-helper px-3 mb-3 select-none">
          {sectionTitle}
        </p>

        <nav aria-label="التنقل داخل لوحة التحكم" className="space-y-1.5">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors duration-150 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 ${
                  isActive
                    ? 'bg-primary-50 text-primary-700 font-bold'
                    : 'text-ink-muted font-medium hover:bg-app hover:text-ink'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    isActive ? 'text-primary-600' : 'text-ink-muted'
                  }`}
                />
                <span className="truncate flex-1">{item.label}</span>

                {item.locked && (
                  <Lock className="w-3.5 h-3.5 text-ink-helper shrink-0" aria-hidden="true" />
                )}

                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-primary-100 text-primary-700'
                        : 'bg-surface-muted text-ink-muted'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile / Tablet Top Horizontal Navigation Bar */}
      <div className="lg:hidden bg-surface border-b border-border-subtle px-3 sm:px-6 py-2.5">
        <nav
          aria-label="التنقل داخل لوحة التحكم"
          className="flex items-center gap-2 overflow-x-auto"
        >
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 ${
                  isActive
                    ? 'bg-primary-50 text-primary-700 font-bold border border-primary-100'
                    : 'bg-app text-ink-muted font-medium hover:text-ink border border-border-subtle'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-primary-600' : 'text-ink-muted'
                  }`}
                />
                <span>{item.label}</span>
                {item.locked && (
                  <Lock className="w-3 h-3 text-ink-helper shrink-0" aria-hidden="true" />
                )}
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span
                    className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                      isActive
                        ? 'bg-primary-100 text-primary-700'
                        : 'bg-surface-muted text-ink-muted'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0">
        <div className="max-w-5xl mx-auto py-6 sm:py-8 pb-12 px-4 sm:px-6 lg:px-8 space-y-6">
          {children}
        </div>
      </div>
    </div>
  );
}
