import { useState, useMemo, useEffect, createContext, useContext, ReactNode } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Dashboard } from '@/components/trading/Dashboard';
import { TradingAccounts } from '@/components/trading/TradingAccounts';
import {
  TradeHistory,
  TradeSortField,
  SortDirection,
} from '@/components/trading/TradeHistory';
import { TradeDetails } from '@/components/trading/TradeDetails';
import { AddEditTradeForm, TradeFormSubmitPayload } from '@/components/forms/AddEditTradeForm';
import { Analytics } from '@/components/trading/Analytics';
import { Strategies } from '@/components/trading/Strategies';
import { Settings } from '@/components/trading/Settings';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  Account,
  Trade,
  TradeFilters,
  DateRange,
  Strategy,
  Tag,
  DashboardMetrics,
  EquityPoint,
  DailyPnL,
  WinLossDistribution,
} from '@/types';
import { createDefaultSeedState, DEFAULT_SYMBOLS } from '@/mocks/data';
import {
  calculateMetrics,
  computeStrategyStats,
  computeTagStats,
  exportTradesToCsv,
  generateDailyPnL,
  generateEquityCurve,
  generateWinLossDistribution,
  JournalPersistedState,
  JournalSettings,
  loadPersistedState,
  savePersistedState,
  StrategyStats,
} from '@/lib/journal-store';
import { generateId } from '@/lib/utils';

interface AppContextType {
  currentAccount: Account | null;
  accounts: Account[];
  trades: Trade[];
  filteredTrades: Trade[];
  allTrades: Trade[];
  strategies: StrategyStats[];
  tags: Tag[];
  availableSymbols: string[];
  filters: TradeFilters;
  dateRange: DateRange;
  currentPage: number;
  pageSize: number;
  totalTrades: number;
  sortField: TradeSortField;
  sortDirection: SortDirection;
  selectedTrade: Trade | null;
  showTradeForm: boolean;
  editingTrade: Trade | null;
  showAccountForm: boolean;
  editingAccount: Account | null;
  showStrategyForm: boolean;
  editingStrategy: Strategy | null;
  showTagForm: boolean;
  editingTag: Tag | null;
  settings: JournalSettings;
  isDemoData: boolean;
  dashboardMetrics: DashboardMetrics;
  equityCurve: EquityPoint[];
  dailyPnL: DailyPnL[];
  winLossDistribution: WinLossDistribution[];
  setCurrentAccount: (account: Account | null) => void;
  setFilters: (filters: TradeFilters) => void;
  setDateRange: (range: DateRange) => void;
  setCurrentPage: (page: number) => void;
  setPageSize: (size: number) => void;
  handleSortChange: (field: TradeSortField) => void;
  openTradeDetails: (trade: Trade) => void;
  closeTradeDetails: () => void;
  openAddTrade: () => void;
  openEditTrade: (trade: Trade) => void;
  closeTradeForm: () => void;
  handleTradeSubmit: (data: TradeFormSubmitPayload) => void;
  handleDeleteTrade: (trade: Trade) => void;
  handleDuplicateTrade: (trade: Trade) => void;
  openAddAccount: () => void;
  openEditAccount: (account: Account) => void;
  closeAccountForm: () => void;
  handleAccountSubmit: (data: {
    name: string;
    broker: string;
    currency: string;
    balance: number;
    equity: number;
    leverage: number;
    isActive: boolean;
  }) => void;
  handleDeleteAccount: (account: Account) => void;
  openAddStrategy: () => void;
  openEditStrategy: (strategy: Strategy) => void;
  closeStrategyForm: () => void;
  handleStrategySubmit: (data: { name: string; description: string; color: string }) => void;
  handleDeleteStrategy: (strategy: Strategy) => void;
  openAddTag: () => void;
  openEditTag: (tag: Tag) => void;
  closeTagForm: () => void;
  handleTagSubmit: (data: { name: string; color: string }) => void;
  handleDeleteTag: (tag: Tag) => void;
  handleSaveSettings: (settings: JournalSettings) => void;
  handleExportCsv: () => void;
  handleExportJson: () => void;
  handleResetDemo: () => void;
  handleClearTrades: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}

function getDefaultDateRange(): DateRange {
  const now = new Date();
  return {
    from: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000),
    to: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999),
  };
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function AppProvider({ children }: { children: ReactNode }) {
  const [journal, setJournal] = useState<JournalPersistedState>(() => {
    return loadPersistedState() ?? createDefaultSeedState();
  });

  const [filters, setFiltersState] = useState<TradeFilters>({ search: '' });
  const [dateRange, setDateRangeState] = useState<DateRange>(() => getDefaultDateRange());
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortField, setSortField] = useState<TradeSortField>('entryTime');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);
  const [showTradeForm, setShowTradeForm] = useState(false);
  const [editingTrade, setEditingTrade] = useState<Trade | null>(null);

  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const [showStrategyForm, setShowStrategyForm] = useState(false);
  const [editingStrategy, setEditingStrategy] = useState<Strategy | null>(null);

  const [showTagForm, setShowTagForm] = useState(false);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);

  useEffect(() => {
    savePersistedState(journal);
  }, [journal]);

  const currentAccount = useMemo(
    () =>
      journal.accounts.find((a) => a.id === journal.currentAccountId) ||
      journal.accounts[0] ||
      null,
    [journal.accounts, journal.currentAccountId]
  );

  const accountTrades = useMemo(() => {
    if (!currentAccount) return journal.trades;
    return journal.trades.filter((t) => t.accountId === currentAccount.id);
  }, [journal.trades, currentAccount]);

  const strategies = useMemo(
    () => computeStrategyStats(journal.strategies, accountTrades),
    [journal.strategies, accountTrades]
  );

  const tags = useMemo(
    () => computeTagStats(journal.tags, accountTrades),
    [journal.tags, accountTrades]
  );

  const availableSymbols = useMemo(() => {
    const set = new Set(DEFAULT_SYMBOLS);
    journal.trades.forEach((t) => set.add(t.symbol));
    return Array.from(set).sort();
  }, [journal.trades]);

  const filteredTrades = useMemo(() => {
    const rangeStart = new Date(dateRange.from);
    rangeStart.setHours(0, 0, 0, 0);
    const rangeEnd = new Date(dateRange.to);
    rangeEnd.setHours(23, 59, 59, 999);

    let result = accountTrades.filter((t) => {
      const time = t.entryTime.getTime();
      return time >= rangeStart.getTime() && time <= rangeEnd.getTime();
    });

    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(
        (t) =>
          t.symbol.toLowerCase().includes(q) ||
          t.notes?.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q)
      );
    }
    if (filters.symbol) {
      result = result.filter((t) => t.symbol === filters.symbol);
    }
    if (filters.direction) {
      result = result.filter((t) => t.direction === filters.direction);
    }
    if (filters.status) {
      result = result.filter((t) => t.status === filters.status);
    }
    if (filters.strategyId) {
      result = result.filter((t) => t.strategyId === filters.strategyId);
    }
    if (filters.tags && filters.tags.length > 0) {
      result = result.filter((t) => filters.tags!.some((tagId) => t.tags.includes(tagId)));
    }

    return result;
  }, [accountTrades, filters, dateRange]);

  const sortedTrades = useMemo(() => {
    const copy = [...filteredTrades];
    const dir = sortDirection === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      switch (sortField) {
        case 'symbol':
          return a.symbol.localeCompare(b.symbol) * dir;
        case 'direction':
          return a.direction.localeCompare(b.direction) * dir;
        case 'volume':
          return (a.volume - b.volume) * dir;
        case 'profit':
          return ((a.profit ?? 0) - (b.profit ?? 0)) * dir;
        case 'entryTime':
        default:
          return (a.entryTime.getTime() - b.entryTime.getTime()) * dir;
      }
    });
    return copy;
  }, [filteredTrades, sortField, sortDirection]);

  const totalTrades = sortedTrades.length;
  const paginatedTrades = useMemo(
    () => sortedTrades.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [sortedTrades, currentPage, pageSize]
  );

  const selectedTrade = useMemo(
    () => (selectedTradeId ? journal.trades.find((t) => t.id === selectedTradeId) || null : null),
    [journal.trades, selectedTradeId]
  );

  const dashboardMetrics = useMemo(() => calculateMetrics(filteredTrades), [filteredTrades]);

  const equityCurve = useMemo(() => {
    const startBal = currentAccount
      ? Math.max(100, currentAccount.balance - dashboardMetrics.netPnL)
      : 10000;
    return generateEquityCurve(filteredTrades, startBal);
  }, [filteredTrades, currentAccount, dashboardMetrics.netPnL]);

  const dailyPnL = useMemo(() => generateDailyPnL(filteredTrades), [filteredTrades]);
  const winLossDistribution = useMemo(
    () => generateWinLossDistribution(filteredTrades),
    [filteredTrades]
  );

  const setCurrentAccount = (account: Account | null) => {
    setJournal((prev) => ({
      ...prev,
      currentAccountId: account ? account.id : null,
    }));
    setCurrentPage(1);
  };

  const setFilters = (nextFilters: TradeFilters) => {
    setFiltersState(nextFilters);
    setCurrentPage(1);
  };

  const setDateRange = (range: DateRange) => {
    setDateRangeState(range);
    setCurrentPage(1);
  };

  const handleSortChange = (field: TradeSortField) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
    setCurrentPage(1);
  };

  const handleTradeSubmit = (data: TradeFormSubmitPayload) => {
    const account = journal.accounts.find((a) => a.id === data.accountId) || currentAccount;
    const now = new Date();
    const entryTime = new Date(data.entryTime);
    const exitTime = data.exitTime ? new Date(data.exitTime) : null;

    if (editingTrade) {
      const updatedTrade: Trade = {
        ...editingTrade,
        accountId: data.accountId,
        symbol: data.symbol,
        direction: data.direction,
        entryPrice: data.entryPrice,
        exitPrice: data.exitPrice ?? null,
        volume: data.volume,
        entryTime,
        exitTime,
        commission: data.commission,
        swap: data.swap,
        profit: data.profit ?? null,
        profitCurrency: account?.currency || editingTrade.profitCurrency,
        status: data.status,
        strategyId: data.strategyId || null,
        tags: data.tags || [],
        notes: data.notes || '',
        screenshotUrls: data.screenshotUrls,
        updatedAt: now,
      };
      setJournal((prev) => ({
        ...prev,
        trades: prev.trades.map((t) => (t.id === editingTrade.id ? updatedTrade : t)),
      }));
    } else {
      const newTrade: Trade = {
        id: `trd-${generateId()}`,
        accountId: data.accountId,
        symbol: data.symbol,
        direction: data.direction,
        entryPrice: data.entryPrice,
        exitPrice: data.exitPrice ?? null,
        volume: data.volume,
        entryTime,
        exitTime,
        commission: data.commission,
        swap: data.swap,
        profit: data.profit ?? null,
        profitCurrency: account?.currency || 'USD',
        status: data.status,
        strategyId: data.strategyId || null,
        tags: data.tags || [],
        notes: data.notes || '',
        screenshotUrls: data.screenshotUrls,
        createdAt: now,
        updatedAt: now,
      };

      setJournal((prev) => ({
        ...prev,
        currentAccountId: newTrade.accountId,
        trades: [newTrade, ...prev.trades],
      }));

      // Ensure dateRange includes the newly logged trade
      if (entryTime.getTime() < dateRange.from.getTime()) {
        setDateRangeState((prev) => ({ ...prev, from: entryTime }));
      }
      if (entryTime.getTime() > dateRange.to.getTime()) {
        setDateRangeState((prev) => ({ ...prev, to: entryTime }));
      }
    }

    setShowTradeForm(false);
    setEditingTrade(null);
  };

  const handleDeleteTrade = (trade: Trade) => {
    setJournal((prev) => ({
      ...prev,
      trades: prev.trades.filter((t) => t.id !== trade.id),
    }));
    if (selectedTradeId === trade.id) {
      setSelectedTradeId(null);
    }
  };

  const handleDuplicateTrade = (trade: Trade) => {
    const now = new Date();
    const copy: Trade = {
      ...trade,
      id: `trd-${generateId()}`,
      entryTime: now,
      exitTime: trade.status === 'closed' ? now : null,
      createdAt: now,
      updatedAt: now,
    };
    setJournal((prev) => ({
      ...prev,
      trades: [copy, ...prev.trades],
    }));
    setSelectedTradeId(copy.id);
  };

  const handleAccountSubmit = (data: {
    name: string;
    broker: string;
    currency: string;
    balance: number;
    equity: number;
    leverage: number;
    isActive: boolean;
  }) => {
    const now = new Date();
    if (editingAccount) {
      setJournal((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) =>
          acc.id === editingAccount.id
            ? {
                ...acc,
                ...data,
                marginFree: data.equity - acc.marginUsed,
                updatedAt: now,
              }
            : acc
        ),
      }));
    } else {
      const newAccount: Account = {
        id: `acc-${generateId()}`,
        name: data.name,
        broker: data.broker,
        currency: data.currency,
        balance: data.balance,
        equity: data.equity,
        marginUsed: 0,
        marginFree: data.equity,
        leverage: data.leverage,
        isActive: data.isActive,
        createdAt: now,
        updatedAt: now,
      };
      setJournal((prev) => ({
        ...prev,
        currentAccountId: newAccount.id,
        accounts: [...prev.accounts, newAccount],
      }));
    }
    setShowAccountForm(false);
    setEditingAccount(null);
  };

  const handleDeleteAccount = (account: Account) => {
    if (journal.accounts.length <= 1) return;
    setJournal((prev) => {
      const remaining = prev.accounts.filter((a) => a.id !== account.id);
      return {
        ...prev,
        accounts: remaining,
        trades: prev.trades.filter((t) => t.accountId !== account.id),
        currentAccountId:
          prev.currentAccountId === account.id ? remaining[0]?.id ?? null : prev.currentAccountId,
      };
    });
  };

  const handleStrategySubmit = (data: { name: string; description: string; color: string }) => {
    const now = new Date();
    if (editingStrategy) {
      setJournal((prev) => ({
        ...prev,
        strategies: prev.strategies.map((s) =>
          s.id === editingStrategy.id ? { ...s, ...data, updatedAt: now } : s
        ),
      }));
    } else {
      setJournal((prev) => ({
        ...prev,
        strategies: [
          ...prev.strategies,
          {
            id: `strat-${generateId()}`,
            name: data.name,
            description: data.description,
            color: data.color,
            createdAt: now,
            updatedAt: now,
          },
        ],
      }));
    }
    setShowStrategyForm(false);
    setEditingStrategy(null);
  };

  const handleDeleteStrategy = (strategy: Strategy) => {
    setJournal((prev) => ({
      ...prev,
      strategies: prev.strategies.filter((s) => s.id !== strategy.id),
      trades: prev.trades.map((t) =>
        t.strategyId === strategy.id ? { ...t, strategyId: null } : t
      ),
    }));
  };

  const handleTagSubmit = (data: { name: string; color: string }) => {
    const now = new Date();
    if (editingTag) {
      setJournal((prev) => ({
        ...prev,
        tags: prev.tags.map((t) => (t.id === editingTag.id ? { ...t, ...data } : t)),
      }));
    } else {
      setJournal((prev) => ({
        ...prev,
        tags: [
          ...prev.tags,
          {
            id: `tag-${generateId()}`,
            name: data.name,
            color: data.color,
            createdAt: now,
          },
        ],
      }));
    }
    setShowTagForm(false);
    setEditingTag(null);
  };

  const handleDeleteTag = (tag: Tag) => {
    setJournal((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t.id !== tag.id),
      trades: prev.trades.map((tr) => ({
        ...tr,
        tags: tr.tags.filter((id) => id !== tag.id),
      })),
    }));
  };

  const handleSaveSettings = (settings: JournalSettings) => {
    setJournal((prev) => ({ ...prev, settings }));
  };

  const handleExportCsv = () => {
    const csv = exportTradesToCsv(sortedTrades, journal.accounts, strategies, tags);
    const stamp = new Date().toISOString().split('T')[0];
    triggerDownload(csv, `mt5-trades-${stamp}.csv`, 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    const stamp = new Date().toISOString().split('T')[0];
    triggerDownload(
      JSON.stringify(journal, null, 2),
      `mt5-journal-backup-${stamp}.json`,
      'application/json'
    );
  };

  const handleResetDemo = () => {
    setJournal(createDefaultSeedState());
    setDateRangeState(getDefaultDateRange());
    setFiltersState({ search: '' });
    setCurrentPage(1);
  };

  const handleClearTrades = () => {
    setJournal((prev) => ({
      ...prev,
      trades: [],
      isDemoData: false,
    }));
    setSelectedTradeId(null);
    setCurrentPage(1);
  };

  return (
    <AppContext.Provider
      value={{
        currentAccount,
        accounts: journal.accounts,
        trades: paginatedTrades,
        filteredTrades: sortedTrades,
        allTrades: journal.trades,
        strategies,
        tags,
        availableSymbols,
        filters,
        dateRange,
        currentPage,
        pageSize,
        totalTrades,
        sortField,
        sortDirection,
        selectedTrade,
        showTradeForm,
        editingTrade,
        showAccountForm,
        editingAccount,
        showStrategyForm,
        editingStrategy,
        showTagForm,
        editingTag,
        settings: journal.settings,
        isDemoData: journal.isDemoData,
        dashboardMetrics,
        equityCurve,
        dailyPnL,
        winLossDistribution,
        setCurrentAccount,
        setFilters,
        setDateRange,
        setCurrentPage,
        setPageSize,
        handleSortChange,
        openTradeDetails: (trade) => setSelectedTradeId(trade.id),
        closeTradeDetails: () => setSelectedTradeId(null),
        openAddTrade: () => {
          setEditingTrade(null);
          setShowTradeForm(true);
        },
        openEditTrade: (trade) => {
          setEditingTrade(trade);
          setShowTradeForm(true);
        },
        closeTradeForm: () => {
          setShowTradeForm(false);
          setEditingTrade(null);
        },
        handleTradeSubmit,
        handleDeleteTrade,
        handleDuplicateTrade,
        openAddAccount: () => {
          setEditingAccount(null);
          setShowAccountForm(true);
        },
        openEditAccount: (account) => {
          setEditingAccount(account);
          setShowAccountForm(true);
        },
        closeAccountForm: () => {
          setShowAccountForm(false);
          setEditingAccount(null);
        },
        handleAccountSubmit,
        handleDeleteAccount,
        openAddStrategy: () => {
          setEditingStrategy(null);
          setShowStrategyForm(true);
        },
        openEditStrategy: (strategy) => {
          setEditingStrategy(strategy);
          setShowStrategyForm(true);
        },
        closeStrategyForm: () => {
          setShowStrategyForm(false);
          setEditingStrategy(null);
        },
        handleStrategySubmit,
        handleDeleteStrategy,
        openAddTag: () => {
          setEditingTag(null);
          setShowTagForm(true);
        },
        openEditTag: (tag) => {
          setEditingTag(tag);
          setShowTagForm(true);
        },
        closeTagForm: () => {
          setShowTagForm(false);
          setEditingTag(null);
        },
        handleTagSubmit,
        handleDeleteTag,
        handleSaveSettings,
        handleExportCsv,
        handleExportJson,
        handleResetDemo,
        handleClearTrades,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

function AppRoutes() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    accounts,
    strategies,
    availableSymbols,
    currentAccount,
    dateRange,
    filters,
    setCurrentAccount,
    setDateRange,
    setFilters,
    openAddTrade,
    settings,
  } = useApp();

  const handleAccountChange = (accountId: string) => {
    const account = accounts.find((a) => a.id === accountId);
    if (account) {
      setCurrentAccount(account);
    }
  };

  return (
    <MainLayout
      currentPath={location.pathname}
      onNavigate={(path) => navigate(path)}
      accounts={accounts}
      strategies={strategies}
      availableSymbols={availableSymbols}
      currentAccount={currentAccount}
      onAccountChange={handleAccountChange}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
      filters={filters}
      onFiltersChange={setFilters}
      onAddTrade={openAddTrade}
      userName={settings.fullName}
      userEmail={settings.email}
    >
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/accounts" element={<AccountsPage />} />
        <Route path="/trades" element={<TradeHistoryPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/strategies" element={<StrategiesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </MainLayout>
  );
}

function DashboardPage() {
  const navigate = useNavigate();
  const {
    dashboardMetrics,
    equityCurve,
    dailyPnL,
    winLossDistribution,
    filteredTrades,
    totalTrades,
    currentAccount,
    strategies,
    isDemoData,
    openTradeDetails,
    openAddTrade,
    handleClearTrades,
  } = useApp();

  return (
    <Dashboard
      metrics={dashboardMetrics}
      equityCurve={equityCurve}
      dailyPnL={dailyPnL}
      winLossDistribution={winLossDistribution}
      recentTrades={filteredTrades}
      totalFilteredTrades={totalTrades}
      currentAccount={currentAccount}
      strategies={strategies}
      isDemoData={isDemoData}
      onTradeClick={openTradeDetails}
      onViewAll={() => navigate('/trades')}
      onAddTrade={openAddTrade}
      onClearDemoData={handleClearTrades}
    />
  );
}

function AccountsPage() {
  const {
    accounts,
    currentAccount,
    setCurrentAccount,
    openAddAccount,
    openEditAccount,
    handleDeleteAccount,
  } = useApp();

  const handleSelectAccount = (accountId: string) => {
    const account = accounts.find((a) => a.id === accountId);
    if (account) {
      setCurrentAccount(account);
    }
  };

  return (
    <TradingAccounts
      accounts={accounts}
      currentAccountId={currentAccount?.id || null}
      onSelectAccount={handleSelectAccount}
      onAddAccount={openAddAccount}
      onEditAccount={openEditAccount}
      onDeleteAccount={handleDeleteAccount}
    />
  );
}

function TradeHistoryPage() {
  const {
    trades,
    accounts,
    strategies,
    availableSymbols,
    currentAccount,
    filters,
    setFilters,
    currentPage,
    pageSize,
    totalTrades,
    setCurrentPage,
    setPageSize,
    sortField,
    sortDirection,
    handleSortChange,
    openTradeDetails,
    openAddTrade,
    handleExportCsv,
  } = useApp();

  return (
    <TradeHistory
      trades={trades}
      accounts={accounts}
      strategies={strategies}
      availableSymbols={availableSymbols}
      currentAccountId={currentAccount?.id || null}
      filters={filters}
      onFiltersChange={setFilters}
      onTradeClick={openTradeDetails}
      onAddTrade={openAddTrade}
      onExport={handleExportCsv}
      page={currentPage}
      pageSize={pageSize}
      total={totalTrades}
      onPageChange={setCurrentPage}
      onPageSizeChange={setPageSize}
      sortField={sortField}
      sortDirection={sortDirection}
      onSortChange={handleSortChange}
    />
  );
}

function AnalyticsPage() {
  const {
    filteredTrades,
    dashboardMetrics,
    equityCurve,
    dailyPnL,
    winLossDistribution,
    currentAccount,
  } = useApp();

  return (
    <Analytics
      trades={filteredTrades}
      metrics={dashboardMetrics}
      equityCurve={equityCurve}
      dailyPnL={dailyPnL}
      winLossDistribution={winLossDistribution}
      currentAccount={currentAccount}
    />
  );
}

function StrategiesPage() {
  const {
    strategies,
    tags,
    currentAccount,
    openAddStrategy,
    openEditStrategy,
    handleDeleteStrategy,
    openAddTag,
    openEditTag,
    handleDeleteTag,
  } = useApp();

  return (
    <Strategies
      strategies={strategies}
      tags={tags}
      currency={currentAccount?.currency || 'USD'}
      onAddStrategy={openAddStrategy}
      onEditStrategy={openEditStrategy}
      onDeleteStrategy={handleDeleteStrategy}
      onAddTag={openAddTag}
      onEditTag={openEditTag}
      onDeleteTag={handleDeleteTag}
    />
  );
}

function SettingsPage() {
  const {
    settings,
    isDemoData,
    handleSaveSettings,
    handleExportJson,
    handleResetDemo,
    handleClearTrades,
  } = useApp();

  return (
    <Settings
      settings={settings}
      isDemoData={isDemoData}
      onSave={handleSaveSettings}
      onExportJson={handleExportJson}
      onResetDemo={handleResetDemo}
      onClearTrades={handleClearTrades}
    />
  );
}

function TradeDetailsModal() {
  const {
    selectedTrade,
    closeTradeDetails,
    openEditTrade,
    handleDeleteTrade,
    handleDuplicateTrade,
    accounts,
    strategies,
    tags,
  } = useApp();

  if (!selectedTrade) return null;

  const account = accounts.find((a) => a.id === selectedTrade.accountId) || null;

  return (
    <TradeDetails
      trade={selectedTrade}
      account={account}
      strategies={strategies}
      tags={tags}
      onClose={closeTradeDetails}
      onEdit={openEditTrade}
      onDelete={handleDeleteTrade}
      onDuplicate={handleDuplicateTrade}
    />
  );
}

function TradeFormModal() {
  const {
    showTradeForm,
    closeTradeForm,
    editingTrade,
    currentAccount,
    handleTradeSubmit,
    accounts,
    strategies,
    tags,
    availableSymbols,
  } = useApp();

  if (!showTradeForm) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-bg-card rounded-xl border border-border-primary w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <AddEditTradeForm
          key={editingTrade?.id || 'new-trade'}
          initialData={editingTrade || undefined}
          defaultAccountId={currentAccount?.id}
          initialScreenshot={editingTrade?.screenshotUrls?.[0] || null}
          onSubmit={handleTradeSubmit}
          onCancel={closeTradeForm}
          accounts={accounts}
          strategies={strategies}
          availableTags={tags}
          availableSymbols={availableSymbols}
        />
      </div>
    </div>
  );
}

function AccountFormModal() {
  const { showAccountForm, closeAccountForm, editingAccount, handleAccountSubmit } = useApp();
  if (!showAccountForm) return null;

  const isEditing = !!editingAccount;

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const balance = Number(fd.get('balance')) || 0;
    const equityRaw = fd.get('equity');
    const equity = equityRaw !== null && equityRaw !== '' ? Number(equityRaw) : balance;

    handleAccountSubmit({
      name: String(fd.get('name') || '').trim(),
      broker: String(fd.get('broker') || '').trim(),
      currency: String(fd.get('currency') || 'USD'),
      balance,
      equity,
      leverage: Number(fd.get('leverage')) || 30,
      isActive: fd.get('isActive') === 'on',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-bg-card rounded-xl border border-border-primary w-full max-w-md max-h-[90vh] overflow-y-auto">
        <form onSubmit={onSubmit} className="space-y-5 p-6">
          <h2 className="text-xl font-bold text-text-primary">
            {isEditing ? 'Edit Trading Account' : 'Add Trading Account'}
          </h2>

          <div className="space-y-4">
            <Input
              label="Account Name *"
              name="name"
              defaultValue={editingAccount?.name || ''}
              placeholder="e.g. FTMO Challenge 100k"
              required
            />
            <Input
              label="Broker *"
              name="broker"
              defaultValue={editingAccount?.broker || ''}
              placeholder="e.g. IC Markets"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Currency"
                name="currency"
                defaultValue={editingAccount?.currency || 'USD'}
                options={[
                  { value: 'USD', label: 'USD' },
                  { value: 'EUR', label: 'EUR' },
                  { value: 'GBP', label: 'GBP' },
                  { value: 'JPY', label: 'JPY' },
                  { value: 'AUD', label: 'AUD' },
                  { value: 'USDT', label: 'USDT' },
                ]}
              />
              <Input
                label="Leverage (1:X)"
                name="leverage"
                type="number"
                min="1"
                defaultValue={editingAccount?.leverage ?? 30}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Balance *"
                name="balance"
                type="number"
                step="0.01"
                defaultValue={editingAccount?.balance ?? 10000}
                required
              />
              <Input
                label="Equity"
                name="equity"
                type="number"
                step="0.01"
                defaultValue={editingAccount?.equity ?? 10000}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={editingAccount?.isActive ?? true}
                className="h-4 w-4 accent-accent-primary"
              />
              Account is active
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-primary">
            <Button type="button" variant="outline" onClick={closeAccountForm}>
              Cancel
            </Button>
            <Button type="submit">{isEditing ? 'Update Account' : 'Create Account'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function StrategyFormModal() {
  const { showStrategyForm, closeStrategyForm, editingStrategy, handleStrategySubmit } = useApp();

  if (!showStrategyForm) return null;

  const isEditing = !!editingStrategy;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    handleStrategySubmit({
      name: String(formData.get('name') || '').trim(),
      description: String(formData.get('description') || '').trim(),
      color: String(formData.get('color') || '#10b981'),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-bg-card rounded-xl border border-border-primary w-full max-w-md max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <h2 className="text-xl font-bold text-text-primary">
            {isEditing ? 'Edit Strategy' : 'Add New Strategy'}
          </h2>

          <div className="space-y-4">
            <Input
              id="strategy-name"
              label="Name *"
              name="name"
              defaultValue={editingStrategy?.name || ''}
              placeholder="e.g. London Open Breakout"
              required
            />

            <div>
              <label
                htmlFor="strategy-description"
                className="block text-sm font-medium text-text-secondary mb-1.5"
              >
                Description
              </label>
              <textarea
                id="strategy-description"
                name="description"
                defaultValue={editingStrategy?.description || ''}
                className="w-full px-3 py-2 bg-bg-secondary border border-border-secondary text-text-primary placeholder-text-muted rounded-md focus:outline-none focus:ring-2 focus:ring-accent-primary/50 focus:border-accent-primary min-h-[80px] resize-y"
                placeholder="Rules, entry triggers, invalidation..."
              />
            </div>

            <div>
              <label
                htmlFor="strategy-color"
                className="block text-sm font-medium text-text-secondary mb-1.5"
              >
                Color
              </label>
              <input
                id="strategy-color"
                name="color"
                type="color"
                defaultValue={editingStrategy?.color || '#10b981'}
                className="w-full h-10 rounded-md border border-border-secondary bg-bg-secondary cursor-pointer"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-primary">
            <Button type="button" variant="outline" onClick={closeStrategyForm}>
              Cancel
            </Button>
            <Button type="submit">{isEditing ? 'Update Strategy' : 'Create Strategy'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TagFormModal() {
  const { showTagForm, closeTagForm, editingTag, handleTagSubmit } = useApp();
  if (!showTagForm) return null;

  const isEditing = !!editingTag;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    handleTagSubmit({
      name: String(fd.get('name') || '').trim(),
      color: String(fd.get('color') || '#3b82f6'),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-bg-card rounded-xl border border-border-primary w-full max-w-sm max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <h2 className="text-xl font-bold text-text-primary">
            {isEditing ? 'Edit Tag' : 'Add New Tag'}
          </h2>

          <div className="space-y-4">
            <Input
              id="tag-name"
              label="Tag Name *"
              name="name"
              defaultValue={editingTag?.name || ''}
              placeholder="e.g. A+ Setup, FOMO"
              required
            />
            <div>
              <label
                htmlFor="tag-color"
                className="block text-sm font-medium text-text-secondary mb-1.5"
              >
                Color
              </label>
              <input
                id="tag-color"
                name="color"
                type="color"
                defaultValue={editingTag?.color || '#3b82f6'}
                className="w-full h-10 rounded-md border border-border-secondary bg-bg-secondary cursor-pointer"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-primary">
            <Button type="button" variant="outline" onClick={closeTagForm}>
              Cancel
            </Button>
            <Button type="submit">{isEditing ? 'Update Tag' : 'Create Tag'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
        <TradeDetailsModal />
        <TradeFormModal />
        <AccountFormModal />
        <StrategyFormModal />
        <TagFormModal />
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
