import {
  DashboardMetrics,
  EquityPoint,
  DailyPnL,
  WinLossDistribution,
  Trade,
} from '@/types';
import { MetricCard } from './MetricCard';
import { EquityCurve } from '@/components/charts/EquityCurve';
import { DailyPnLChart } from '@/components/charts/DailyPnL';
import { WinLossDistributionChart } from '@/components/charts/WinLossDistribution';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { formatCurrency, formatNumber, formatPercent, cn } from '@/lib/utils';
import {
  calculateExtendedAnalytics,
  formatDurationMs,
} from '@/lib/journal-store';
import {
  TrendingUp,
  TrendingDown,
  Target,
  Trophy,
  Clock,
  DollarSign,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react';

interface AnalyticsProps {
  trades: Trade[];
  metrics: DashboardMetrics;
  equityCurve: EquityPoint[];
  dailyPnL: DailyPnL[];
  winLossDistribution: WinLossDistribution[];
  currentAccount: { balance: number; currency: string } | null;
}

const detailedMetrics: {
  label: string;
  valueKey: keyof ReturnType<typeof calculateExtendedAnalytics>;
  format: 'currency' | 'percent' | 'number' | 'integer';
  icon: React.ReactNode;
}[] = [
  { label: 'Gross Profit', valueKey: 'grossProfit', format: 'currency', icon: <TrendingUp className="h-5 w-5" /> },
  { label: 'Gross Loss', valueKey: 'grossLoss', format: 'currency', icon: <TrendingDown className="h-5 w-5" /> },
  { label: 'Profit Factor', valueKey: 'profitFactor', format: 'number', icon: <BarChart3 className="h-5 w-5" /> },
  { label: 'Expectancy', valueKey: 'expectancy', format: 'currency', icon: <Target className="h-5 w-5" /> },
  { label: 'Sharpe Ratio', valueKey: 'sharpeRatio', format: 'number', icon: <ArrowUpRight className="h-5 w-5" /> },
  { label: 'Sortino Ratio', valueKey: 'sortinoRatio', format: 'number', icon: <ArrowDownRight className="h-5 w-5" /> },
  { label: 'Max Drawdown', valueKey: 'maxDrawdown', format: 'currency', icon: <Clock className="h-5 w-5" /> },
  { label: 'Max Drawdown %', valueKey: 'maxDrawdownPct', format: 'percent', icon: <ArrowDownRight className="h-5 w-5" /> },
  { label: 'Avg Win', valueKey: 'avgWin', format: 'currency', icon: <TrendingUp className="h-5 w-5" /> },
  { label: 'Avg Loss', valueKey: 'avgLoss', format: 'currency', icon: <TrendingDown className="h-5 w-5" /> },
  { label: 'Largest Win', valueKey: 'largestWin', format: 'currency', icon: <Trophy className="h-5 w-5" /> },
  { label: 'Largest Loss', valueKey: 'largestLoss', format: 'currency', icon: <Trophy className="h-5 w-5" /> },
  { label: 'Avg Trade', valueKey: 'avgTrade', format: 'currency', icon: <DollarSign className="h-5 w-5" /> },
  { label: 'Max Win Streak', valueKey: 'winStreak', format: 'integer', icon: <TrendingUp className="h-5 w-5" /> },
  { label: 'Max Loss Streak', valueKey: 'lossStreak', format: 'integer', icon: <TrendingDown className="h-5 w-5" /> },
  { label: 'Net Fees (Comm - Swap)', valueKey: 'totalFees', format: 'currency', icon: <Minus className="h-5 w-5" /> },
];

function MetricValue({
  value,
  format,
  currency = 'USD',
}: {
  value: number | null;
  format: 'currency' | 'percent' | 'number' | 'integer';
  currency?: string;
}) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return <span className="text-text-muted font-mono text-lg">—</span>;
  }

  let formatted: string;
  switch (format) {
    case 'currency':
      formatted = formatCurrency(value, currency);
      break;
    case 'percent':
      formatted = formatPercent(value);
      break;
    case 'integer':
      formatted = formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
      break;
    default:
      formatted = formatNumber(value);
  }

  return <p className="text-xl font-bold font-mono text-text-primary">{formatted}</p>;
}

export function Analytics({
  trades,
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Analytics &amp; Path Breakdown</h1>
        <p className="text-text-secondary mt-1">
          Computed live from {metrics.totalTrades} closed trade{metrics.totalTrades !== 1 ? 's' : ''}
        </p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Net P&L"
          value={metrics.netPnL}
          format="pnl"
          currency={currency}
          icon={<DollarSign className="h-5 w-5" />}
        />
        <MetricCard
          label="Win Rate"
          value={metrics.winRate}
          format="percent"
          icon={<Target className="h-5 w-5" />}
        />
        <MetricCard
          label="Closed Trades"
          value={metrics.totalTrades}
          format="integer"
          icon={<Trophy className="h-5 w-5" />}
        />
        <MetricCard
          label="Profit Factor"
          value={metrics.profitFactor}
          format="number"
          icon={<BarChart3 className="h-5 w-5" />}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <EquityCurve data={equityCurve} height={360} currency={currency} showBalance showDrawdown />
        <DailyPnLChart data={dailyPnL} height={360} currency={currency} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WinLossDistributionChart data={winLossDistribution} height={340} />

        <Card>
          <CardHeader>
            <CardTitle>Monthly Performance</CardTitle>
          </CardHeader>
          <CardContent>
            {extended.monthlyPerformance.length === 0 ? (
              <div className="flex items-center justify-center h-48 text-text-muted">
                No closed trades yet
              </div>
            ) : (
              <div className="space-y-3">
                {extended.monthlyPerformance.map((item) => (
                  <div
                    key={item.sortKey}
                    className="flex items-center justify-between py-2.5 px-3 bg-bg-secondary/50 rounded-lg"
                  >
                    <span className="font-medium text-text-primary w-28">{item.month}</span>
                    <div className="flex-1 flex items-center justify-end gap-4 text-sm">
                      <span className="text-text-secondary w-24 text-right">
                        {item.trades} trade{item.trades !== 1 ? 's' : ''}
                      </span>
                      <span className="text-text-secondary w-20 text-right">
                        {formatPercent(item.winRate)}
                      </span>
                      <span
                        className={cn(
                          'font-mono font-medium w-32 text-right',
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
      </div>

      {/* Detailed Metrics Grid */}
      <Card>
        <CardHeader>
          <CardTitle>Detailed Metrics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {detailedMetrics.map((metric) => (
              <div key={metric.label} className="p-4 bg-bg-secondary/50 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <span className="p-1.5 bg-bg-tertiary rounded text-text-secondary">
                    {metric.icon}
                  </span>
                  <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                    {metric.label}
                  </p>
                </div>
                <MetricValue
                  value={extended[metric.valueKey] as number | null}
                  format={metric.format}
                  currency={currency}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Risk Metrics & Trade Timing Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Risk &amp; Edge Metrics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                label: 'Recovery Factor',
                value:
                  extended.recoveryFactor !== null ? formatNumber(extended.recoveryFactor) : '—',
                desc: 'Net Profit / Max Drawdown',
              },
              {
                label: 'Payoff Ratio',
                value: extended.payoffRatio !== null ? formatNumber(extended.payoffRatio) : '—',
                desc: 'Avg Win / Avg Loss',
              },
              {
                label: 'Kelly Criterion',
                value: extended.kellyPct !== null ? `${extended.kellyPct}%` : '—',
                desc: 'Theoretical optimal risk allocation',
              },
              {
                label: 'Max Consecutive Losses',
                value: String(extended.lossStreak),
                desc: `Current loss streak: ${extended.currentLossStreak}`,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between p-3 bg-bg-secondary/50 rounded-lg"
              >
                <div>
                  <p className="text-sm font-medium text-text-primary">{item.label}</p>
                  <p className="text-xs text-text-secondary">{item.desc}</p>
                </div>
                <span className="font-mono text-lg text-text-primary">{item.value}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Time &amp; Session Analysis</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                label: 'Avg Holding Time (Winners)',
                value: formatDurationMs(extended.avgWinHoldingMs),
                desc: undefined,
              },
              {
                label: 'Avg Holding Time (Losers)',
                value: formatDurationMs(extended.avgLossHoldingMs),
                desc: undefined,
              },
              {
                label: 'Best Entry Hour',
                value: extended.bestHour ? extended.bestHour.label : '—',
                desc: extended.bestHour
                  ? `${extended.bestHour.pnl >= 0 ? '+' : ''}${formatCurrency(
                      extended.bestHour.pnl,
                      currency
                    )}`
                  : undefined,
              },
              {
                label: 'Worst Entry Hour',
                value: extended.worstHour ? extended.worstHour.label : '—',
                desc: extended.worstHour
                  ? `${extended.worstHour.pnl >= 0 ? '+' : ''}${formatCurrency(
                      extended.worstHour.pnl,
                      currency
                    )}`
                  : undefined,
              },
              {
                label: 'Best Trading Day',
                value: extended.bestDay ? extended.bestDay.label : '—',
                desc: extended.bestDay
                  ? `${extended.bestDay.pnl >= 0 ? '+' : ''}${formatCurrency(
                      extended.bestDay.pnl,
                      currency
                    )}`
                  : undefined,
              },
              {
                label: 'Worst Trading Day',
                value: extended.worstDay ? extended.worstDay.label : '—',
                desc: extended.worstDay
                  ? `${extended.worstDay.pnl >= 0 ? '+' : ''}${formatCurrency(
                      extended.worstDay.pnl,
                      currency
                    )}`
                  : undefined,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between p-3 bg-bg-secondary/50 rounded-lg"
              >
                <div>
                  <p className="text-sm font-medium text-text-primary">{item.label}</p>
                  {item.desc && <p className="text-xs text-text-secondary">{item.desc}</p>}
                </div>
                <span className="font-mono text-base text-text-primary">{item.value}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Symbol Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Performance by Symbol</CardTitle>
        </CardHeader>
        <CardContent>
          {extended.symbolBreakdown.length === 0 ? (
            <p className="text-text-muted text-sm py-4 text-center">No closed trades yet</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {extended.symbolBreakdown.map((sym) => (
                <div
                  key={sym.key}
                  className="p-3.5 bg-bg-secondary/50 rounded-lg border border-border-primary flex items-center justify-between"
                >
                  <div>
                    <p className="font-semibold text-text-primary">{sym.label}</p>
                    <p className="text-xs text-text-secondary">
                      {sym.trades} trade{sym.trades !== 1 ? 's' : ''} • {sym.winRate}% win
                    </p>
                  </div>
                  <span
                    className={cn(
                      'font-mono font-semibold text-sm',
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
