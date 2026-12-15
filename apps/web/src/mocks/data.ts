import {
  Account,
  Trade,
  Strategy,
  Tag,
  DashboardMetrics,
  EquityPoint,
  DailyPnL,
  WinLossDistribution,
} from '@/types';
import {
  calculateMetrics,
  calculateTradeProfit,
  computeStrategyStats,
  computeTagStats,
  generateDailyPnL,
  generateEquityCurve,
  generateWinLossDistribution,
  JournalPersistedState,
  DEFAULT_SETTINGS,
} from '@/lib/journal-store';

export const DEFAULT_SYMBOLS = [
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'AUDUSD',
  'USDCAD',
  'XAUUSD',
  'BTCUSD',
  'ETHUSD',
];

const SYMBOL_SPECS: Record<string, { basePrice: number; decimals: number; movePct: number }> = {
  EURUSD: { basePrice: 1.0845, decimals: 5, movePct: 0.0045 },
  GBPUSD: { basePrice: 1.2715, decimals: 5, movePct: 0.0055 },
  USDJPY: { basePrice: 151.4, decimals: 3, movePct: 0.005 },
  AUDUSD: { basePrice: 0.654, decimals: 5, movePct: 0.005 },
  USDCAD: { basePrice: 1.384, decimals: 5, movePct: 0.0045 },
  XAUUSD: { basePrice: 2645.0, decimals: 2, movePct: 0.008 },
  BTCUSD: { basePrice: 91500.0, decimals: 2, movePct: 0.025 },
  ETHUSD: { basePrice: 3180.0, decimals: 2, movePct: 0.03 },
};

export const INITIAL_STRATEGIES = [
  {
    id: 'strat-1',
    name: 'Trend Following',
    color: '#10b981',
    description: 'Follow major trends on H4/D1 timeframes',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
  },
  {
    id: 'strat-2',
    name: 'Breakout',
    color: '#3b82f6',
    description: 'Trade breakouts of key support/resistance levels',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
  },
  {
    id: 'strat-3',
    name: 'Mean Reversion',
    color: '#f59e0b',
    description: 'Trade reversals from overbought/oversold conditions',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
  },
  {
    id: 'strat-4',
    name: 'Scalping',
    color: '#ef4444',
    description: 'Quick trades on M5/M15 timeframes',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
  },
];

let STRATEGIES_MUTABLE = [...INITIAL_STRATEGIES];

export const INITIAL_TAGS = [
  { id: 'tag-1', name: 'High Conviction', color: '#10b981', createdAt: new Date('2025-01-01T00:00:00Z') },
  { id: 'tag-2', name: 'News Event', color: '#3b82f6', createdAt: new Date('2025-01-01T00:00:00Z') },
  { id: 'tag-3', name: 'Risk Off', color: '#ef4444', createdAt: new Date('2025-01-01T00:00:00Z') },
  { id: 'tag-4', name: 'London Session', color: '#f59e0b', createdAt: new Date('2025-01-01T00:00:00Z') },
  { id: 'tag-5', name: 'Partial Close', color: '#06b6d4', createdAt: new Date('2025-01-01T00:00:00Z') },
];

export const INITIAL_ACCOUNTS: Account[] = [
  {
    id: 'acc-1',
    name: 'Main Account',
    broker: 'IC Markets',
    currency: 'USD',
    balance: 52847.32,
    equity: 53120.45,
    marginUsed: 2150.0,
    marginFree: 50970.45,
    leverage: 30,
    isActive: true,
    createdAt: new Date('2025-01-15T00:00:00Z'),
    updatedAt: new Date(),
  },
  {
    id: 'acc-2',
    name: 'Swing Account',
    broker: 'Pepperstone',
    currency: 'USD',
    balance: 15420.18,
    equity: 15420.18,
    marginUsed: 0,
    marginFree: 15420.18,
    leverage: 30,
    isActive: true,
    createdAt: new Date('2025-03-20T00:00:00Z'),
    updatedAt: new Date(),
  },
  {
    id: 'acc-3',
    name: 'Crypto Account',
    broker: 'Binance',
    currency: 'USDT',
    balance: 8750.0,
    equity: 8920.5,
    marginUsed: 1200.0,
    marginFree: 7720.5,
    leverage: 10,
    isActive: false,
    createdAt: new Date('2025-06-10T00:00:00Z'),
    updatedAt: new Date(),
  },
];

// Deterministic PRNG so sample data is consistent and realistic across reloads
function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const SAMPLE_NOTES = [
  'Clean H4 pullback to dynamic EMA support with bullish engulfing.',
  'Liquidity sweep below Asian low followed by strong displacement.',
  'Entered on breakout retest; trailed stop below prior swing.',
  'Cut early before high-impact CPI release.',
  'Followed checklist; slightly wide stop on volatility.',
  '',
  '',
];

export function generateSampleTrades(count = 64): Trade[] {
  const rand = createSeededRandom(20261215);
  const trades: Trade[] = [];
  const now = Date.now();
  const ninetyDaysMs = 88 * 24 * 60 * 60 * 1000;

  for (let i = 0; i < count; i++) {
    const account = INITIAL_ACCOUNTS[i % 10 < 6 ? 0 : i % 10 < 9 ? 1 : 2];
    const symbolPool =
      account.id === 'acc-3'
        ? ['BTCUSD', 'ETHUSD']
        : ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'XAUUSD'];
    const symbol = symbolPool[Math.floor(rand() * symbolPool.length)];
    const spec = SYMBOL_SPECS[symbol] || SYMBOL_SPECS.EURUSD;
    const direction: 'long' | 'short' = rand() > 0.45 ? 'long' : 'short';

    const entryPriceRaw = spec.basePrice * (1 + (rand() - 0.5) * 0.03);
    const entryPrice = Number(entryPriceRaw.toFixed(spec.decimals));

    const volume =
      account.id === 'acc-3'
        ? Number((0.05 + rand() * 0.35).toFixed(2))
        : Number((0.1 + rand() * 0.9).toFixed(2));

    // Spread trades across the last 88 days (more recent trades near the end)
    const offsetMs = Math.floor(rand() * ninetyDaysMs);
    const entryTime = new Date(now - offsetMs);

    const isClosed = i > 3; // Keep a few recent open trades
    const holdHours = 0.5 + rand() * 28;
    const exitTime = isClosed
      ? new Date(Math.min(now - 60000, entryTime.getTime() + holdHours * 3600000))
      : null;

    // Slight positive edge (~58% win rate) so equity path looks realistic
    const isWin = rand() < 0.58;
    const pctMove = (0.2 + rand() * 0.85) * spec.movePct;
    const signedMove = (isWin ? 1 : -1) * (direction === 'long' ? 1 : -1) * pctMove;
    const exitPrice = isClosed
      ? Number((entryPrice * (1 + signedMove)).toFixed(spec.decimals))
      : null;

    const commission = Number((volume * 7).toFixed(2));
    const swap = isClosed && holdHours > 24 ? Number(((rand() - 0.6) * 8).toFixed(2)) : 0;

    const profit = isClosed
      ? calculateTradeProfit({
          symbol,
          direction,
          entryPrice,
          exitPrice,
          volume,
          commission,
          swap,
        })
      : null;

    const strategyId =
      rand() > 0.12 ? INITIAL_STRATEGIES[Math.floor(rand() * INITIAL_STRATEGIES.length)].id : null;
    const selectedTags = INITIAL_TAGS.filter(() => rand() > 0.72).map((t) => t.id);
    const notes = SAMPLE_NOTES[Math.floor(rand() * SAMPLE_NOTES.length)];

    trades.push({
      id: `trd-${String(count - i).padStart(4, '0')}`,
      accountId: account.id,
      symbol,
      direction,
      entryPrice,
      exitPrice,
      volume,
      entryTime,
      exitTime,
      commission,
      swap,
      profit,
      profitCurrency: account.currency,
      status: isClosed ? 'closed' : 'open',
      strategyId,
      tags: selectedTags,
      notes,
      screenshotUrls: [],
      createdAt: entryTime,
      updatedAt: exitTime || entryTime,
    });
  }

  return trades.sort((a, b) => b.entryTime.getTime() - a.entryTime.getTime());
}

export function createDefaultSeedState(): JournalPersistedState {
  return {
    version: 1,
    currentAccountId: INITIAL_ACCOUNTS[0].id,
    accounts: INITIAL_ACCOUNTS.map((a) => ({ ...a })),
    trades: generateSampleTrades(64),
    strategies: INITIAL_STRATEGIES.map((s) => ({ ...s })),
    tags: INITIAL_TAGS.map((t) => ({ ...t })),
    settings: { ...DEFAULT_SETTINGS },
    isDemoData: true,
  };
}

export let ALL_TRADES = generateSampleTrades(64);

export function addTrade(trade: Trade): void {
  ALL_TRADES.unshift(trade);
}

export function getAccounts(): Account[] {
  return INITIAL_ACCOUNTS;
}

export function getAccountById(id: string): Account | undefined {
  return INITIAL_ACCOUNTS.find((a) => a.id === id);
}

export function getTrades(filters?: {
  accountId?: string;
  status?: 'open' | 'closed' | 'cancelled';
  limit?: number;
  offset?: number;
}): Trade[] {
  let filtered = [...ALL_TRADES];
  if (filters?.accountId) {
    filtered = filtered.filter((t) => t.accountId === filters.accountId);
  }
  if (filters?.status) {
    filtered = filtered.filter((t) => t.status === filters.status);
  }
  filtered.sort((a, b) => b.entryTime.getTime() - a.entryTime.getTime());
  if (filters?.offset) {
    filtered = filtered.slice(filters.offset);
  }
  if (filters?.limit) {
    filtered = filtered.slice(0, filters.limit);
  }
  return filtered;
}

export function getTradeById(id: string): Trade | undefined {
  return ALL_TRADES.find((t) => t.id === id);
}

export function getDashboardMetrics(accountId?: string): DashboardMetrics {
  const trades = accountId ? ALL_TRADES.filter((t) => t.accountId === accountId) : ALL_TRADES;
  return calculateMetrics(trades);
}

export function getEquityCurve(accountId?: string): EquityPoint[] {
  const trades = accountId ? ALL_TRADES.filter((t) => t.accountId === accountId) : ALL_TRADES;
  const account = accountId ? getAccountById(accountId) : undefined;
  return generateEquityCurve(trades, account ? account.balance - calculateMetrics(trades).netPnL : 50000);
}

export function getDailyPnL(accountId?: string): DailyPnL[] {
  const trades = accountId ? ALL_TRADES.filter((t) => t.accountId === accountId) : ALL_TRADES;
  return generateDailyPnL(trades);
}

export function getWinLossDistribution(accountId?: string): WinLossDistribution[] {
  const trades = accountId ? ALL_TRADES.filter((t) => t.accountId === accountId) : ALL_TRADES;
  return generateWinLossDistribution(trades);
}

export function getStrategies(): Strategy[] {
  return computeStrategyStats(STRATEGIES_MUTABLE, ALL_TRADES);
}

export function addStrategy(
  strategy: Omit<Strategy, 'tradeCount' | 'totalProfit' | 'winRate' | 'createdAt' | 'updatedAt'>
): Strategy {
  const newStrategy: Strategy = {
    ...strategy,
    tradeCount: 0,
    totalProfit: 0,
    winRate: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  STRATEGIES_MUTABLE.push(newStrategy);
  return newStrategy;
}

export function getTags(): Tag[] {
  return computeTagStats(INITIAL_TAGS, ALL_TRADES);
}

export function getRecentTrades(limit = 10, accountId?: string): Trade[] {
  const trades = accountId ? ALL_TRADES.filter((t) => t.accountId === accountId) : ALL_TRADES;
  return trades.slice(0, limit);
}

export const MOCK_DATA_LABEL = 'LOCAL JOURNAL — Saved in browser storage';
