import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectOption } from '@/components/ui/Select';
import { Account, Strategy, TradeFilters, DateRange } from '@/types';
import { formatJournalBrandTitle, getUserInitials, cn } from '@/lib/utils';
import {
  CandlestickChart,
  Search,
  SlidersHorizontal,
  Calendar,
  ChevronDown,
  Plus,
  Settings as SettingsIcon,
  Target,
  LogOut,
  Menu,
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
  const searchInputRef = useRef<HTMLInputElement>(null);

  const brandTitle = formatJournalBrandTitle(userName, userEmail);
  const initials = getUserInitials(userName, userEmail);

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

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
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
    <header className="sticky top-0 z-30 h-14 bg-bg-primary border-b border-border-primary">
      <div className="flex h-full items-center justify-between px-4 md:px-6 gap-3">
        {/* Mobile Brand Header (matches Stitch Mobile TopAppBar) */}
        <div className="flex items-center gap-2.5 md:hidden min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-secondary"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}
          <CandlestickChart className="h-5 w-5 text-text-primary shrink-0" />
          <span className="text-[15px] font-bold tracking-tight text-text-primary truncate">
            {brandTitle}
          </span>
        </div>

        {/* Desktop Search + Filter & Date Controls */}
        <div className="hidden md:flex items-center gap-2.5 flex-1 min-w-0">
          <div className="relative w-72 lg:w-80">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary pointer-events-none"
              aria-hidden="true"
            />
            <Input
              ref={searchInputRef}
              placeholder="Quick jump (⌘K)..."
              className="pl-9 py-1.5 h-8 text-xs bg-bg-secondary border-border-primary"
              value={filters.search || ''}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              aria-label="Search trades"
            />
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <div className="relative hidden sm:block">
            <Select
              aria-label="Select trading account"
              options={accountOptions}
              value={selectedAccountId ?? currentAccount?.id ?? ''}
              onChange={(e) => onAccountChange(e.target.value)}
              className="h-8 py-1 text-xs w-44 lg:w-48 bg-bg-secondary border-border-primary"
            />
          </div>

          {showFilters && (
            <div className="hidden lg:flex items-center gap-2">
              <div className="relative" ref={filterRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIsFilterOpen((v) => !v);
                    setIsDateOpen(false);
                  }}
                  aria-label="Filter trades"
                  aria-expanded={isFilterOpen}
                  aria-haspopup="true"
                  className={cn(
                    'h-8 px-2.5 rounded-lg bg-bg-secondary border border-border-primary text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors duration-150 flex items-center gap-1.5 text-xs font-medium cursor-pointer',
                    activeFilterCount > 0 && 'border-text-primary text-text-primary'
                  )}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  {activeFilterCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px]">{activeFilterCount}</span>
                  )}
                </button>

                {isFilterOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-bg-card border border-border-secondary rounded-xl p-3.5 z-50 space-y-3">
                    <div>
                      <label className="block text-[11px] font-medium text-text-secondary mb-1">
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
                      <label className="block text-[11px] font-medium text-text-secondary mb-1">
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
                      <label className="block text-[11px] font-medium text-text-secondary mb-1">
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
                        <label className="block text-[11px] font-medium text-text-secondary mb-1">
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
                )}
              </div>

              <div className="relative" ref={dateRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIsDateOpen((v) => !v);
                    setIsFilterOpen(false);
                  }}
                  aria-label="Date range"
                  aria-expanded={isDateOpen}
                  aria-haspopup="true"
                  className="h-8 px-2.5 rounded-lg bg-bg-secondary border border-border-primary text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors duration-150 flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden xl:inline font-mono tabular-nums text-[11px]">
                    {activePreset === 'all'
                      ? 'All Time'
                      : `${dateRange.from.toLocaleDateString()} – ${dateRange.to.toLocaleDateString()}`}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {isDateOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-bg-card border border-border-secondary rounded-xl p-3.5 z-50 space-y-3">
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

          {onAddTrade && (
            <Button size="sm" onClick={onAddTrade} className="h-8 px-3 text-xs font-semibold gap-1">
              <Plus className="h-3.5 w-3.5" />
              <span>Log Trade</span>
            </Button>
          )}

          <div className="hidden md:block h-5 w-px bg-border-primary mx-0.5" />

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setIsProfileOpen((v) => !v)}
              aria-label="Open profile menu"
              aria-expanded={isProfileOpen}
              aria-haspopup="true"
              className="w-8 h-8 rounded-full bg-bg-secondary border border-border-secondary flex items-center justify-center text-[11px] font-semibold text-text-primary hover:bg-bg-tertiary transition-colors duration-150 cursor-pointer"
            >
              {initials}
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-bg-card border border-border-secondary rounded-xl py-1.5 z-50">
                <div className="px-3.5 py-2 border-b border-border-primary">
                  <p className="text-xs font-semibold text-text-primary truncate">{userName}</p>
                  <p className="text-[11px] text-text-secondary truncate">{userEmail}</p>
                </div>
                {onNavigate && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileOpen(false);
                        onNavigate('/strategies');
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-text-secondary hover:text-text-primary hover:bg-bg-secondary flex items-center gap-2 cursor-pointer"
                    >
                      <Target className="h-3.5 w-3.5" />
                      Strategies &amp; Tags
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileOpen(false);
                        onNavigate('/settings');
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-text-secondary hover:text-text-primary hover:bg-bg-secondary flex items-center gap-2 cursor-pointer"
                    >
                      <SettingsIcon className="h-3.5 w-3.5" />
                      Settings
                    </button>
                  </>
                )}
                {onSignOut && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onSignOut();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-accent-danger hover:bg-accent-danger/10 flex items-center gap-2 border-t border-border-primary cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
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
