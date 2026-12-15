import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { DailyPnL } from '@/types';
import { formatCurrency, formatDate, pnlColor, cn } from '@/lib/utils';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

interface DailyPnLProps {
  data: DailyPnL[];
  height?: number;
  currency?: string;
  className?: string;
}

const CustomTooltip = ({ active, payload, label, currency = 'USD' }: any) => {
  if (active && payload && payload.length) {
    const row = payload[0];
    return (
      <div className="bg-bg-card border border-border-secondary rounded-lg p-3 shadow-xl">
        <p className="text-sm font-medium text-text-primary mb-2">{formatDate(label)}</p>
        <p className="text-sm flex items-center gap-3">
          <span className="text-text-secondary">P&amp;L:</span>
          <span className={cn('font-mono ml-auto', pnlColor(row.value))}>
            {row.value >= 0 ? '+' : ''}
            {formatCurrency(row.value, currency)}
          </span>
        </p>
        <p className="text-xs text-text-muted mt-1">{row.payload.trades} trade(s)</p>
      </div>
    );
  }
  return null;
};

export function DailyPnLChart({ data, height = 300, currency = 'USD', className }: DailyPnLProps) {
  if (!data || data.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Daily P&amp;L</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 text-text-muted">
            No daily P&amp;L data available
          </div>
        </CardContent>
      </Card>
    );
  }

  const chartData = data.map((point) => ({
    date: point.date.toISOString().split('T')[0],
    pnl: point.pnl,
    trades: point.trades,
    color: point.pnl >= 0 ? '#10b981' : '#ef4444',
  }));

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Daily P&amp;L</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                tickFormatter={(value) =>
                  formatCurrency(value, currency, { notation: 'compact', maximumFractionDigits: 1 })
                }
                tick={{ fill: '#6b7280', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip currency={currency} />} />
              <Bar dataKey="pnl" name="P&L" radius={[4, 4, 0, 0]} maxBarSize={30}>
                {chartData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
