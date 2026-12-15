import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Sidebar, SidebarProvider, useSidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { Account, Strategy, TradeFilters, DateRange } from '@/types';
import { LayoutDashboard, Wallet, History, BarChart3, Settings } from 'lucide-react';

interface MainLayoutProps {
  children: ReactNode;
  currentPath: string;
  onNavigate: (path: string) => void;
  accounts: Account[];
  strategies?: Strategy[];
  availableSymbols?: string[];
  currentAccount: Account | null;
  selectedAccountId?: string | null;
  onAccountChange: (accountId: string) => void;
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  filters: TradeFilters;
  onFiltersChange: (filters: TradeFilters) => void;
  onAddTrade?: () => void;
  onSignOut?: () => void;
  userName?: string;
  userEmail?: string;
  isSyncing?: boolean;
}

const MOBILE_NAV_ITEMS = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Accounts', href: '/accounts', icon: Wallet },
  { label: 'History', href: '/trades', icon: History },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Settings', href: '/settings', icon: Settings },
];

function MainLayoutInner({
  children,
  currentPath,
  onNavigate,
  accounts,
  strategies,
  availableSymbols,
  currentAccount,
  selectedAccountId,
  onAccountChange,
  dateRange,
  onDateRangeChange,
  filters,
  onFiltersChange,
  onAddTrade,
  onSignOut,
  userName,
  userEmail,
  isSyncing,
}: MainLayoutProps) {
  const { isCollapsed, openMobile } = useSidebar();

  return (
    <div className="flex h-screen bg-bg-primary text-text-primary">
      <Sidebar
        currentPath={currentPath}
        onNavigate={onNavigate}
        userName={userName}
        userEmail={userEmail}
        isSyncing={isSyncing}
      />

      <div
        className={cn(
          'flex-1 flex flex-col overflow-hidden transition-all duration-200 ml-0 min-w-0',
          isCollapsed ? 'md:ml-16' : 'md:ml-64'
        )}
      >
        <TopNav
          accounts={accounts}
          strategies={strategies}
          availableSymbols={availableSymbols}
          currentAccount={currentAccount}
          selectedAccountId={selectedAccountId}
          onAccountChange={onAccountChange}
          dateRange={dateRange}
          onDateRangeChange={onDateRangeChange}
          filters={filters}
          onFiltersChange={onFiltersChange}
          onAddTrade={onAddTrade}
          onNavigate={onNavigate}
          onSignOut={onSignOut}
          onOpenMobileMenu={openMobile}
          userName={userName}
          userEmail={userEmail}
        />

        <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-24 md:pb-6">
          <div className="max-w-[1600px] mx-auto">{children}</div>
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex justify-around items-center px-2 py-1.5 bg-bg-card border-t border-border-primary"
      >
        {MOBILE_NAV_ITEMS.map((item) => {
          const isActive =
            currentPath === item.href ||
            (item.href !== '/' && currentPath.startsWith(item.href));
          const Icon = item.icon;
          return (
            <button
              key={item.href}
              type="button"
              onClick={() => onNavigate(item.href)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center rounded-lg px-2.5 py-1.5 transition-colors duration-150',
                isActive
                  ? 'bg-bg-tertiary text-text-primary'
                  : 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary'
              )}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              <span className="text-[11px] font-medium mt-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function MainLayout(props: MainLayoutProps) {
  return (
    <SidebarProvider>
      <MainLayoutInner {...props} />
    </SidebarProvider>
  );
}
