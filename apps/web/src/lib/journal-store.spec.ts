import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculateTradeProfit,
  calculateMetrics,
  generateEquityCurve,
  generateDailyPnL,
  generateWinLossDistribution,
  calculateExtendedAnalytics,
  exportTradesToCsv,
  savePersistedState,
  loadPersistedState,
  DEFAULT_SETTINGS,
  STORAGE_KEY,
} from './journal-store';
import { Account, Strategy, Tag, Trade } from '@/types';

const makeTrade = (overrides: Partial<Trade> = {}): Trade => ({
  id: 'trd-1',
  accountId: 'acc-1',
  symbol: 'EURUSD',
  direction: 'long',
  entryPrice: 1.08,
  exitPrice: 1.085,
  volume: 1,
  entryTime: new Date('2026-10-01T09:00:00Z'),
  exitTime: new Date('2026-10-01T11:00:00Z'),
  commission: 7,
  swap: 0,
  profit: 493,
  profitCurrency: 'USD',
  status: 'closed',
  strategyId: 'strat-1',
  tags: ['tag-1'],
  notes: 'Clean breakout',
  screenshotUrls: [],
  createdAt: new Date('2026-10-01T09:00:00Z'),
  updatedAt: new Date('2026-10-01T11:00:00Z'),
  ...overrides,
});

describe('calculateTradeProfit', () => {
  it('calculates forex standard lot profit minus commission and plus swap', () => {
    const profit = calculateTradeProfit({
      symbol: 'EURUSD',
      direction: 'long',
      entryPrice: 1.08,
      exitPrice: 1.085,
      volume: 1,
      commission: 7,
      swap: -2,
    });
    expect(profit).toBe(491);
  });

  it('calculates short JPY pair profit using 1000 multiplier', () => {
    const profit = calculateTradeProfit({
      symbol: 'USDJPY',
      direction: 'short',
      entryPrice: 151.5,
      exitPrice: 151.0,
      volume: 1,
      commission: 7,
      swap: 0,
    });
    expect(profit).toBe(493);
  });

  it('calculates XAUUSD profit using 100 multiplier', () => {
    const profit = calculateTradeProfit({
      symbol: 'XAUUSD',
      direction: 'long',
      entryPrice: 2640,
      exitPrice: 2650,
      volume: 0.5,
      commission: 3.5,
      swap: 0,
    });
    expect(profit).toBe(496.5);
  });

  it('returns null when exitPrice is missing', () => {
    expect(
      calculateTradeProfit({
        symbol: 'EURUSD',
        direction: 'long',
        entryPrice: 1.08,
        exitPrice: null,
        volume: 1,
        commission: 7,
        swap: 0,
      })
    ).toBeNull();
  });
});

describe('metrics & analytics calculations', () => {
  const trades: Trade[] = [
    makeTrade({
      id: 't1',
      profit: 300,
      entryTime: new Date('2026-10-01T09:00:00Z'),
      exitTime: new Date('2026-10-01T11:00:00Z'),
    }),
    makeTrade({
      id: 't2',
      profit: -100,
      entryTime: new Date('2026-10-02T10:00:00Z'),
      exitTime: new Date('2026-10-02T12:00:00Z'),
    }),
    makeTrade({
      id: 't3',
      profit: 200,
      symbol: 'XAUUSD',
      entryTime: new Date('2026-10-03T14:00:00Z'),
      exitTime: new Date('2026-10-03T16:00:00Z'),
    }),
    makeTrade({
      id: 't4',
      status: 'open',
      profit: null,
      exitPrice: null,
      exitTime: null,
    }),
  ];

  it('computes dashboard metrics from closed trades only', () => {
    const metrics = calculateMetrics(trades);
    expect(metrics.totalTrades).toBe(3);
    expect(metrics.netPnL).toBe(400);
    expect(metrics.winRate).toBeCloseTo(66.67, 1);
    expect(metrics.profitFactor).toBe(5);
    expect(metrics.avgWin).toBe(250);
    expect(metrics.avgLoss).toBe(100);
    expect(metrics.maxDrawdown).toBe(100);
  });

  it('generates chronological equity curve and daily PnL', () => {
    const curve = generateEquityCurve(trades, 10000);
    expect(curve).toHaveLength(3);
    expect(curve.map((p) => p.equity)).toEqual([10300, 10200, 10400]);
    expect(curve[1].drawdown).toBe(100);

    const daily = generateDailyPnL(trades);
    expect(daily).toHaveLength(3);
    expect(daily[0].pnl).toBe(300);

    const dist = generateWinLossDistribution(trades);
    expect(dist.reduce((s, d) => s + d.count, 0)).toBe(3);
  });

  it('computes extended analytics without hardcoded values', () => {
    const ext = calculateExtendedAnalytics(trades, 10000);
    expect(ext.grossProfit).toBe(500);
    expect(ext.grossLoss).toBe(-100);
    expect(ext.largestWin).toBe(300);
    expect(ext.largestLoss).toBe(-100);
    expect(ext.winStreak).toBe(1);
    expect(ext.lossStreak).toBe(1);
    expect(ext.symbolBreakdown).toHaveLength(2);
    expect(ext.monthlyPerformance).toHaveLength(1);
  });
});

describe('persistence and CSV export', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('saves and rehydrates Date fields from localStorage', () => {
    const account: Account = {
      id: 'acc-1',
      name: 'Main',
      broker: 'IC Markets',
      currency: 'USD',
      balance: 10000,
      equity: 10000,
      marginUsed: 0,
      marginFree: 10000,
      leverage: 30,
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    };
    const trade = makeTrade();
    const saved = savePersistedState({
      version: 1,
      currentAccountId: 'acc-1',
      accounts: [account],
      trades: [trade],
      strategies: [],
      tags: [],
      settings: DEFAULT_SETTINGS,
      isDemoData: false,
    });
    expect(saved).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    const loaded = loadPersistedState();
    expect(loaded).not.toBeNull();
    expect(loaded!.trades[0].entryTime).toBeInstanceOf(Date);
    expect(loaded!.trades[0].symbol).toBe('EURUSD');
  });

  it('exports trades to properly escaped CSV', () => {
    const accounts: Account[] = [
      {
        id: 'acc-1',
        name: 'Main Account',
        broker: 'IC Markets',
        currency: 'USD',
        balance: 10000,
        equity: 10000,
        marginUsed: 0,
        marginFree: 10000,
        leverage: 30,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    const strategies: Strategy[] = [
      {
        id: 'strat-1',
        name: 'Breakout',
        description: '',
        color: '#10b981',
        tradeCount: 1,
        totalProfit: 493,
        winRate: 100,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    const tags: Tag[] = [
      { id: 'tag-1', name: 'A+ Setup', color: '#10b981', tradeCount: 1, createdAt: new Date() },
    ];
    const csv = exportTradesToCsv(
      [makeTrade({ notes: 'Line 1, "quoted"' })],
      accounts,
      strategies,
      tags
    );
    expect(csv).toContain('Symbol,Direction,Status');
    expect(csv).toContain('"Line 1, ""quoted"""');
    expect(csv).toContain('Breakout');
    expect(csv).toContain('A+ Setup');
  });
});
