import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectOption } from '@/components/ui/Select';
import { Account, Strategy, TradeFilters, DateRange } from '@/types';
import {
  Search,
  Filter,
  Calendar,
  ChevronDown,
  Menu,
  Plus,
  Settings as SettingsIcon,
  User,
  LogOut,
} from 'lucide-react';

interface TopNavProps {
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
  onNavigate?: (path: string) => void;
  onSignOut?: () => void;
  onOpenMobileMenu?: () => void;
  userName?: string;
  userEmail?: string;
  showFilters?: boolean;
}

export function TopNav({
  accounts,
  strategies = [],
  availableSymbols = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'XAUUSD', 'BTCUSD', 'ETHUSD'],
  currentAccount,
  selectedAccountId,
  onAccountChange,
  dateRange,
  onDateRangeChange,
  filters,
  onFiltersChange,
  onAddTrade,
  onNavigate,
  onSignOut,
  onOpenMobileMenu,
  userName = 'Trader',
  userEmail = 'trader@mt5journal.local',
  showFilters = true,
}: TopNavProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isDateOpen, setIsDateOpen] = useState(false);
  const [activePreset, setActivePreset] = useState<string>('90d');

  const profileRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);

  const accountOptions: SelectOption[] = [
    ...(accounts.length > 1
      ? [{ value: 'all', label: `All Accounts (${accounts.length})` }]
      : []),
    ...accounts.map((acc) => ({
      value: acc.id,
      label: `${acc.name} (${acc.currency})`,
    })),
  ];

  const dateRangeOptions: SelectOption[] = [
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'Last 7 Days' },
    { value: '30d', label: 'Last 30 Days' },
    { value: '90d', label: 'Last 90 Days' },
    { value: 'month', label: 'This Month' },
    { value: 'year', label: 'This Year' },
    { value: 'all', label: 'All Time' },
    { value: 'custom', label: 'Custom Range' },
  ];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setIsProfileOpen(false);
      }
      if (filterRef.current && !filterRef.current.contains(target)) {
        setIsFilterOpen(false);
      }
      if (dateRef.current && !dateRef.current.contains(target)) {
        setIsDateOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleDateRangePreset = (preset: string) => {
    setActivePreset(preset);
    if (preset === 'custom') return;
    const now = new Date();
    let from: Date;

    switch (preset) {
      case 'today':
        from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'week':
        from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        from = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        from = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        from = new Date(now.getFullYear(), 0, 1);
        break;
      case 'all':
        from = new Date(2015, 0, 1);
        break;
      default:
        return;
    }
    onDateRangeChange({ from, to: now });
  };

  const activeFilterCount = [
    filters.symbol,
    filters.direction,
    filters.status,
    filters.strategyId,
  ].filter(Boolean).length;

  const toDateInput = (d: Date) => {
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-bg-card/80 backdrop-blur-sm border-b border-border-primary">
      <div className="flex h-full items-center justify-between px-4 gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-tertiary md:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <div className="relative w-full max-w-sm">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted"
              aria-hidden="true"
            />
            <Input
              placeholder="Search symbol, notes..."
              className="pl-10"
              value={filters.search || ''}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              aria-label="Search trades"
            />
          </div>

          {showFilters && (
            <div className="hidden lg:flex items-center gap-2">
              <div className="relative" ref={filterRef}>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsFilterOpen((v) => !v);
                    setIsDateOpen(false);
                  }}
                  className="gap-1.5"
                  aria-expanded={isFilterOpen}
                  aria-haspopup="true"
                >
                  <Filter className="h-4 w-4" aria-hidden="true" />
                  <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </Button>

                {isFilterOpen && (
                  <div className="absolute left-0 mt-2 w-72 bg-bg-card border border-border-secondary rounded-lg shadow-xl p-3 z-50">
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-text-secondary mb-1">
                          Symbol
                        </label>
                        <Select
                          options={[
                            { value: '', label: 'All Symbols' },
                            ...availableSymbols.map((s) => ({ value: s, label: s })),
                          ]}
                          value={filters.symbol || ''}
                          onChange={(e) =>
                            onFiltersChange({ ...filters, symbol: e.target.value || undefined })
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-text-secondary mb-1">
                          Direction
                        </label>
                        <Select
                          options={[
                            { value: '', label: 'All Directions' },
                            { value: 'long', label: 'Long' },
                            { value: 'short', label: 'Short' },
                          ]}
                          value={filters.direction || ''}
                          onChange={(e) =>
                            onFiltersChange({
                              ...filters,
                              direction: (e.target.value || undefined) as 'long' | 'short' | undefined,
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-text-secondary mb-1">
                          Status
                        </label>
                        <Select
                          options={[
                            { value: '', label: 'All Statuses' },
                            { value: 'open', label: 'Open' },
                            { value: 'closed', label: 'Closed' },
                            { value: 'cancelled', label: 'Cancelled' },
                          ]}
                          value={filters.status || ''}
                          onChange={(e) =>
                            onFiltersChange({
                              ...filters,
                              status: (e.target.value || undefined) as
                                | 'open'
                                | 'closed'
                                | 'cancelled'
                                | undefined,
                            })
                          }
                        />
                      </div>
                      {strategies.length > 0 && (
                        <div>
                          <label className="block text-xs font-medium text-text-secondary mb-1">
                            Strategy
                          </label>
                          <Select
                            options={[
                              { value: '', label: 'All Strategies' },
                              ...strategies.map((s) => ({ value: s.id, label: s.name })),
                            ]}
                            value={filters.strategyId || ''}
                            onChange={(e) =>
                              onFiltersChange({
                                ...filters,
                                strategyId: e.target.value || undefined,
                              })
                            }
                          />
                        </div>
                      )}
                      {activeFilterCount > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full"
                          onClick={() =>
                            onFiltersChange({
                              search: filters.search || '',
                            })
                          }
                        >
                          Clear Filters
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative" ref={dateRef}>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsDateOpen((v) => !v);
                    setIsFilterOpen(false);
                  }}
                  className="gap-1.5"
                  aria-expanded={isDateOpen}
                  aria-haspopup="true"
                >
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {activePreset === 'all'
                      ? 'All Time'
                      : `${dateRange.from.toLocaleDateString()} – ${dateRange.to.toLocaleDateString()}`}
                  </span>
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </Button>

                {isDateOpen && (
                  <div className="absolute left-0 mt-2 w-64 bg-bg-card border border-border-secondary rounded-lg shadow-xl p-3 z-50 space-y-3">
                    <Select
                      label="Date Range"
                      options={dateRangeOptions}
                      value={activePreset}
                      onChange={(e) => handleDateRangePreset(e.target.value)}
                    />
                    {activePreset === 'custom' && (
                      <div className="grid grid-cols-1 gap-2">
                        <Input
                          label="From"
                          type="date"
                          value={toDateInput(dateRange.from)}
                          onChange={(e) => {
                            if (e.target.value) {
                              onDateRangeChange({
                                from: new Date(`${e.target.value}T00:00:00`),
                                to: dateRange.to,
                              });
                            }
                          }}
                        />
                        <Input
                          label="To"
                          type="date"
                          value={toDateInput(dateRange.to)}
                          onChange={(e) => {
                            if (e.target.value) {
                              onDateRangeChange({
                                from: dateRange.from,
                                to: new Date(`${e.target.value}T23:59:59`),
                              });
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {onAddTrade && (
            <Button size="sm" onClick={onAddTrade} className="gap-1.5 rounded-md">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Log Trade</span>
            </Button>
          )}

          <div className="relative hidden sm:block">
            <Select
              aria-label="Select trading account"
              options={accountOptions}
              value={selectedAccountId ?? currentAccount?.id ?? ''}
              onChange={(e) => onAccountChange(e.target.value)}
              className="w-48"
            />
          </div>

          <div className="relative" ref={profileRef}>
            <Button
              variant="ghost"
              size="sm"
              className="gap-2"
              onClick={() => setIsProfileOpen((v) => !v)}
              aria-expanded={isProfileOpen}
              aria-haspopup="true"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-primary/10">
                <User className="h-4 w-4 text-accent-primary" />
              </div>
              <span className="hidden xl:block text-sm font-medium text-text-primary">
                {userName}
              </span>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </Button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-bg-card border border-border-secondary rounded-lg shadow-xl py-1 z-50">
                <div className="px-3 py-2 border-b border-border-primary">
                  <p className="text-sm font-medium text-text-primary">{userName}</p>
                  <p className="text-xs text-text-secondary truncate">{userEmail}</p>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onNavigate('/settings');
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-text-secondary hover:text-text-primary hover:bg-bg-tertiary flex items-center gap-2"
                  >
                    <SettingsIcon className="h-4 w-4" />
                    Settings
                  </button>
                )}
                {onSignOut && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onSignOut();
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-accent-danger hover:bg-accent-danger/10 flex items-center gap-2 border-t border-border-primary"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
