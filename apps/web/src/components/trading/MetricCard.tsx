import { cn, formatCurrency, formatPercent, formatNumber, pnlColor } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/Card';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string | number | null;
  format?: 'currency' | 'percent' | 'number' | 'pnl' | 'integer';
  currency?: string;
  trend?: number;
  trendLabel?: string;
  icon?: React.ReactNode;
  className?: string;
}

export function MetricCard({
  label,
  value,
  format = 'number',
  currency = 'USD',
  trend,
  trendLabel,
  icon,
  className,
}: MetricCardProps) {
  let formattedValue: string;
  let valueClass = '';

  switch (format) {
    case 'currency':
      formattedValue = formatCurrency(value as number, currency);
      break;
    case 'percent':
      formattedValue = formatPercent(value as number);
      break;
    case 'pnl':
      formattedValue = formatCurrency(value as number, currency);
      valueClass = pnlColor(value as number);
      break;
    case 'integer':
      formattedValue = formatNumber(value as number, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      });
      break;
    default:
      formattedValue = formatNumber(value as number);
  }

  let trendIcon = null;
  let trendClass = '';

  if (trend !== undefined && trend !== null) {
    if (trend > 0) {
      trendIcon = <TrendingUp className="h-4 w-4" />;
      trendClass = 'text-accent-primary';
    } else if (trend < 0) {
      trendIcon = <TrendingDown className="h-4 w-4" />;
      trendClass = 'text-accent-danger';
    } else {
      trendIcon = <Minus className="h-4 w-4" />;
      trendClass = 'text-text-muted';
    }
  }

  return (
    <Card className={cn('h-full', className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">
              {label}
            </p>
            <p className={cn('text-2xl font-semibold font-mono text-text-primary', valueClass)}>
              {formattedValue}
            </p>
            {trend !== undefined && trend !== null && (
              <div className={cn('flex items-center gap-1 mt-2 text-xs font-medium', trendClass)}>
                {trendIcon}
                <span>
                  {trend >= 0 ? '+' : ''}
                  {formatNumber(trend)}%
                </span>
                {trendLabel && <span className="text-text-muted">vs {trendLabel}</span>}
              </div>
            )}
          </div>
          {icon && <div className="text-text-muted/50">{icon}</div>}
        </div>
      </CardContent>
    </Card>
  );
}
