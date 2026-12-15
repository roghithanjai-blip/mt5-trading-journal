import { useMemo } from 'react';
import {
  DashboardMetrics,
  EquityPoint,
  DailyPnL,
  WinLossDistribution,
  Trade,
  Strategy,
} from '@/types';
import { MetricCard } from './MetricCard';
import { EquityCurve } from '@/components/charts/EquityCurve';
import { DailyPnLChart } from '@/components/charts/DailyPnL';
import { WinLossDistributionChart } from '@/components/charts/WinLossDistribution';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { formatCurrency, formatNumber, formatPercent, cn } from '@/lib/utils';
import { calculateExtendedAnalytics, formatDurationMs } from '@/lib/journal-store';

interface AnalyticsProps {
  trades: Trade[];
  strategies?: Strategy[];
  metrics: DashboardMetrics;
  equityCurve: EquityPoint[];
  dailyPnL: DailyPnL[];
  winLossDistribution: WinLossDistribution[];
  currentAccount: { balance: number; currency: string } | null;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;

export function Analytics({
  trades,
  strategies = [],
  metrics,
  equityCurve,
  dailyPnL,
  winLossDistribution,
  currentAccount,
}: AnalyticsProps) {
  const currency = currentAccount?.currency || 'USD';
  const startingBalance = currentAccount
    ? Math.max(100, currentAccount.balance - metrics.netPnL)
    : 10000;
  const extended = calculateExtendedAnalytics(trades, startingBalance);

  const strategyAttribution = useMemo(() => {
    const closed = trades.filter((t) => t.status === 'closed' && t.profit !== null);
    const map = new Map<string, { name: string; trades: number; wins: number; netPnL: number }>();

    for (const s of strategies) {
      map.set(s.id, { name: s.name, trades: 0, wins: 0, netPnL: 0 });
    }

    for (const t of closed) {
      const key = t.strategyId || 'unassigned';
      const existing = map.get(key) || {
        name: key === 'unassigned' ? 'Discretionary' : key,
        trades: 0,
        wins: 0,
        netPnL: 0,
      };
      existing.trades += 1;
      if ((t.profit ?? 0) > 0) existing.wins += 1;
      existing.netPnL += t.profit ?? 0;
      map.set(key, existing);
    }

    return Array.from(map.values())
      .filter((item) => item.trades > 0)
      .sort((a, b) => b.netPnL - a.netPnL)
      .slice(0, 6);
  }, [trades, strategies]);

  const weekdayBars = useMemo(() => {
    const sums = new Map<string, number>(WEEKDAYS.map((d) => [d, 0]));
    for (const t of trades) {
      if (t.status !== 'closed' || t.profit === null) continue;
      const dayIdx = new Date(t.entryTime).getDay(); // 0=Sun..6=Sat
      const label = WEEKDAYS[dayIdx - 1];
      if (label) {
        sums.set(label, (sums.get(label) || 0) + t.profit);
      }
    }
    const maxAbs = Math.max(1, ...Array.from(sums.values()).map((v) => Math.abs(v)));
    return WEEKDAYS.map((day) => {
      const pnl = sums.get(day) || 0;
      return {
        day,
        pnl,
        widthPct: Math.min(100, Math.round((Math.abs(pnl) / maxAbs) * 100)),
      };
    });
  }, [trades]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
            Analytics &amp; Path Breakdown
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-0.5">
            Computed live from {metrics.totalTrades} closed trade
            {metrics.totalTrades !== 1 ? 's' : ''}
          </p>
        </div>
        <span className="self-start sm:self-auto px-2.5 py-1 rounded-lg bg-bg-secondary border border-border-primary font-mono tabular-nums text-[11px] text-text-secondary">
          Max DD {formatPercent(extended.maxDrawdownPct)}
        </span>
      </div>

      {/* 4 KPI Summary Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard label="Net P&L" value={metrics.netPnL} format="pnl" currency={currency} />
        <MetricCard
          label="Win Rate"
          value={metrics.winRate}
          format="percent"
          tone="neutral"
        />
        <MetricCard
          label="Closed Trades"
          value={metrics.totalTrades}
          format="integer"
          tone="neutral"
        />
        <MetricCard
          label="Profit Factor"
          value={metrics.profitFactor}
          format="number"
          tone="neutral"
        />
      </div>

      {/* 2x2 Analytical Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Equity Curve */}
        <EquityCurve
          data={equityCurve}
          height={230}
          currency={currency}
          showBalance
          showDrawdown
        />

        {/* Expectancy & Risk Metrics (6 sub-tiles) */}
        <Card padding="sm" className="flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-[15px] font-semibold text-text-primary">
                Expectancy &amp; Profit Factor
              </h2>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Risk-adjusted execution efficiency
              </p>
            </div>
            <span className="font-mono tabular-nums text-[11px] text-text-secondary px-2 py-0.5 rounded bg-bg-secondary border border-border-primary">
              {metrics.totalTrades} Trades
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-lg bg-bg-secondary border border-border-primary flex flex-col justify-between gap-1">
              <span className="text-[11px] text-text-secondary">Expectancy</span>
              <span
                className={cn(
                  'font-mono tabular-nums text-base font-semibold',
                  extended.expectancy >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                )}
              >
                {extended.expectancy >= 0 ? '+' : ''}
                {formatCurrency(extended.expectancy, currency)}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-bg-secondary border border-border-primary flex flex-col justify-between gap-1">
              <span className="text-[11px] text-text-secondary">Profit Factor</span>
              <span className="font-mono tabular-nums text-base font-semibold text-text-primary">
                {extended.profitFactor !== null ? formatNumber(extended.profitFactor) : '—'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-bg-secondary border border-border-primary flex flex-col justify-between gap-1">
              <span className="text-[11px] text-text-secondary">Payoff Ratio</span>
              <span className="font-mono tabular-nums text-base font-semibold text-text-primary">
                {extended.payoffRatio !== null ? `1:${formatNumber(extended.payoffRatio)}` : '—'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-bg-secondary border border-border-primary flex flex-col justify-between gap-1">
              <span className="text-[11px] text-text-secondary">Avg Win</span>
              <span className="font-mono tabular-nums text-base font-semibold text-accent-primary">
                {extended.avgWin > 0 ? `+${formatCurrency(extended.avgWin, currency)}` : '—'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-bg-secondary border border-border-primary flex flex-col justify-between gap-1">
              <span className="text-[11px] text-text-secondary">Avg Loss</span>
              <span className="font-mono tabular-nums text-base font-semibold text-accent-danger">
                {extended.avgLoss > 0 ? `-${formatCurrency(extended.avgLoss, currency)}` : '—'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-bg-secondary border border-border-primary flex flex-col justify-between gap-1">
              <span className="text-[11px] text-text-secondary">Recovery Factor</span>
              <span className="font-mono tabular-nums text-base font-semibold text-text-primary">
                {extended.recoveryFactor !== null ? formatNumber(extended.recoveryFactor) : '—'}
              </span>
            </div>
          </div>
        </Card>

        {/* Strategy Breakdown */}
        <Card padding="sm" className="flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-[15px] font-semibold text-text-primary">Strategy Breakdown</h2>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Attribution across recorded setups
              </p>
            </div>
            <span className="font-mono tabular-nums text-[11px] text-text-secondary">
              {strategyAttribution.length} Active
            </span>
          </div>

          {strategyAttribution.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-xs text-text-muted">
              No strategy executions yet
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-primary text-[11px] font-medium text-text-secondary">
                    <th className="py-2 font-medium">Strategy</th>
                    <th className="py-2 font-medium text-right">Trades</th>
                    <th className="py-2 font-medium text-right">Win Rate</th>
                    <th className="py-2 font-medium text-right">Net P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-primary text-xs">
                  {strategyAttribution.map((item) => {
                    const wr = item.trades > 0 ? (item.wins / item.trades) * 100 : 0;
                    return (
                      <tr
                        key={item.name}
                        className="hover:bg-bg-secondary transition-colors duration-150"
                      >
                        <td className="py-2.5 font-medium text-text-primary">{item.name}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-text-secondary">
                          {item.trades}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-text-primary">
                          {wr.toFixed(1)}%
                        </td>
                        <td
                          className={cn(
                            'py-2.5 text-right font-mono tabular-nums font-medium',
                            item.netPnL >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                          )}
                        >
                          {item.netPnL >= 0 ? '+' : ''}
                          {formatCurrency(item.netPnL, currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Session & Weekday Performance */}
        <Card padding="sm" className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-text-primary">
                Session &amp; Weekday Performance
              </h2>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Time-of-day &amp; day-of-week distribution
              </p>
            </div>
            <span className="font-mono text-[11px] text-text-secondary">Local</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="px-3 py-2 rounded-lg bg-bg-secondary border border-border-primary flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-text-secondary">Best Entry Hour</p>
                <p className="font-mono tabular-nums text-xs font-medium text-text-primary truncate">
                  {extended.bestHour ? extended.bestHour.label : '—'}
                </p>
              </div>
              {extended.bestHour && (
                <span className="font-mono tabular-nums text-xs font-semibold text-accent-primary shrink-0">
                  {extended.bestHour.pnl >= 0 ? '+' : ''}
                  {formatCurrency(extended.bestHour.pnl, currency)}
                </span>
              )}
            </div>
            <div className="px-3 py-2 rounded-lg bg-bg-secondary border border-border-primary flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-text-secondary">Worst Entry Hour</p>
                <p className="font-mono tabular-nums text-xs font-medium text-text-primary truncate">
                  {extended.worstHour ? extended.worstHour.label : '—'}
                </p>
              </div>
              {extended.worstHour && (
                <span className="font-mono tabular-nums text-xs font-semibold text-accent-danger shrink-0">
                  {extended.worstHour.pnl >= 0 ? '+' : ''}
                  {formatCurrency(extended.worstHour.pnl, currency)}
                </span>
              )}
            </div>
            <div className="px-3 py-2 rounded-lg bg-bg-secondary border border-border-primary flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-text-secondary">Best Day</p>
                <p className="text-xs font-medium text-text-primary truncate">
                  {extended.bestDay ? extended.bestDay.label : '—'}
                </p>
              </div>
              {extended.bestDay && (
                <span className="font-mono tabular-nums text-xs font-semibold text-accent-primary shrink-0">
                  {extended.bestDay.pnl >= 0 ? '+' : ''}
                  {formatCurrency(extended.bestDay.pnl, currency)}
                </span>
              )}
            </div>
            <div className="px-3 py-2 rounded-lg bg-bg-secondary border border-border-primary flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-text-secondary">Worst Day</p>
                <p className="text-xs font-medium text-text-primary truncate">
                  {extended.worstDay ? extended.worstDay.label : '—'}
                </p>
              </div>
              {extended.worstDay && (
                <span className="font-mono tabular-nums text-xs font-semibold text-accent-danger shrink-0">
                  {extended.worstDay.pnl >= 0 ? '+' : ''}
                  {formatCurrency(extended.worstDay.pnl, currency)}
                </span>
              )}
            </div>
          </div>

          {/* Weekday Bars */}
          <div className="space-y-1.5 pt-1">
            {weekdayBars.map((row) => (
              <div key={row.day} className="flex items-center gap-3">
                <span className="w-8 font-mono text-[11px] text-text-secondary">{row.day}</span>
                <div className="flex-1 h-1.5 rounded-sm bg-bg-secondary overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-sm',
                      row.pnl >= 0 ? 'bg-accent-primary' : 'bg-accent-danger'
                    )}
                    style={{ width: `${row.widthPct}%` }}
                  />
                </div>
                <span
                  className={cn(
                    'w-24 text-right font-mono tabular-nums text-[11px]',
                    row.pnl > 0
                      ? 'text-accent-primary'
                      : row.pnl < 0
                      ? 'text-accent-danger'
                      : 'text-text-secondary'
                  )}
                >
                  {row.pnl > 0 ? '+' : ''}
                  {formatCurrency(row.pnl, currency)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Additional Distribution, Daily P&L, Monthly & Symbol Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DailyPnLChart data={dailyPnL} height={240} currency={currency} />
        <WinLossDistributionChart data={winLossDistribution} height={240} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="sm">
          <CardHeader className="mb-3">
            <CardTitle className="text-[15px]">Monthly Performance</CardTitle>
          </CardHeader>
          <CardContent>
            {extended.monthlyPerformance.length === 0 ? (
              <div className="flex items-center justify-center h-36 text-xs text-text-muted">
                No closed trades yet
              </div>
            ) : (
              <div className="divide-y divide-border-primary">
                {extended.monthlyPerformance.map((item) => (
                  <div
                    key={item.sortKey}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <span className="font-medium text-text-primary">{item.month}</span>
                    <div className="flex items-center gap-4">
                      <span className="font-mono tabular-nums text-text-secondary">
                        {item.trades} trade{item.trades !== 1 ? 's' : ''}
                      </span>
                      <span className="font-mono tabular-nums text-text-secondary">
                        {formatPercent(item.winRate)}
                      </span>
                      <span
                        className={cn(
                          'font-mono tabular-nums font-medium w-24 text-right',
                          item.pnl >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                        )}
                      >
                        {item.pnl >= 0 ? '+' : ''}
                        {formatCurrency(item.pnl, currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card padding="sm">
          <CardHeader className="mb-3">
            <CardTitle className="text-[15px]">Risk &amp; Holding Insights</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {[
              {
                label: 'Kelly Criterion',
                value: extended.kellyPct !== null ? `${extended.kellyPct}%` : '—',
              },
              {
                label: 'Sharpe / Sortino',
                value: `${extended.sharpeRatio !== null ? formatNumber(extended.sharpeRatio) : '—'} / ${
                  extended.sortinoRatio !== null ? formatNumber(extended.sortinoRatio) : '—'
                }`,
              },
              {
                label: 'Max Streaks (W / L)',
                value: `${extended.winStreak}W / ${extended.lossStreak}L`,
              },
              {
                label: 'Avg Holding (Winners / Losers)',
                value: `${formatDurationMs(extended.avgWinHoldingMs)} / ${formatDurationMs(
                  extended.avgLossHoldingMs
                )}`,
              },
              {
                label: 'Net Fees (Commission − Swap)',
                value: formatCurrency(extended.totalFees, currency),
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-bg-secondary border border-border-primary"
              >
                <span className="text-text-secondary">{row.label}</span>
                <span className="font-mono tabular-nums font-medium text-text-primary">
                  {row.value}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Performance by Symbol */}
      <Card padding="sm">
        <CardHeader className="mb-3">
          <CardTitle className="text-[15px]">Performance by Symbol</CardTitle>
        </CardHeader>
        <CardContent>
          {extended.symbolBreakdown.length === 0 ? (
            <p className="text-text-muted text-xs py-4 text-center">No closed trades yet</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {extended.symbolBreakdown.map((sym) => (
                <div
                  key={sym.key}
                  className="p-3 bg-bg-secondary rounded-lg border border-border-primary flex items-center justify-between"
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-text-primary">{sym.label}</p>
                    <p className="text-[11px] text-text-secondary mt-0.5">
                      {sym.trades} trade{sym.trades !== 1 ? 's' : ''} • {sym.winRate}% win
                    </p>
                  </div>
                  <span
                    className={cn(
                      'font-mono tabular-nums font-semibold text-xs',
                      sym.netPnL >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                    )}
                  >
                    {sym.netPnL >= 0 ? '+' : ''}
                    {formatCurrency(sym.netPnL, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
