import { useMemo, useState } from 'react';
import {
  DashboardMetrics,
  EquityPoint,
  DailyPnL,
  WinLossDistribution,
  Trade,
  Account,
  Strategy,
} from '@/types';
import { MetricCard } from './MetricCard';
import { EquityCurve } from '@/components/charts/EquityCurve';
import { DailyPnLChart } from '@/components/charts/DailyPnL';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Plus } from 'lucide-react';
import { cn, formatCurrency, formatDateTime, formatNumber, pnlColor } from '@/lib/utils';

interface DashboardProps {
  metrics: DashboardMetrics;
  equityCurve: EquityPoint[];
  dailyPnL: DailyPnL[];
  winLossDistribution: WinLossDistribution[];
  recentTrades: Trade[];
  totalFilteredTrades: number;
  currentAccount: Account | null;
  accounts?: Account[];
  strategies?: Strategy[];
  isDemoData?: boolean;
  onTradeClick: (trade: Trade) => void;
  onViewAll?: () => void;
  onAddTrade?: () => void;
  onClearDemoData?: () => void;
  className?: string;
}

export function Dashboard({
  metrics,
  equityCurve,
  dailyPnL,
  recentTrades,
  totalFilteredTrades,
  currentAccount,
  accounts = [],
  strategies = [],
  isDemoData = false,
  onTradeClick,
  onViewAll,
  onAddTrade,
  onClearDemoData,
  className,
}: DashboardProps) {
  const [visibleCount, setVisibleCount] = useState(5);
  const currency = currentAccount?.currency || 'USD';
  const strategyMap = new Map(strategies.map((s) => [s.id, s]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const summary = useMemo(() => {
    const closed = recentTrades.filter((t) => t.status === 'closed' && t.profit !== null);
    const wins = closed.filter((t) => (t.profit ?? 0) > 0);
    const losses = closed.filter((t) => (t.profit ?? 0) < 0);
    const longs = closed.filter((t) => t.direction === 'long');
    const shorts = closed.filter((t) => t.direction === 'short');
    const longWins = longs.filter((t) => (t.profit ?? 0) > 0).length;
    const shortWins = shorts.filter((t) => (t.profit ?? 0) > 0).length;

    const bestTrade = closed.length > 0 ? Math.max(...closed.map((t) => t.profit ?? 0)) : 0;
    const worstTrade = closed.length > 0 ? Math.min(...closed.map((t) => t.profit ?? 0)) : 0;

    return {
      totalClosed: closed.length,
      winCount: wins.length,
      lossCount: losses.length,
      winShare: closed.length > 0 ? (wins.length / closed.length) * 100 : 0,
      lossShare: closed.length > 0 ? (losses.length / closed.length) * 100 : 0,
      longCount: longs.length,
      longWinRate: longs.length > 0 ? (longWins / longs.length) * 100 : 0,
      shortCount: shorts.length,
      shortWinRate: shorts.length > 0 ? (shortWins / shorts.length) * 100 : 0,
      bestTrade,
      worstTrade,
    };
  }, [recentTrades]);

  const metricCards = [
    {
      label: 'Net P&L',
      value: metrics.netPnL,
      format: 'pnl' as const,
      currency,
      tone: 'auto' as const,
    },
    {
      label: 'Win Rate',
      value: metrics.winRate,
      format: 'percent' as const,
      tone: 'neutral' as const,
    },
    {
      label: 'Profit Factor',
      value: metrics.profitFactor,
      format: 'number' as const,
      tone: 'neutral' as const,
    },
    {
      label: 'Expectancy',
      value: metrics.expectancy,
      format: 'pnl' as const,
      currency,
      tone: 'auto' as const,
    },
    {
      label: 'Best Trade',
      value: summary.bestTrade,
      format: 'pnl' as const,
      currency,
      tone: summary.bestTrade > 0 ? ('positive' as const) : ('neutral' as const),
    },
    {
      label: 'Worst Trade',
      value: summary.worstTrade,
      format: 'pnl' as const,
      currency,
      tone: summary.worstTrade < 0 ? ('negative' as const) : ('neutral' as const),
    },
    {
      label: 'Average Win',
      value: metrics.avgWin,
      format: 'pnl' as const,
      currency,
      tone: metrics.avgWin > 0 ? ('positive' as const) : ('neutral' as const),
    },
    {
      label: 'Average Loss',
      value: metrics.avgLoss > 0 ? -Math.abs(metrics.avgLoss) : 0,
      format: 'pnl' as const,
      currency,
      tone: metrics.avgLoss > 0 ? ('negative' as const) : ('neutral' as const),
    },
  ];

  const displayedTrades = recentTrades.slice(0, visibleCount);
  const hasMore = recentTrades.length > visibleCount;

  return (
    <div className={cn('space-y-4', className)}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
        <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
            Trading Dashboard
          </h1>
          <p className="text-xs text-text-secondary">
            {currentAccount
              ? `${currentAccount.name} (${currentAccount.broker} • ${currency})`
              : `All Accounts (${accounts.length})`}
            {' '}• {totalFilteredTrades} trade{totalFilteredTrades !== 1 ? 's' : ''}
          </p>
        </div>
        {onAddTrade && (
          <Button onClick={onAddTrade} size="sm" className="self-start sm:self-auto md:hidden">
            <Plus className="h-3.5 w-3.5" />
            Log Trade
          </Button>
        )}
      </div>

      {/* Sample / Local Info Banner */}
      {isDemoData && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 bg-bg-card border border-border-secondary rounded-xl text-xs">
          <div className="text-text-secondary">
            <span className="font-semibold text-text-primary">Sample Data Loaded</span>
            <span> — Your edits and new trades are saved locally in your browser.</span>
          </div>
          {onClearDemoData && (
            <Button variant="outline" size="sm" onClick={onClearDemoData}>
              Start Fresh (Clear Sample Trades)
            </Button>
          )}
        </div>
      )}

      {/* 4x2 KPI Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {metricCards.map((metric) => (
          <MetricCard
            key={metric.label}
            label={metric.label}
            value={metric.value}
            format={metric.format}
            currency={metric.currency}
            tone={metric.tone}
          />
        ))}
      </div>

      {/* Performance Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <EquityCurve data={equityCurve} height={220} currency={currency} showDrawdown />
        <DailyPnLChart data={dailyPnL} height={220} currency={currency} />
      </div>

      {/* Win/Loss Distribution + Recent Trades Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-4 flex flex-col justify-between" padding="sm">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-text-primary">
                Win / Loss Distribution
              </h2>
              <span className="font-mono tabular-nums text-[11px] text-text-secondary">
                {summary.totalClosed} Closed
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-accent-primary">
                  {summary.winCount} Wins ({summary.winShare.toFixed(1)}%)
                </span>
                <span className="text-accent-danger">
                  {summary.lossCount} Losses ({summary.lossShare.toFixed(1)}%)
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-bg-secondary overflow-hidden flex">
                <div
                  className="bg-accent-primary h-full transition-all duration-300"
                  style={{ width: `${summary.winShare}%` }}
                />
                <div
                  className="bg-accent-danger h-full transition-all duration-300"
                  style={{ width: `${summary.lossShare}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 mt-4 border-t border-border-primary">
            <div className="bg-bg-secondary border border-border-primary rounded-lg p-3 flex flex-col gap-1">
              <span className="text-[11px] font-medium text-text-secondary">Longs</span>
              <div className="flex items-baseline justify-between">
                <span className="font-mono tabular-nums text-sm font-semibold text-text-primary">
                  {summary.longCount}
                </span>
                <span className="font-mono tabular-nums text-[11px] text-accent-primary">
                  {summary.longWinRate.toFixed(1)}% WR
                </span>
              </div>
            </div>
            <div className="bg-bg-secondary border border-border-primary rounded-lg p-3 flex flex-col gap-1">
              <span className="text-[11px] font-medium text-text-secondary">Shorts</span>
              <div className="flex items-baseline justify-between">
                <span className="font-mono tabular-nums text-sm font-semibold text-text-primary">
                  {summary.shortCount}
                </span>
                <span className="font-mono tabular-nums text-[11px] text-text-secondary">
                  {summary.shortWinRate.toFixed(1)}% WR
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-8 flex flex-col" padding="none">
          <CardHeader className="flex flex-row items-center justify-between px-4 py-3 border-b border-border-primary mb-0">
            <CardTitle className="text-[15px]">Recent Trades</CardTitle>
            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="text-xs font-medium text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
              >
                View all
              </button>
            )}
          </CardHeader>

          <CardContent className="p-0 flex-1">
            {displayedTrades.length === 0 ? (
              <div className="py-10 text-center text-xs text-text-muted">
                No trades match the current filters
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border-primary text-[11px] font-medium text-text-secondary">
                        <th className="px-4 py-2.5 font-medium">Symbol</th>
                        <th className="px-4 py-2.5 font-medium">Side</th>
                        <th className="px-4 py-2.5 font-medium text-right">Lots</th>
                        <th className="px-4 py-2.5 font-medium">Strategy</th>
                        <th className="px-4 py-2.5 font-medium text-right">Net P&amp;L</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-primary text-[13px]">
                      {displayedTrades.map((trade) => {
                        const strategy = trade.strategyId
                          ? strategyMap.get(trade.strategyId)
                          : undefined;
                        const account = accountMap.get(trade.accountId);
                        const tradeCurrency = account?.currency || trade.profitCurrency || currency;
                        return (
                          <tr
                            key={trade.id}
                            onClick={() => onTradeClick(trade)}
                            className="hover:bg-bg-secondary transition-colors duration-150 cursor-pointer"
                          >
                            <td className="px-4 py-2.5 font-mono font-medium text-text-primary">
                              {trade.symbol}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={cn(
                                  'px-1.5 py-0.5 rounded bg-bg-secondary font-mono text-[11px]',
                                  trade.direction === 'long'
                                    ? 'text-accent-primary'
                                    : 'text-accent-danger'
                                )}
                              >
                                {trade.direction.toUpperCase()}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-text-primary">
                              {formatNumber(trade.volume)}
                            </td>
                            <td className="px-4 py-2.5 text-text-secondary">
                              {strategy?.name || account?.name || 'Discretionary'}
                            </td>
                            <td
                              className={cn(
                                'px-4 py-2.5 text-right font-mono tabular-nums font-medium',
                                trade.profit !== null ? pnlColor(trade.profit) : 'text-text-muted'
                              )}
                            >
                              {trade.profit !== null
                                ? `${trade.profit >= 0 ? '+' : ''}${formatCurrency(
                                    trade.profit,
                                    tradeCurrency
                                  )}`
                                : 'Open'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Execution Cards */}
                <div className="md:hidden divide-y divide-border-primary">
                  {displayedTrades.map((trade) => {
                    const account = accountMap.get(trade.accountId);
                    const tradeCurrency = account?.currency || trade.profitCurrency || currency;
                    return (
                      <button
                        key={trade.id}
                        type="button"
                        onClick={() => onTradeClick(trade)}
                        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-bg-secondary transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-text-primary">
                              {trade.symbol}
                            </span>
                            <span
                              className={cn(
                                'text-[10px] font-mono px-1.5 py-0.5 rounded bg-bg-tertiary',
                                trade.direction === 'long'
                                  ? 'text-accent-primary'
                                  : 'text-accent-danger'
                              )}
                            >
                              {trade.direction.toUpperCase()}
                            </span>
                          </div>
                          <div className="font-mono tabular-nums text-[11px] text-text-secondary mt-0.5">
                            {formatNumber(trade.volume)} Lots •{' '}
                            {formatDateTime(trade.entryTime, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                        <div className="text-right">
                          <div
                            className={cn(
                              'font-mono tabular-nums text-sm font-semibold',
                              trade.profit !== null ? pnlColor(trade.profit) : 'text-text-muted'
                            )}
                          >
                            {trade.profit !== null
                              ? `${trade.profit >= 0 ? '+' : ''}${formatCurrency(
                                  trade.profit,
                                  tradeCurrency
                                )}`
                              : 'Open'}
                          </div>
                          <div className="text-[11px] text-text-muted capitalize">{trade.status}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>

          {(hasMore || onViewAll) && (
            <CardFooter className="border-t border-border-primary px-4 py-2.5 mt-0">
              {hasMore ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => setVisibleCount((c) => c + 10)}
                >
                  Load More Trades ({recentTrades.length - visibleCount} more)
                </Button>
              ) : (
                onViewAll && (
                  <Button variant="ghost" size="sm" className="w-full" onClick={onViewAll}>
                    Open Full Trade History
                  </Button>
                )
              )}
            </CardFooter>
          )}
        </Card>
      </div>
    </div>
  );
}
