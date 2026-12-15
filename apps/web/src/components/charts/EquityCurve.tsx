import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { EquityPoint } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

interface EquityCurveProps {
  data: EquityPoint[];
  height?: number;
  currency?: string;
  showBalance?: boolean;
  showDrawdown?: boolean;
  headerBadge?: string;
  className?: string;
}

const CustomTooltip = ({ active, payload, label, currency = 'USD' }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-bg-card border border-border-secondary rounded-lg p-2.5 text-xs">
        <p className="font-medium text-text-primary mb-1.5">{formatDate(label)}</p>
        {payload.map((entry: any, index: number) => (
          <p key={index} className="flex items-center gap-3 py-0.5">
            <span className="flex items-center gap-1.5 text-text-secondary">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono tabular-nums text-text-primary ml-auto">
              {formatCurrency(entry.value, currency)}
            </span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export function EquityCurve({
  data,
  height = 240,
  currency = 'USD',
  showBalance = false,
  showDrawdown = true,
  headerBadge,
  className,
}: EquityCurveProps) {
  if (!data || data.length === 0) {
    return (
      <Card className={className} padding="sm">
        <CardHeader className="flex flex-row items-center justify-between mb-2">
          <CardTitle className="text-[15px]">Equity Curve</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-48 text-xs text-text-muted">
            No closed trades in this range yet
          </div>
        </CardContent>
      </Card>
    );
  }

  const chartData = data.map((point, idx) => ({
    idx,
    date: point.date.toISOString(),
    equity: point.equity,
    balance: point.balance,
    drawdown: point.drawdown,
  }));

  return (
    <Card className={className} padding="sm">
      <CardHeader className="flex flex-row items-center justify-between mb-2">
        <div>
          <CardTitle className="text-[15px]">Equity Curve</CardTitle>
          <p className="text-[11px] text-text-secondary mt-0.5">
            Cumulative equity{showDrawdown ? ' & drawdown' : ''}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-text-secondary">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-accent-primary inline-block" />
            Equity
          </span>
          {showDrawdown && (
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 bg-accent-danger/30 border border-accent-danger/60 inline-block rounded-[2px]" />
              Drawdown
            </span>
          )}
          {headerBadge && (
            <span className="font-mono tabular-nums text-accent-primary">{headerBadge}</span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#232830" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => formatDate(value, { month: 'short', day: 'numeric' })}
                tick={{ fill: '#6e7682', fontSize: 10 }}
                axisLine={{ stroke: '#232830' }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                yAxisId="left"
                tickFormatter={(value) =>
                  formatCurrency(value, currency, { notation: 'compact', maximumFractionDigits: 1 })
                }
                tick={{ fill: '#6e7682', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
              />
              {showDrawdown && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  hide
                  domain={['auto', 'auto']}
                />
              )}
              <Tooltip content={<CustomTooltip currency={currency} />} />
              {showBalance && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="balance"
                  name="Balance"
                  stroke="#949ba6"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  activeDot={{ r: 3 }}
                />
              )}
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="equity"
                name="Equity"
                stroke="#34c79b"
                strokeWidth={2}
                fillOpacity={0.1}
                fill="#34c79b"
                dot={false}
                activeDot={{ r: 4, fill: '#34c79b' }}
              />
              {showDrawdown && (
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="drawdown"
                  name="Drawdown"
                  stroke="#e06c75"
                  strokeWidth={1.25}
                  fillOpacity={0.14}
                  fill="#e06c75"
                  dot={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
