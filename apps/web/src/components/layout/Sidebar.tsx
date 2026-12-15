import { useState, createContext, useContext, ReactNode } from 'react';
import { cn, formatJournalBrandTitle } from '@/lib/utils';
import {
  CandlestickChart,
  LayoutDashboard,
  Wallet,
  History,
  BarChart3,
  Target,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

interface SidebarContextType {
  isCollapsed: boolean;
  toggleCollapse: () => void;
  isMobileOpen: boolean;
  openMobile: () => void;
  closeMobile: () => void;
}

const SidebarContext = createContext<SidebarContextType | null>(null);

export function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context) throw new Error('useSidebar must be used within SidebarProvider');
  return context;
}

interface SidebarProviderProps {
  children: ReactNode;
  defaultCollapsed?: boolean;
}

export function SidebarProvider({ children, defaultCollapsed = false }: SidebarProviderProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <SidebarContext.Provider
      value={{
        isCollapsed,
        toggleCollapse: () => setIsCollapsed((c) => !c),
        isMobileOpen,
        openMobile: () => setIsMobileOpen(true),
        closeMobile: () => setIsMobileOpen(false),
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Accounts', href: '/accounts', icon: Wallet },
  { label: 'Trade History', href: '/trades', icon: History },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Strategies', href: '/strategies', icon: Target },
  { label: 'Settings', href: '/settings', icon: Settings },
];

interface SidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  userName?: string;
  userEmail?: string;
  isSyncing?: boolean;
}

export function Sidebar({
  currentPath,
  onNavigate,
  userName,
  userEmail,
  isSyncing = false,
}: SidebarProps) {
  const { isCollapsed, toggleCollapse, isMobileOpen, closeMobile } = useSidebar();
  const brandTitle = formatJournalBrandTitle(userName, userEmail);

  const handleNavClick = (href: string) => {
    onNavigate(href);
    closeMobile();
  };

  return (
    <>
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 md:hidden"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed left-0 top-0 z-40 h-screen bg-bg-card border-r border-border-primary transition-all duration-200',
          isCollapsed ? 'md:w-16' : 'md:w-64',
          'w-64',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        )}
        aria-label="Main navigation"
      >
        <div className="flex h-full flex-col justify-between px-3 py-4">
          <div className="flex flex-col gap-6 min-h-0 flex-1">
            {/* Brand Header */}
            <div
              className={cn(
                'flex items-center justify-between px-2 py-1',
                isCollapsed && 'md:justify-center md:px-0'
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-bg-secondary border border-border-secondary flex items-center justify-center shrink-0">
                  <CandlestickChart className="h-4 w-4 text-text-primary" />
                </div>
                {(!isCollapsed || isMobileOpen) && (
                  <div className={cn('flex flex-col min-w-0', isCollapsed && 'md:hidden')}>
                    <span className="text-[15px] font-semibold text-text-primary leading-tight tracking-tight truncate">
                      {brandTitle}
                    </span>
                    <span className="text-[11px] font-medium text-text-secondary">
                      Institutional
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={closeMobile}
                className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-secondary md:hidden"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Navigation Links */}
            <nav
              className="flex-1 flex flex-col gap-1 overflow-y-auto"
              role="navigation"
              aria-label="Main"
            >
              {NAV_ITEMS.map((item) => {
                const isActive =
                  currentPath === item.href ||
                  (item.href !== '/' && currentPath.startsWith(item.href));
                const Icon = item.icon;

                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => handleNavClick(item.href)}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer',
                      'focus-visible:outline-none focus-visible:border-text-primary',
                      isActive
                        ? 'bg-bg-tertiary text-text-primary font-semibold border border-border-secondary'
                        : 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary border border-transparent',
                      isCollapsed && 'md:justify-center md:px-0'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <Icon className="h-[18px] w-[18px] flex-shrink-0" aria-hidden="true" />
                    <span className={cn('truncate', isCollapsed && 'md:hidden')}>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Sync Status + Collapse */}
          <div className="pt-3 border-t border-border-primary space-y-2">
            {!isCollapsed && (
              <div className="hidden md:flex items-center justify-between px-3 py-2 rounded-lg bg-bg-secondary border border-border-primary">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      'w-2 h-2 rounded-full shrink-0',
                      isSyncing ? 'bg-accent-warning animate-pulse' : 'bg-accent-primary'
                    )}
                  />
                  <span className="text-xs font-medium text-text-primary truncate">
                    {isSyncing ? 'Syncing Ledger' : 'MT5 Journal Live'}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-text-secondary">
                  {isSyncing ? '...' : 'Ready'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={toggleCollapse}
              className={cn(
                'hidden md:flex w-full items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-bg-secondary transition-colors duration-150 cursor-pointer',
                isCollapsed && 'justify-center px-0'
              )}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <>
                  <ChevronLeft className="h-4 w-4" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
