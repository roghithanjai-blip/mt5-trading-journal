import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Sidebar, SidebarProvider, useSidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { Account, Strategy, TradeFilters, DateRange } from '@/types';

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
}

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
}: MainLayoutProps) {
  const { isCollapsed, openMobile } = useSidebar();

  return (
    <div className="flex h-screen bg-bg-primary">
      <Sidebar currentPath={currentPath} onNavigate={onNavigate} />

      <div
        className={cn(
          'flex-1 flex flex-col overflow-hidden transition-all duration-300 ml-0',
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

        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">{children}</main>
      </div>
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
