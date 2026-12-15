import { cn, formatCurrency, formatPercent, formatNumber, pnlColor } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/Card';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string | number | null;
  format?: 'currency' | 'percent' | 'number' | 'pnl' | 'integer';
  currency?: string;
  sublabel?: string;
  tone?: 'auto' | 'neutral' | 'positive' | 'negative';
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
  sublabel,
  tone = 'auto',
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
    case 'pnl': {
      const numeric = value as number | null | undefined;
      formattedValue =
        numeric !== null && numeric !== undefined && !Number.isNaN(numeric)
          ? `${numeric > 0 ? '+' : ''}${formatCurrency(numeric, currency)}`
          : '—';
      valueClass = pnlColor(numeric);
      break;
    }
    case 'integer':
      formattedValue = formatNumber(value as number, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      });
      break;
    default:
      formattedValue = formatNumber(value as number);
  }

  if (tone === 'positive') valueClass = 'text-accent-primary';
  if (tone === 'negative') valueClass = 'text-accent-danger';
  if (tone === 'neutral') valueClass = 'text-text-primary';

  let trendIcon = null;
  let trendClass = '';

  if (trend !== undefined && trend !== null) {
    if (trend > 0) {
      trendIcon = <TrendingUp className="h-3.5 w-3.5" />;
      trendClass = 'text-accent-primary';
    } else if (trend < 0) {
      trendIcon = <TrendingDown className="h-3.5 w-3.5" />;
      trendClass = 'text-accent-danger';
    } else {
      trendIcon = <Minus className="h-3.5 w-3.5" />;
      trendClass = 'text-text-muted';
    }
  }

  return (
    <Card className={cn('h-full', className)} padding="none">
      <CardContent className="p-3.5 sm:p-4 flex flex-col justify-between gap-1.5 h-full">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium text-text-secondary tracking-wide">{label}</p>
          {icon && <div className="text-text-muted">{icon}</div>}
        </div>
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <p
            className={cn(
              'text-lg sm:text-[20px] font-semibold font-mono tabular-nums text-text-primary leading-tight',
              valueClass
            )}
          >
            {formattedValue}
          </p>
          {sublabel && (
            <span className="font-mono tabular-nums text-[11px] text-text-secondary">
              {sublabel}
            </span>
          )}
        </div>
        {trend !== undefined && trend !== null && (
          <div className={cn('flex items-center gap-1 text-[11px] font-mono tabular-nums', trendClass)}>
            {trendIcon}
            <span>
              {trend >= 0 ? '+' : ''}
              {formatNumber(trend)}%
            </span>
            {trendLabel && <span className="text-text-muted font-sans">vs {trendLabel}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
