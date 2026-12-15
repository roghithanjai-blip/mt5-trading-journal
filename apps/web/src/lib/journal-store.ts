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

export interface JournalSettings {
  fullName: string;
  email: string;
  timezone: string;
  baseCurrency: string;
  tradingName: string;
  defaultVolume: string;
  defaultRisk: string;
  commissionPerLot: string;
  autoCalculatePnl: boolean;
  confirmCloseTrades: boolean;
}

export interface StrategyStats extends Strategy {
  avgWin: number;
  avgLoss: number;
  profitFactor: number | null;
  expectancy: number;
}

export interface MonthlyPerformanceItem {
  month: string;
  sortKey: string;
  pnl: number;
  trades: number;
  winRate: number;
}

export interface BreakdownItem {
  key: string;
  label: string;
  color?: string;
  trades: number;
  winRate: number;
  netPnL: number;
}

export interface ExtendedAnalytics {
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  expectancy: number;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  maxDrawdown: number;
  maxDrawdownPct: number;
  avgWin: number;
  avgLoss: number;
  largestWin: number;
  largestLoss: number;
  avgTrade: number;
  winStreak: number;
  lossStreak: number;
  currentLossStreak: number;
  totalFees: number;
  recoveryFactor: number | null;
  payoffRatio: number | null;
  kellyPct: number | null;
  avgWinHoldingMs: number | null;
  avgLossHoldingMs: number | null;
  bestHour: { label: string; pnl: number } | null;
  worstHour: { label: string; pnl: number } | null;
  bestDay: { label: string; pnl: number } | null;
  worstDay: { label: string; pnl: number } | null;
  monthlyPerformance: MonthlyPerformanceItem[];
  symbolBreakdown: BreakdownItem[];
}

export interface JournalPersistedState {
  version: number;
  currentAccountId: string | null;
  accounts: Account[];
  trades: Trade[];
  strategies: Omit<Strategy, 'tradeCount' | 'totalProfit' | 'winRate'>[];
  tags: Omit<Tag, 'tradeCount'>[];
  settings: JournalSettings;
  isDemoData: boolean;
}

export const STORAGE_KEY = 'mt5_trading_journal_mvp_v1';

export const DEFAULT_SETTINGS: JournalSettings = {
  fullName: 'Trader',
  email: 'trader@mt5journal.local',
  timezone: 'UTC',
  baseCurrency: 'USD',
  tradingName: 'My Trading Journal',
  defaultVolume: '0.10',
  defaultRisk: '1.0',
  commissionPerLot: '7.00',
  autoCalculatePnl: true,
  confirmCloseTrades: false,
};

/**
 * Contract multiplier by instrument symbol for estimating P&L when not explicitly entered.
 */
export function getContractMultiplier(symbol: string): number {
  const upper = symbol.trim().toUpperCase();
  if (upper.includes('BTC') || upper.includes('ETH') || upper.includes('SOL')) {
    return 1;
  }
  if (upper.startsWith('XAU') || upper.startsWith('XAG')) {
    return 100;
  }
  if (upper.includes('JPY')) {
    return 1000;
  }
  if (upper.startsWith('US30') || upper.startsWith('NAS') || upper.startsWith('SPX')) {
    return 1;
  }
  return 100000;
}

/**
 * Estimates net trade profit in account currency from entry/exit prices, volume, fees.
 */
export function calculateTradeProfit(params: {
  symbol: string;
  direction: 'long' | 'short';
  entryPrice: number;
  exitPrice: number | null | undefined;
  volume: number;
  commission: number;
  swap: number;
}): number | null {
  if (params.exitPrice === null || params.exitPrice === undefined || Number.isNaN(params.exitPrice)) {
    return null;
  }
  const priceDiff =
    params.direction === 'long'
      ? params.exitPrice - params.entryPrice
      : params.entryPrice - params.exitPrice;
  const multiplier = getContractMultiplier(params.symbol);
  const raw = priceDiff * params.volume * multiplier - params.commission + params.swap;
  return Number(raw.toFixed(2));
}

export function getClosedTradesSorted(trades: Trade[]): Trade[] {
  return trades
    .filter((t) => t.status === 'closed' && t.profit !== null && !Number.isNaN(t.profit))
    .slice()
    .sort((a, b) => {
      const aTime = (a.exitTime ?? a.entryTime).getTime();
      const bTime = (b.exitTime ?? b.entryTime).getTime();
      return aTime - bTime;
    });
}

export function calculateMetrics(trades: Trade[]): DashboardMetrics {
  const closedTrades = getClosedTradesSorted(trades);
  const winningTrades = closedTrades.filter((t) => (t.profit ?? 0) > 0);
  const losingTrades = closedTrades.filter((t) => (t.profit ?? 0) < 0);

  const totalTrades = closedTrades.length;
  const winRate = totalTrades > 0 ? (winningTrades.length / totalTrades) * 100 : 0;
  const netPnL = closedTrades.reduce((sum, t) => sum + (t.profit ?? 0), 0);
  const grossProfit = winningTrades.reduce((sum, t) => sum + (t.profit ?? 0), 0);
  const grossLoss = Math.abs(losingTrades.reduce((sum, t) => sum + (t.profit ?? 0), 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.99 : null;
  const avgWin = winningTrades.length > 0 ? grossProfit / winningTrades.length : 0;
  const avgLoss = losingTrades.length > 0 ? grossLoss / losingTrades.length : 0;
  const expectancy = totalTrades > 0 ? netPnL / totalTrades : 0;

  let peak = 0;
  let maxDrawdown = 0;
  let runningPnL = 0;
  for (const t of closedTrades) {
    runningPnL += t.profit ?? 0;
    if (runningPnL > peak) peak = runningPnL;
    const dd = peak - runningPnL;
    if (dd > maxDrawdown) maxDrawdown = dd;
  }

  let sharpeRatio: number | null = null;
  if (closedTrades.length >= 2) {
    const profits = closedTrades.map((t) => t.profit ?? 0);
    const mean = netPnL / profits.length;
    const variance =
      profits.reduce((acc, p) => acc + Math.pow(p - mean, 2), 0) / (profits.length - 1);
    const stdDev = Math.sqrt(variance);
    if (stdDev > 0) {
      sharpeRatio = Number(((mean / stdDev) * Math.sqrt(profits.length)).toFixed(2));
    }
  }

  return {
    netPnL: Number(netPnL.toFixed(2)),
    winRate: Number(winRate.toFixed(2)),
    totalTrades,
    profitFactor: profitFactor !== null ? Number(profitFactor.toFixed(2)) : null,
    avgWin: Number(avgWin.toFixed(2)),
    avgLoss: Number(avgLoss.toFixed(2)),
    maxDrawdown: Number(maxDrawdown.toFixed(2)),
    sharpeRatio,
    expectancy: Number(expectancy.toFixed(2)),
  };
}

export function generateEquityCurve(trades: Trade[], startingBalance = 10000): EquityPoint[] {
  const closedTrades = getClosedTradesSorted(trades);
  if (closedTrades.length === 0) return [];

  const points: EquityPoint[] = [];
  let equity = startingBalance;
  let peak = equity;

  for (const t of closedTrades) {
    equity += t.profit ?? 0;
    if (equity > peak) peak = equity;
    const drawdown = peak - equity;
    points.push({
      date: t.exitTime || t.entryTime,
      equity: Number(equity.toFixed(2)),
      balance: Number(equity.toFixed(2)),
      drawdown: Number(drawdown.toFixed(2)),
    });
  }

  return points;
}

export function generateDailyPnL(trades: Trade[]): DailyPnL[] {
  const dailyMap = new Map<string, { pnl: number; trades: number }>();

  for (const t of getClosedTradesSorted(trades)) {
    const dt = t.exitTime || t.entryTime;
    const key = dt.toISOString().split('T')[0];
    const existing = dailyMap.get(key) || { pnl: 0, trades: 0 };
    existing.pnl += t.profit ?? 0;
    existing.trades += 1;
    dailyMap.set(key, existing);
  }

  return Array.from(dailyMap.entries())
    .map(([date, data]) => ({
      date: new Date(`${date}T00:00:00.000Z`),
      pnl: Number(data.pnl.toFixed(2)),
      trades: data.trades,
    }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

export function generateWinLossDistribution(trades: Trade[]): WinLossDistribution[] {
  const closedTrades = getClosedTradesSorted(trades);
  const ranges = [
    { min: -Infinity, max: -500, label: '< -$500' },
    { min: -500, max: -200, label: '-$500 to -$200' },
    { min: -200, max: -100, label: '-$200 to -$100' },
    { min: -100, max: -50, label: '-$100 to -$50' },
    { min: -50, max: 0, label: '-$50 to $0' },
    { min: 0, max: 50, label: '$0 to $50' },
    { min: 50, max: 100, label: '$50 to $100' },
    { min: 100, max: 200, label: '$100 to $200' },
    { min: 200, max: 500, label: '$200 to $500' },
    { min: 500, max: Infinity, label: '> $500' },
  ];

  return ranges.map((r) => {
    const count = closedTrades.filter((t) => {
      const p = t.profit ?? 0;
      return p >= r.min && p < r.max;
    }).length;
    return {
      range: r.label,
      count,
      percentage: closedTrades.length > 0 ? Number(((count / closedTrades.length) * 100).toFixed(1)) : 0,
    };
  });
}

export function computeStrategyStats(
  strategies: Omit<Strategy, 'tradeCount' | 'totalProfit' | 'winRate'>[],
  trades: Trade[]
): StrategyStats[] {
  return strategies.map((s) => {
    const allStratTrades = trades.filter((t) => t.strategyId === s.id);
    const closedStratTrades = getClosedTradesSorted(allStratTrades);
    const wins = closedStratTrades.filter((t) => (t.profit ?? 0) > 0);
    const losses = closedStratTrades.filter((t) => (t.profit ?? 0) < 0);
    const grossProfit = wins.reduce((sum, t) => sum + (t.profit ?? 0), 0);
    const grossLoss = Math.abs(losses.reduce((sum, t) => sum + (t.profit ?? 0), 0));
    const totalProfit = closedStratTrades.reduce((sum, t) => sum + (t.profit ?? 0), 0);
    const winRate =
      closedStratTrades.length > 0 ? (wins.length / closedStratTrades.length) * 100 : 0;

    return {
      ...s,
      tradeCount: allStratTrades.length,
      totalProfit: Number(totalProfit.toFixed(2)),
      winRate: Number(winRate.toFixed(2)),
      avgWin: wins.length > 0 ? Number((grossProfit / wins.length).toFixed(2)) : 0,
      avgLoss: losses.length > 0 ? Number((grossLoss / losses.length).toFixed(2)) : 0,
      profitFactor:
        grossLoss > 0 ? Number((grossProfit / grossLoss).toFixed(2)) : grossProfit > 0 ? 99.99 : null,
      expectancy:
        closedStratTrades.length > 0
          ? Number((totalProfit / closedStratTrades.length).toFixed(2))
          : 0,
    };
  });
}

export function computeTagStats(
  tags: Omit<Tag, 'tradeCount'>[],
  trades: Trade[]
): Tag[] {
  return tags.map((tag) => ({
    ...tag,
    tradeCount: trades.filter((tr) => tr.tags.includes(tag.id)).length,
  }));
}

export function calculateExtendedAnalytics(
  trades: Trade[],
  startingBalance = 10000
): ExtendedAnalytics {
  const base = calculateMetrics(trades);
  const closedTrades = getClosedTradesSorted(trades);
  const wins = closedTrades.filter((t) => (t.profit ?? 0) > 0);
  const losses = closedTrades.filter((t) => (t.profit ?? 0) < 0);

  const grossProfit = Number(wins.reduce((s, t) => s + (t.profit ?? 0), 0).toFixed(2));
  const grossLossAbs = Math.abs(losses.reduce((s, t) => s + (t.profit ?? 0), 0));
  const grossLoss = Number((-grossLossAbs).toFixed(2));
  const largestWin =
    wins.length > 0 ? Number(Math.max(...wins.map((t) => t.profit ?? 0)).toFixed(2)) : 0;
  const largestLoss =
    losses.length > 0 ? Number(Math.min(...losses.map((t) => t.profit ?? 0)).toFixed(2)) : 0;
  const totalFees = Number(
    trades.reduce((s, t) => s + t.commission - t.swap, 0).toFixed(2)
  );

  // Streaks & drawdown %
  let winStreak = 0;
  let lossStreak = 0;
  let curWin = 0;
  let curLoss = 0;
  let equity = startingBalance;
  let peak = startingBalance;
  let maxDrawdownPct = 0;

  for (const t of closedTrades) {
    const p = t.profit ?? 0;
    if (p > 0) {
      curWin += 1;
      curLoss = 0;
      if (curWin > winStreak) winStreak = curWin;
    } else if (p < 0) {
      curLoss += 1;
      curWin = 0;
      if (curLoss > lossStreak) lossStreak = curLoss;
    }

    equity += p;
    if (equity > peak) peak = equity;
    if (peak > 0) {
      const ddPct = ((peak - equity) / peak) * 100;
      if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;
    }
  }

  // Sortino ratio (downside deviation)
  let sortinoRatio: number | null = null;
  if (closedTrades.length >= 2) {
    const profits = closedTrades.map((t) => t.profit ?? 0);
    const mean = base.netPnL / profits.length;
    const downsideSquares = profits.map((p) => (p < 0 ? p * p : 0));
    const downsideDev = Math.sqrt(
      downsideSquares.reduce((a, b) => a + b, 0) / profits.length
    );
    if (downsideDev > 0) {
      sortinoRatio = Number(((mean / downsideDev) * Math.sqrt(profits.length)).toFixed(2));
    }
  }

  const payoffRatio = base.avgLoss > 0 ? Number((base.avgWin / base.avgLoss).toFixed(2)) : null;
  const recoveryFactor =
    base.maxDrawdown > 0 ? Number((base.netPnL / base.maxDrawdown).toFixed(2)) : null;

  let kellyPct: number | null = null;
  if (payoffRatio && payoffRatio > 0 && closedTrades.length > 0) {
    const winProb = base.winRate / 100;
    const kelly = (winProb - (1 - winProb) / payoffRatio) * 100;
    kellyPct = Number(Math.max(0, kelly).toFixed(1));
  }

  // Average holding duration
  const avgDuration = (list: Trade[]): number | null => {
    const valid = list.filter((t) => t.exitTime && t.exitTime.getTime() >= t.entryTime.getTime());
    if (valid.length === 0) return null;
    const totalMs = valid.reduce(
      (sum, t) => sum + (t.exitTime!.getTime() - t.entryTime.getTime()),
      0
    );
    return totalMs / valid.length;
  };

  // Monthly breakdown
  const monthMap = new Map<string, { label: string; pnl: number; trades: number; wins: number }>();
  const hourMap = new Map<number, number>();
  const dayMap = new Map<number, number>();
  const symbolMap = new Map<string, { trades: number; wins: number; netPnL: number }>();

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  for (const t of closedTrades) {
    const dt = t.exitTime || t.entryTime;
    const sortKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    const m = monthMap.get(sortKey) || { label, pnl: 0, trades: 0, wins: 0 };
    const p = t.profit ?? 0;
    m.pnl += p;
    m.trades += 1;
    if (p > 0) m.wins += 1;
    monthMap.set(sortKey, m);

    const hr = t.entryTime.getUTCHours();
    hourMap.set(hr, (hourMap.get(hr) ?? 0) + p);

    const dow = t.entryTime.getUTCDay();
    dayMap.set(dow, (dayMap.get(dow) ?? 0) + p);

    const sym = symbolMap.get(t.symbol) || { trades: 0, wins: 0, netPnL: 0 };
    sym.trades += 1;
    if (p > 0) sym.wins += 1;
    sym.netPnL += p;
    symbolMap.set(t.symbol, sym);
  }

  const monthlyPerformance: MonthlyPerformanceItem[] = Array.from(monthMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 6)
    .map(([sortKey, item]) => ({
      sortKey,
      month: item.label,
      pnl: Number(item.pnl.toFixed(2)),
      trades: item.trades,
      winRate: item.trades > 0 ? Number(((item.wins / item.trades) * 100).toFixed(1)) : 0,
    }));

  const hourEntries = Array.from(hourMap.entries()).sort((a, b) => b[1] - a[1]);
  const formatHour = (h: number) =>
    `${String(h).padStart(2, '0')}:00-${String((h + 1) % 24).padStart(2, '0')}:00 UTC`;

  const bestHour =
    hourEntries.length > 0
      ? { label: formatHour(hourEntries[0][0]), pnl: Number(hourEntries[0][1].toFixed(2)) }
      : null;
  const worstHour =
    hourEntries.length > 0
      ? {
          label: formatHour(hourEntries[hourEntries.length - 1][0]),
          pnl: Number(hourEntries[hourEntries.length - 1][1].toFixed(2)),
        }
      : null;

  const dayEntries = Array.from(dayMap.entries()).sort((a, b) => b[1] - a[1]);
  const bestDay =
    dayEntries.length > 0
      ? { label: dayNames[dayEntries[0][0]], pnl: Number(dayEntries[0][1].toFixed(2)) }
      : null;
  const worstDay =
    dayEntries.length > 0
      ? {
          label: dayNames[dayEntries[dayEntries.length - 1][0]],
          pnl: Number(dayEntries[dayEntries.length - 1][1].toFixed(2)),
        }
      : null;

  const symbolBreakdown: BreakdownItem[] = Array.from(symbolMap.entries())
    .map(([symbol, data]) => ({
      key: symbol,
      label: symbol,
      trades: data.trades,
      winRate: data.trades > 0 ? Number(((data.wins / data.trades) * 100).toFixed(1)) : 0,
      netPnL: Number(data.netPnL.toFixed(2)),
    }))
    .sort((a, b) => b.netPnL - a.netPnL);

  return {
    grossProfit,
    grossLoss,
    profitFactor: base.profitFactor,
    expectancy: base.expectancy ?? 0,
    sharpeRatio: base.sharpeRatio,
    sortinoRatio,
    maxDrawdown: base.maxDrawdown,
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
    avgWin: base.avgWin,
    avgLoss: base.avgLoss,
    largestWin,
    largestLoss,
    avgTrade: base.expectancy ?? 0,
    winStreak,
    lossStreak,
    currentLossStreak: curLoss,
    totalFees,
    recoveryFactor,
    payoffRatio,
    kellyPct,
    avgWinHoldingMs: avgDuration(wins),
    avgLossHoldingMs: avgDuration(losses),
    bestHour,
    worstHour,
    bestDay,
    worstDay,
    monthlyPerformance,
    symbolBreakdown,
  };
}

export function formatDurationMs(ms: number | null): string {
  if (ms === null || Number.isNaN(ms)) return '—';
  const totalMinutes = Math.round(ms / 60000);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) return `${hours}h ${mins}m`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return `${days}d ${remHours}h`;
}

export function loadPersistedState(): JournalPersistedState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const rehydrateDate = (v: unknown): Date => (v ? new Date(String(v)) : new Date());

    const accounts: Account[] = Array.isArray(parsed.accounts)
      ? parsed.accounts.map((a: any) => ({
          ...a,
          createdAt: rehydrateDate(a.createdAt),
          updatedAt: rehydrateDate(a.updatedAt),
        }))
      : [];

    const trades: Trade[] = Array.isArray(parsed.trades)
      ? parsed.trades.map((t: any) => ({
          ...t,
          entryTime: rehydrateDate(t.entryTime),
          exitTime: t.exitTime ? rehydrateDate(t.exitTime) : null,
          createdAt: rehydrateDate(t.createdAt),
          updatedAt: rehydrateDate(t.updatedAt),
          screenshotUrls: Array.isArray(t.screenshotUrls) ? t.screenshotUrls : [],
          tags: Array.isArray(t.tags) ? t.tags : [],
        }))
      : [];

    const strategies = Array.isArray(parsed.strategies)
      ? parsed.strategies.map((s: any) => ({
          ...s,
          createdAt: rehydrateDate(s.createdAt),
          updatedAt: rehydrateDate(s.updatedAt),
        }))
      : [];

    const tags = Array.isArray(parsed.tags)
      ? parsed.tags.map((tag: any) => ({
          ...tag,
          createdAt: rehydrateDate(tag.createdAt),
        }))
      : [];

    return {
      version: parsed.version || 1,
      currentAccountId: parsed.currentAccountId ?? accounts[0]?.id ?? null,
      accounts,
      trades,
      strategies,
      tags,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      isDemoData: Boolean(parsed.isDemoData),
    };
  } catch {
    return null;
  }
}

export function savePersistedState(state: JournalPersistedState): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportTradesToCsv(
  trades: Trade[],
  accounts: Account[],
  strategies: Strategy[],
  tags: Tag[]
): string {
  const escapeCsv = (val: unknown): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const strategyMap = new Map(strategies.map((s) => [s.id, s.name]));
  const tagMap = new Map(tags.map((t) => [t.id, t.name]));

  const headers = [
    'ID',
    'Account',
    'Symbol',
    'Direction',
    'Status',
    'Volume',
    'EntryPrice',
    'ExitPrice',
    'EntryTime',
    'ExitTime',
    'Commission',
    'Swap',
    'NetProfit',
    'Currency',
    'Strategy',
    'Tags',
    'Notes',
  ];

  const rows = trades.map((t) => [
    t.id,
    accountMap.get(t.accountId) || t.accountId,
    t.symbol,
    t.direction,
    t.status,
    t.volume,
    t.entryPrice,
    t.exitPrice ?? '',
    t.entryTime.toISOString(),
    t.exitTime ? t.exitTime.toISOString() : '',
    t.commission,
    t.swap,
    t.profit ?? '',
    t.profitCurrency,
    t.strategyId ? strategyMap.get(t.strategyId) || t.strategyId : '',
    t.tags.map((id) => tagMap.get(id) || id).join('; '),
    t.notes,
  ]);

  return [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join(
    '\n'
  );
}
