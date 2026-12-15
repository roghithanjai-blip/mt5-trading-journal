import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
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
      <div className="bg-bg-card border border-border-secondary rounded-lg p-2.5 text-xs">
        <p className="font-medium text-text-primary mb-1">{formatDate(label)}</p>
        <p className="flex items-center gap-3">
          <span className="text-text-secondary">P&amp;L:</span>
          <span className={cn('font-mono tabular-nums ml-auto', pnlColor(row.value))}>
            {row.value >= 0 ? '+' : ''}
            {formatCurrency(row.value, currency)}
          </span>
        </p>
        <p className="text-[11px] text-text-muted mt-0.5">{row.payload.trades} trade(s)</p>
      </div>
    );
  }
  return null;
};

export function DailyPnLChart({ data, height = 240, currency = 'USD', className }: DailyPnLProps) {
  if (!data || data.length === 0) {
    return (
      <Card className={className} padding="sm">
        <CardHeader className="flex flex-row items-center justify-between mb-2">
          <CardTitle className="text-[15px]">Daily P&amp;L</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-48 text-xs text-text-muted">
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
    color: point.pnl >= 0 ? '#34c79b' : '#e06c75',
  }));

  return (
    <Card className={className} padding="sm">
      <CardHeader className="flex flex-row items-center justify-between mb-2">
        <div>
          <CardTitle className="text-[15px]">Daily P&amp;L</CardTitle>
          <p className="text-[11px] text-text-secondary mt-0.5">Session profit &amp; loss bars</p>
        </div>
        <span className="font-mono tabular-nums text-[11px] text-text-secondary">
          {chartData.length} session{chartData.length !== 1 ? 's' : ''}
        </span>
      </CardHeader>
      <CardContent>
        <div style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#232830" vertical={false} />
              <ReferenceLine y={0} stroke="#343b46" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => formatDate(value, { month: 'short', day: 'numeric' })}
                tick={{ fill: '#6e7682', fontSize: 10 }}
                axisLine={{ stroke: '#232830' }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={(value) =>
                  formatCurrency(value, currency, { notation: 'compact', maximumFractionDigits: 1 })
                }
                tick={{ fill: '#6e7682', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip currency={currency} />} />
              <Bar dataKey="pnl" name="P&L" radius={[2, 2, 0, 0]} maxBarSize={28}>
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
