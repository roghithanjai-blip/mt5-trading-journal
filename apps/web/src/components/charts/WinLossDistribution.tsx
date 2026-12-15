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
import { WinLossDistribution } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

interface WinLossDistributionProps {
  data: WinLossDistribution[];
  height?: number;
  className?: string;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-bg-card border border-border-secondary rounded-lg p-2.5 text-xs">
        <p className="font-medium text-text-primary mb-1">{label}</p>
        {payload.map((entry: any) => (
          <p key={entry.dataKey} className="flex items-center gap-3">
            <span className="text-text-secondary">{entry.name}:</span>
            <span className="font-mono tabular-nums text-text-primary ml-auto">
              {entry.value} trades ({entry.payload.percentage}%)
            </span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export function WinLossDistributionChart({
  data,
  height = 240,
  className,
}: WinLossDistributionProps) {
  const hasTrades = data && data.some((d) => d.count > 0);
  if (!data || data.length === 0 || !hasTrades) {
    return (
      <Card className={className} padding="sm">
        <CardHeader className="mb-2">
          <CardTitle className="text-[15px]">Win / Loss Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-48 text-xs text-text-muted">
            No distribution data available
          </div>
        </CardContent>
      </Card>
    );
  }

  const chartData = data.map((point) => ({
    range: point.range,
    count: point.count,
    percentage: point.percentage,
    isLoss: point.range.includes('-'),
  }));

  return (
    <Card className={className} padding="sm">
      <CardHeader className="mb-2">
        <CardTitle className="text-[15px]">Win / Loss Distribution</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 6, right: 6, left: -12, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#232830" vertical={false} />
              <XAxis
                dataKey="range"
                tick={{ fill: '#6e7682', fontSize: 10 }}
                axisLine={{ stroke: '#232830' }}
                tickLine={false}
                interval={0}
                angle={-20}
                textAnchor="end"
                height={50}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#6e7682', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" name="Trades" radius={[3, 3, 0, 0]} maxBarSize={36}>
                {chartData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.isLoss ? '#e06c75' : '#34c79b'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
