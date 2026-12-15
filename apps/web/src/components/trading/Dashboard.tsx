import { useState } from 'react';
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
import { WinLossDistributionChart } from '@/components/charts/WinLossDistribution';
import { TradeRow, TRADE_COLUMNS } from './TradeRow';
import { Table } from '@/components/ui/Table';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  TrendingUp,
  TrendingDown,
  Target,
  Trophy,
  Clock,
  DollarSign,
  Users,
  BarChart3,
  Plus,
} from 'lucide-react';
import { cn } from '@/lib/utils';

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
  winLossDistribution,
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
  const [visibleCount, setVisibleCount] = useState(10);
  const currency = currentAccount?.currency || 'USD';
  const strategyMap = new Map(strategies.map((s) => [s.id, s]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const metricCards = [
    {
      label: 'Net P&L',
      value: metrics.netPnL,
      format: 'pnl' as const,
      currency,
      icon: <DollarSign className="h-5 w-5" />,
    },
    {
      label: 'Win Rate',
      value: metrics.winRate,
      format: 'percent' as const,
      icon: <Target className="h-5 w-5" />,
    },
    {
      label: 'Closed Trades',
      value: metrics.totalTrades,
      format: 'integer' as const,
      icon: <Trophy className="h-5 w-5" />,
    },
    {
      label: 'Profit Factor',
      value: metrics.profitFactor,
      format: 'number' as const,
      icon: <BarChart3 className="h-5 w-5" />,
    },
    {
      label: 'Avg Win',
      value: metrics.avgWin,
      format: 'currency' as const,
      currency,
      icon: <TrendingUp className="h-5 w-5" />,
    },
    {
      label: 'Avg Loss',
      value: metrics.avgLoss,
      format: 'currency' as const,
      currency,
      icon: <TrendingDown className="h-5 w-5" />,
    },
    {
      label: 'Max Drawdown',
      value: metrics.maxDrawdown,
      format: 'currency' as const,
      currency,
      icon: <Clock className="h-5 w-5" />,
    },
    {
      label: 'Expectancy',
      value: metrics.expectancy,
      format: 'currency' as const,
      currency,
      icon: <Users className="h-5 w-5" />,
    },
  ];

  const displayedTrades = recentTrades.slice(0, visibleCount);
  const hasMore = recentTrades.length > visibleCount;

  return (
    <div className={cn('space-y-6', className)}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Trading Dashboard</h1>
          <p className="text-text-secondary mt-1">
            {currentAccount
              ? `${currentAccount.name} (${currentAccount.broker} • ${currency})`
              : `All Accounts (${accounts.length})`}
            {' '}• {totalFilteredTrades} trade{totalFilteredTrades !== 1 ? 's' : ''} in selected range
          </p>
        </div>
        {onAddTrade && (
          <Button onClick={onAddTrade} className="rounded-md">
            <Plus className="h-4 w-4 mr-2" />
            Log Trade
          </Button>
        )}
      </div>

      {/* Local Storage / Demo Data Info */}
      {isDemoData && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 bg-accent-info/10 border border-accent-info/30 rounded-lg text-sm">
          <div className="text-text-secondary">
            <span className="font-medium text-accent-info">Sample Data Loaded</span>
            <span> — Your edits and new trades are saved locally in your browser.</span>
          </div>
          {onClearDemoData && (
            <Button variant="outline" size="sm" onClick={onClearDemoData}>
              Start Fresh (Clear Sample Trades)
            </Button>
          )}
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((metric) => (
          <MetricCard
            key={metric.label}
            label={metric.label}
            value={metric.value}
            format={metric.format}
            currency={metric.currency}
            icon={metric.icon}
          />
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <EquityCurve data={equityCurve} height={320} currency={currency} showDrawdown />
        <DailyPnLChart data={dailyPnL} height={320} currency={currency} />
      </div>

      {/* Win/Loss Distribution & Recent Trades */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <WinLossDistributionChart
          data={winLossDistribution}
          height={320}
          className="lg:col-span-1"
        />

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Trades</CardTitle>
            {onViewAll && (
              <Button variant="ghost" size="sm" onClick={onViewAll}>
                View All
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <Table
              columns={TRADE_COLUMNS}
              data={displayedTrades}
              keyExtractor={(trade) => trade.id}
              rowClassName={() => 'cursor-pointer'}
              loading={false}
              emptyMessage="No trades match the current filters"
              renderRow={(trade) => (
                <TradeRow
                  trade={trade}
                  onClick={() => onTradeClick(trade)}
                  onViewDetails={(e) => {
                    e.stopPropagation();
                    onTradeClick(trade);
                  }}
                  currency={currentAccount?.currency || trade.profitCurrency || 'USD'}
                  strategy={trade.strategyId ? strategyMap.get(trade.strategyId) : undefined}
                  accountName={!currentAccount ? accountMap.get(trade.accountId)?.name : undefined}
                />
              )}
            />
          </CardContent>
          {(hasMore || onViewAll) && (
            <CardFooter className="border-t border-border-primary flex gap-2">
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
