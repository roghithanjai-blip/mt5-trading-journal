import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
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
  className?: string;
}

const CustomTooltip = ({ active, payload, label, currency = 'USD' }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-bg-card border border-border-secondary rounded-lg p-3 shadow-xl">
        <p className="text-sm font-medium text-text-primary mb-2">{formatDate(label)}</p>
        {payload.map((entry: any, index: number) => (
          <p key={index} className="text-sm flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-text-secondary">{entry.name}:</span>
            <span className="font-mono text-text-primary ml-auto">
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
  height = 300,
  currency = 'USD',
  showBalance = true,
  showDrawdown = false,
  className,
}: EquityCurveProps) {
  if (!data || data.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Equity Curve</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 text-text-muted">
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
    <Card className={className}>
      <CardHeader>
        <CardTitle>Equity Curve</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: showDrawdown ? 10 : 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => formatDate(value, { month: 'short', day: 'numeric' })}
                tick={{ fill: '#6b7280', fontSize: 11 }}
                axisLine={{ stroke: '#1f2937' }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                yAxisId="left"
                tickFormatter={(value) =>
                  formatCurrency(value, currency, { notation: 'compact', maximumFractionDigits: 1 })
                }
                tick={{ fill: '#6b7280', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
              />
              {showDrawdown && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickFormatter={(value) =>
                    formatCurrency(value, currency, { notation: 'compact', maximumFractionDigits: 1 })
                  }
                  tick={{ fill: '#6b7280', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
              )}
              <Tooltip content={<CustomTooltip currency={currency} />} />
              <Legend
                wrapperStyle={{ paddingTop: '10px' }}
                formatter={(value) => (
                  <span className="text-sm text-text-secondary">{value}</span>
                )}
              />
              {showBalance && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="balance"
                  name="Balance"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              )}
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="equity"
                name="Equity"
                stroke="#10b981"
                strokeWidth={2}
                fillOpacity={0.12}
                fill="#10b981"
                dot={false}
                activeDot={{ r: 4 }}
              />
              {showDrawdown && (
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="drawdown"
                  name="Drawdown"
                  stroke="#ef4444"
                  strokeWidth={1.5}
                  fillOpacity={0.08}
                  fill="#ef4444"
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
