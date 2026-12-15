import { useState, useMemo, useEffect, createContext, useContext, ReactNode } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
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
import { AuthPage } from '@/components/auth/AuthPage';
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
import {
  createDefaultSeedState,
  DEFAULT_SYMBOLS,
  INITIAL_STRATEGIES,
  INITIAL_TAGS,
} from '@/mocks/data';
import {
  calculateMetrics,
  computeStrategyStats,
  computeTagStats,
  DEFAULT_SETTINGS,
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
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  clearAllUserTrades,
  createAccountRecord,
  createStrategyRecord,
  createTagRecord,
  deleteAccountRecord,
  deleteStrategyRecord,
  deleteTagRecord,
  deleteTradeRecord,
  loadUserJournal,
  saveUserSettingsRecord,
  updateAccountRecord,
  updateStrategyRecord,
  updateTagRecord,
  upsertTradeRecord,
} from '@/lib/supabase-journal';
import { generateId } from '@/lib/utils';
import { Loader2, AlertCircle, X } from 'lucide-react';

interface AppContextType {
  currentAccount: Account | null;
  selectedAccountId: string | null;
  accounts: Account[];
  trades: Trade[];
  filteredTrades: Trade[];
  allTrades: Trade[];
  strategies: StrategyStats[];
  tags: Tag[];
  availableSymbols: string[];
  signedUrlMap: Record<string, string>;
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
  isSyncing: boolean;
  syncError: string | null;
  dashboardMetrics: DashboardMetrics;
  equityCurve: EquityPoint[];
  dailyPnL: DailyPnL[];
  winLossDistribution: WinLossDistribution[];
  userEmail: string;
  clearSyncError: () => void;
  setSelectedAccountId: (accountId: string | null) => void;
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
  handleTradeSubmit: (data: TradeFormSubmitPayload) => Promise<void>;
  handleDeleteTrade: (trade: Trade) => Promise<void>;
  handleDuplicateTrade: (trade: Trade) => Promise<void>;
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
  }) => Promise<void>;
  handleDeleteAccount: (account: Account) => Promise<void>;
  openAddStrategy: () => void;
  openEditStrategy: (strategy: Strategy) => void;
  closeStrategyForm: () => void;
  handleStrategySubmit: (data: { name: string; description: string; color: string }) => Promise<void>;
  handleDeleteStrategy: (strategy: Strategy) => Promise<void>;
  openAddTag: () => void;
  openEditTag: (tag: Tag) => void;
  closeTagForm: () => void;
  handleTagSubmit: (data: { name: string; color: string }) => Promise<void>;
  handleDeleteTag: (tag: Tag) => Promise<void>;
  handleSaveSettings: (settings: JournalSettings) => Promise<void>;
  handleExportCsv: () => void;
  handleExportJson: () => void;
  handleResetDemo: () => void;
  handleClearTrades: () => Promise<void>;
  handleSignOut?: () => Promise<void>;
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

function AppProvider({
  children,
  session,
}: {
  children: ReactNode;
  session: Session | null;
}) {
  const userId = session?.user?.id || null;
  const userEmail = session?.user?.email || DEFAULT_SETTINGS.email;

  const [journal, setJournal] = useState<JournalPersistedState>(() => {
    if (isSupabaseConfigured) {
      return {
        version: 1,
        currentAccountId: 'all',
        accounts: [],
        trades: [],
        strategies: [],
        tags: [],
        settings: { ...DEFAULT_SETTINGS, email: userEmail },
        isDemoData: false,
      };
    }
    return loadPersistedState() ?? createDefaultSeedState();
  });

  const [signedUrlMap, setSignedUrlMap] = useState<Record<string, string>>({});
  const [isSyncing, setIsSyncing] = useState<boolean>(Boolean(isSupabaseConfigured && userId));
  const [syncError, setSyncError] = useState<string | null>(null);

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

  // Persist to localStorage only in local/offline mode
  useEffect(() => {
    if (!isSupabaseConfigured) {
      savePersistedState(journal);
    }
  }, [journal]);

  // Load user data from Supabase when signed in
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;

    let cancelled = false;
    async function initUserJournal() {
      setIsSyncing(true);
      setSyncError(null);
      try {
        let loaded = await loadUserJournal(userId!, userEmail);

        // Provision a clean starter setup for brand-new users
        if (
          loaded.accounts.length === 0 &&
          loaded.strategies.length === 0 &&
          loaded.tags.length === 0 &&
          loaded.trades.length === 0
        ) {
          const starterAccount = await createAccountRecord(userId!, {
            name: 'Main MT5 Account',
            broker: 'IC Markets',
            currency: 'USD',
            balance: 10000,
            equity: 10000,
            leverage: 30,
            isActive: true,
          });
          const starterStrategies = await Promise.all(
            INITIAL_STRATEGIES.map((s) =>
              createStrategyRecord(userId!, {
                name: s.name,
                description: s.description,
                color: s.color,
              })
            )
          );
          const starterTags = await Promise.all(
            INITIAL_TAGS.map((t) =>
              createTagRecord(userId!, {
                name: t.name,
                color: t.color,
              })
            )
          );
          const fullName =
            (session?.user?.user_metadata?.full_name as string | undefined) || 'Trader';
          const initialSettings = {
            ...DEFAULT_SETTINGS,
            fullName,
            email: userEmail,
          };
          await saveUserSettingsRecord(userId!, initialSettings);

          loaded = {
            accounts: [starterAccount],
            strategies: starterStrategies,
            tags: starterTags,
            trades: [],
            settings: initialSettings,
            signedUrlMap: {},
          };
        }

        if (cancelled) return;
        const metadataName = (session?.user?.user_metadata?.full_name as string | undefined)?.trim();
        const syncedSettings =
          loaded.settings.fullName === 'Trader' && metadataName
            ? { ...loaded.settings, fullName: metadataName }
            : loaded.settings;
        setSignedUrlMap(loaded.signedUrlMap);
        setJournal({
          version: 1,
          currentAccountId: loaded.accounts.length > 1 ? 'all' : loaded.accounts[0]?.id ?? null,
          accounts: loaded.accounts,
          trades: loaded.trades,
          strategies: loaded.strategies,
          tags: loaded.tags,
          settings: syncedSettings,
          isDemoData: false,
        });
      } catch (err) {
        if (!cancelled) {
          setSyncError(err instanceof Error ? err.message : 'Failed to load journal from Supabase');
        }
      } finally {
        if (!cancelled) setIsSyncing(false);
      }
    }

    initUserJournal();
    return () => {
      cancelled = true;
    };
  }, [userId, userEmail, session?.user?.user_metadata?.full_name]);

  const selectedAccountId = journal.currentAccountId;
  const isAllAccounts = selectedAccountId === 'all' && journal.accounts.length > 0;

  const currentAccount = useMemo(() => {
    if (isAllAccounts) return null;
    return (
      journal.accounts.find((a) => a.id === selectedAccountId) ||
      journal.accounts[0] ||
      null
    );
  }, [journal.accounts, selectedAccountId, isAllAccounts]);

  const accountTrades = useMemo(() => {
    if (isAllAccounts || !currentAccount) return journal.trades;
    return journal.trades.filter((t) => t.accountId === currentAccount.id);
  }, [journal.trades, currentAccount, isAllAccounts]);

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

  const combinedBalance = useMemo(() => {
    if (currentAccount) return currentAccount.balance;
    return journal.accounts.reduce((sum, a) => sum + a.balance, 0);
  }, [currentAccount, journal.accounts]);

  const equityCurve = useMemo(() => {
    const startBal = Math.max(100, combinedBalance - dashboardMetrics.netPnL);
    return generateEquityCurve(filteredTrades, startBal);
  }, [filteredTrades, combinedBalance, dashboardMetrics.netPnL]);

  const dailyPnL = useMemo(() => generateDailyPnL(filteredTrades), [filteredTrades]);
  const winLossDistribution = useMemo(
    () => generateWinLossDistribution(filteredTrades),
    [filteredTrades]
  );

  const setSelectedAccountId = (accountId: string | null) => {
    setJournal((prev) => ({
      ...prev,
      currentAccountId: accountId,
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

  const handleTradeSubmit = async (data: TradeFormSubmitPayload) => {
    const account =
      journal.accounts.find((a) => a.id === data.accountId) ||
      currentAccount ||
      journal.accounts[0];
    const now = new Date();
    const entryTime = new Date(data.entryTime);
    const exitTime = data.exitTime ? new Date(data.exitTime) : null;
    setSyncError(null);

    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        const { trade: savedTrade, signedUrlMap: newUrls } = await upsertTradeRecord(userId, {
          id: editingTrade?.id,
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
          profitCurrency: account?.currency || editingTrade?.profitCurrency || 'USD',
          status: data.status,
          strategyId: data.strategyId || null,
          tags: data.tags || [],
          notes: data.notes || '',
          screenshotUrls: data.screenshotUrls,
        });

        setSignedUrlMap((prev) => ({ ...prev, ...newUrls }));
        setJournal((prev) => ({
          ...prev,
          currentAccountId:
            prev.currentAccountId === 'all' ? 'all' : savedTrade.accountId,
          trades: editingTrade
            ? prev.trades.map((t) => (t.id === editingTrade.id ? savedTrade : t))
            : [savedTrade, ...prev.trades],
        }));
      } else {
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
            currentAccountId:
              prev.currentAccountId === 'all' ? 'all' : newTrade.accountId,
            trades: [newTrade, ...prev.trades],
          }));
        }
      }

      if (entryTime.getTime() < dateRange.from.getTime()) {
        setDateRangeState((prev) => ({ ...prev, from: entryTime }));
      }
      if (entryTime.getTime() > dateRange.to.getTime()) {
        setDateRangeState((prev) => ({ ...prev, to: entryTime }));
      }

      setShowTradeForm(false);
      setEditingTrade(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to save trade');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteTrade = async (trade: Trade) => {
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        await deleteTradeRecord(trade);
      }
      setJournal((prev) => ({
        ...prev,
        trades: prev.trades.filter((t) => t.id !== trade.id),
      }));
      if (selectedTradeId === trade.id) {
        setSelectedTradeId(null);
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to delete trade');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDuplicateTrade = async (trade: Trade) => {
    const now = new Date();
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        const { trade: copy, signedUrlMap: newUrls } = await upsertTradeRecord(userId, {
          accountId: trade.accountId,
          symbol: trade.symbol,
          direction: trade.direction,
          entryPrice: trade.entryPrice,
          exitPrice: trade.exitPrice,
          volume: trade.volume,
          entryTime: now,
          exitTime: trade.status === 'closed' ? now : null,
          commission: trade.commission,
          swap: trade.swap,
          profit: trade.profit,
          profitCurrency: trade.profitCurrency,
          status: trade.status,
          strategyId: trade.strategyId,
          tags: trade.tags,
          notes: trade.notes,
          screenshotUrls: [],
        });
        setSignedUrlMap((prev) => ({ ...prev, ...newUrls }));
        setJournal((prev) => ({
          ...prev,
          trades: [copy, ...prev.trades],
        }));
        setSelectedTradeId(copy.id);
      } else {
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
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to duplicate trade');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAccountSubmit = async (data: {
    name: string;
    broker: string;
    currency: string;
    balance: number;
    equity: number;
    leverage: number;
    isActive: boolean;
  }) => {
    const now = new Date();
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        if (editingAccount) {
          const updated = await updateAccountRecord(editingAccount.id, {
            ...data,
            marginUsed: editingAccount.marginUsed,
          });
          setJournal((prev) => ({
            ...prev,
            accounts: prev.accounts.map((acc) => (acc.id === editingAccount.id ? updated : acc)),
          }));
        } else {
          const created = await createAccountRecord(userId, data);
          setJournal((prev) => ({
            ...prev,
            currentAccountId: prev.currentAccountId === 'all' ? 'all' : created.id,
            accounts: [...prev.accounts, created],
          }));
        }
      } else {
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
            currentAccountId: prev.currentAccountId === 'all' ? 'all' : newAccount.id,
            accounts: [...prev.accounts, newAccount],
          }));
        }
      }
      setShowAccountForm(false);
      setEditingAccount(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to save account');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteAccount = async (account: Account) => {
    if (journal.accounts.length <= 1) return;
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        await deleteAccountRecord(account.id);
      }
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
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to delete account');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleStrategySubmit = async (data: {
    name: string;
    description: string;
    color: string;
  }) => {
    const now = new Date();
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        if (editingStrategy) {
          const updated = await updateStrategyRecord(editingStrategy.id, data);
          setJournal((prev) => ({
            ...prev,
            strategies: prev.strategies.map((s) => (s.id === editingStrategy.id ? updated : s)),
          }));
        } else {
          const created = await createStrategyRecord(userId, data);
          setJournal((prev) => ({
            ...prev,
            strategies: [...prev.strategies, created],
          }));
        }
      } else {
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
      }
      setShowStrategyForm(false);
      setEditingStrategy(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to save strategy');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteStrategy = async (strategy: Strategy) => {
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        await deleteStrategyRecord(strategy.id);
      }
      setJournal((prev) => ({
        ...prev,
        strategies: prev.strategies.filter((s) => s.id !== strategy.id),
        trades: prev.trades.map((t) =>
          t.strategyId === strategy.id ? { ...t, strategyId: null } : t
        ),
      }));
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to delete strategy');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleTagSubmit = async (data: { name: string; color: string }) => {
    const now = new Date();
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        if (editingTag) {
          const updated = await updateTagRecord(editingTag.id, data);
          setJournal((prev) => ({
            ...prev,
            tags: prev.tags.map((t) => (t.id === editingTag.id ? updated : t)),
          }));
        } else {
          const created = await createTagRecord(userId, data);
          setJournal((prev) => ({
            ...prev,
            tags: [...prev.tags, created],
          }));
        }
      } else {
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
      }
      setShowTagForm(false);
      setEditingTag(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to save tag');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteTag = async (tag: Tag) => {
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        await deleteTagRecord(tag.id);
      }
      setJournal((prev) => ({
        ...prev,
        tags: prev.tags.filter((t) => t.id !== tag.id),
        trades: prev.trades.map((tr) => ({
          ...tr,
          tags: tr.tags.filter((id) => id !== tag.id),
        })),
      }));
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to delete tag');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveSettings = async (settings: JournalSettings) => {
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        await saveUserSettingsRecord(userId, settings);
        if (supabase && settings.fullName.trim()) {
          await supabase.auth.updateUser({
            data: { full_name: settings.fullName.trim() },
          });
        }
      }
      setJournal((prev) => ({ ...prev, settings }));
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setIsSyncing(false);
    }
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
    if (isSupabaseConfigured) return;
    setJournal(createDefaultSeedState());
    setDateRangeState(getDefaultDateRange());
    setFiltersState({ search: '' });
    setCurrentPage(1);
  };

  const handleClearTrades = async () => {
    setSyncError(null);
    try {
      if (isSupabaseConfigured && userId) {
        setIsSyncing(true);
        await clearAllUserTrades(userId);
      }
      setJournal((prev) => ({
        ...prev,
        trades: [],
        isDemoData: false,
      }));
      setSelectedTradeId(null);
      setCurrentPage(1);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to clear trades');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSignOut =
    isSupabaseConfigured && supabase
      ? async () => {
          await supabase!.auth.signOut();
        }
      : undefined;

  return (
    <AppContext.Provider
      value={{
        currentAccount,
        selectedAccountId,
        accounts: journal.accounts,
        trades: paginatedTrades,
        filteredTrades: sortedTrades,
        allTrades: journal.trades,
        strategies,
        tags,
        availableSymbols,
        signedUrlMap,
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
        isSyncing,
        syncError,
        dashboardMetrics,
        equityCurve,
        dailyPnL,
        winLossDistribution,
        userEmail,
        clearSyncError: () => setSyncError(null),
        setSelectedAccountId,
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
        handleSignOut,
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
    selectedAccountId,
    dateRange,
    filters,
    setSelectedAccountId,
    setDateRange,
    setFilters,
    openAddTrade,
    handleSignOut,
    settings,
    userEmail,
    isSyncing,
    syncError,
    clearSyncError,
  } = useApp();

  const handleAccountChange = (accountId: string) => {
    setSelectedAccountId(accountId || null);
  };

  return (
    <MainLayout
      currentPath={location.pathname}
      onNavigate={(path) => navigate(path)}
      accounts={accounts}
      strategies={strategies}
      availableSymbols={availableSymbols}
      currentAccount={currentAccount}
      selectedAccountId={selectedAccountId}
      onAccountChange={handleAccountChange}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
      filters={filters}
      onFiltersChange={setFilters}
      onAddTrade={openAddTrade}
      onSignOut={handleSignOut}
      userName={settings.fullName}
      userEmail={userEmail || settings.email}
      isSyncing={isSyncing}
    >
      {syncError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-accent-danger/10 border border-accent-danger/30 text-accent-danger text-sm"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            <span>{syncError}</span>
          </div>
          <button type="button" onClick={clearSyncError} aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {isSyncing && accounts.length === 0 ? (
        <div className="flex items-center justify-center py-24 text-text-secondary gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-accent-primary" />
          <span>Syncing your trading journal...</span>
        </div>
      ) : (
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/trades" element={<TradeHistoryPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/strategies" element={<StrategiesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      )}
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
    accounts,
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
      accounts={accounts}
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
    selectedAccountId,
    setSelectedAccountId,
    openAddAccount,
    openEditAccount,
    handleDeleteAccount,
  } = useApp();

  return (
    <TradingAccounts
      accounts={accounts}
      currentAccountId={currentAccount?.id || null}
      isAllAccounts={selectedAccountId === 'all'}
      onSelectAccount={(accountId) => setSelectedAccountId(accountId)}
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
    selectedAccountId,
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
      currentAccountId={selectedAccountId === 'all' ? 'all' : currentAccount?.id || null}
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
    strategies,
    dashboardMetrics,
    equityCurve,
    dailyPnL,
    winLossDistribution,
    currentAccount,
    accounts,
  } = useApp();

  const analyticsAccount = currentAccount || {
    balance: accounts.reduce((sum, a) => sum + a.balance, 0),
    currency: accounts[0]?.currency || 'USD',
  };

  return (
    <Analytics
      trades={filteredTrades}
      strategies={strategies}
      metrics={dashboardMetrics}
      equityCurve={equityCurve}
      dailyPnL={dailyPnL}
      winLossDistribution={winLossDistribution}
      currentAccount={analyticsAccount}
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
    signedUrlMap,
  } = useApp();

  if (!selectedTrade) return null;

  const account = accounts.find((a) => a.id === selectedTrade.accountId) || null;

  return (
    <TradeDetails
      trade={selectedTrade}
      account={account}
      strategies={strategies}
      tags={tags}
      signedUrlMap={signedUrlMap}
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
    signedUrlMap,
    isSyncing,
  } = useApp();

  if (!showTradeForm) return null;

  const rawScreenshot = editingTrade?.screenshotUrls?.[0] || null;
  const previewScreenshot = rawScreenshot ? signedUrlMap[rawScreenshot] || rawScreenshot : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-bg-card rounded-xl border border-border-secondary w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <AddEditTradeForm
          key={editingTrade?.id || 'new-trade'}
          initialData={editingTrade || undefined}
          defaultAccountId={currentAccount?.id || accounts[0]?.id}
          initialScreenshot={rawScreenshot}
          initialScreenshotPreview={previewScreenshot}
          onSubmit={handleTradeSubmit}
          onCancel={closeTradeForm}
          isLoading={isSyncing}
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
  const { showAccountForm, closeAccountForm, editingAccount, handleAccountSubmit, isSyncing } =
    useApp();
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-bg-card rounded-xl border border-border-secondary w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <form onSubmit={onSubmit} className="overflow-hidden">
          <div className="px-6 py-4 border-b border-border-primary flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-text-primary">
                {isEditing ? 'Edit Trading Account' : 'Add Trading Account'}
              </h2>
              <p className="text-xs text-text-secondary mt-0.5">
                Connect an MT5 account workspace to track independently or via All Accounts
              </p>
            </div>
            <button
              type="button"
              onClick={closeAccountForm}
              aria-label="Close modal"
              className="p-1.5 rounded-lg text-text-secondary hover:bg-bg-secondary hover:text-text-primary transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 space-y-4">
            <Input
              label="Account Name *"
              name="name"
              defaultValue={editingAccount?.name || ''}
              placeholder="e.g. IC Markets Raw Live"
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
                className="font-mono tabular-nums"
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
                className="font-mono tabular-nums"
                required
              />
              <Input
                label="Equity"
                name="equity"
                type="number"
                step="0.01"
                defaultValue={editingAccount?.equity ?? 10000}
                className="font-mono tabular-nums"
              />
            </div>
            <label className="flex items-center justify-between p-3 rounded-lg bg-bg-secondary border border-border-primary text-xs text-text-primary cursor-pointer">
              <span>Active Account — Included in All Accounts aggregation</span>
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={editingAccount?.isActive ?? true}
                className="h-4 w-4 accent-accent-primary"
              />
            </label>
          </div>

          <div className="px-6 py-4 bg-bg-secondary flex justify-end gap-2.5 border-t border-border-primary">
            <Button type="button" variant="outline" onClick={closeAccountForm}>
              Cancel
            </Button>
            <Button type="submit" loading={isSyncing}>
              {isEditing ? 'Update Account' : 'Create Account'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function StrategyFormModal() {
  const { showStrategyForm, closeStrategyForm, editingStrategy, handleStrategySubmit, isSyncing } =
    useApp();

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-bg-card rounded-xl border border-border-secondary w-full max-w-md max-h-[90vh] overflow-y-auto">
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
            <Button type="submit" loading={isSyncing}>
              {isEditing ? 'Update Strategy' : 'Create Strategy'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TagFormModal() {
  const { showTagForm, closeTagForm, editingTag, handleTagSubmit, isSyncing } = useApp();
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-bg-card rounded-xl border border-border-secondary w-full max-w-sm max-h-[90vh] overflow-y-auto">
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
            <Button type="submit" loading={isSyncing}>
              {isEditing ? 'Update Tag' : 'Create Tag'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center text-text-secondary gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-accent-primary" />
        <span>Checking session...</span>
      </div>
    );
  }

  if (isSupabaseConfigured && !session) {
    return <AuthPage />;
  }

  return (
    <BrowserRouter>
      <AppProvider key={session?.user?.id || 'local'} session={session}>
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
