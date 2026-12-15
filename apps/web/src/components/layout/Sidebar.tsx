import { useState, createContext, useContext, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Wallet,
  List,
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
  { label: 'Trade History', href: '/trades', icon: List },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Strategies', href: '/strategies', icon: Target },
  { label: 'Settings', href: '/settings', icon: Settings },
];

interface SidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Sidebar({ currentPath, onNavigate }: SidebarProps) {
  const { isCollapsed, toggleCollapse, isMobileOpen, closeMobile } = useSidebar();

  const handleNavClick = (href: string) => {
    onNavigate(href);
    closeMobile();
  };

  return (
    <>
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed left-0 top-0 z-40 h-screen bg-bg-card border-r border-border-primary transition-all duration-300',
          isCollapsed ? 'md:w-16' : 'md:w-64',
          'w-64',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        )}
        aria-label="Main navigation"
      >
        <div className="flex h-full flex-col">
          <div
            className={cn(
              'flex h-16 items-center justify-between px-4 border-b border-border-primary',
              isCollapsed && 'md:justify-center'
            )}
          >
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-primary">
                <LayoutDashboard className="h-5 w-5 text-bg-primary" />
              </div>
              {(!isCollapsed || isMobileOpen) && (
                <span className={cn('font-semibold text-text-primary', isCollapsed && 'md:hidden')}>
                  MT5 Journal
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={closeMobile}
              className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-tertiary md:hidden"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto" role="navigation" aria-label="Main">
            {NAV_ITEMS.map((item) => {
              const isActive =
                currentPath === item.href ||
                (item.href !== '/' && currentPath.startsWith(item.href));
              const Icon = item.icon;

              return (
                <button
                  key={item.href}
                  onClick={() => handleNavClick(item.href)}
                  className={cn(
                    'relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary/50',
                    isActive
                      ? 'bg-accent-primary/10 text-accent-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary',
                    isCollapsed && 'md:justify-center md:px-0'
                  )}
                  aria-current={isActive ? 'page' : undefined}
                  title={isCollapsed ? item.label : undefined}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                  <span className={cn(isCollapsed && 'md:hidden')}>{item.label}</span>
                  {isActive && (
                    <span
                      className={cn(
                        'absolute right-3 h-6 w-px bg-accent-primary',
                        isCollapsed && 'md:hidden'
                      )}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className={cn('hidden md:block p-3 border-t border-border-primary', isCollapsed && 'px-0')}>
            <button
              onClick={toggleCollapse}
              className={cn(
                'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-tertiary',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary/50',
                isCollapsed && 'justify-center px-0'
              )}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? (
                <ChevronRight className="h-5 w-5" />
              ) : (
                <ChevronLeft className="h-5 w-5" />
              )}
              {!isCollapsed && <span className="text-sm font-medium">Collapse</span>}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
