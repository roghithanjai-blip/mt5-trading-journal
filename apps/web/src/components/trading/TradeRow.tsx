import { Trade, Strategy } from '@/types';
import { formatCurrency, formatDateTime, formatNumber, pnlColor, cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { TableColumn } from '@/components/ui/Table';
import { ChevronRight, FileText, Image } from 'lucide-react';

interface TradeRowProps {
  trade: Trade;
  onClick: () => void;
  onViewDetails: (e: React.MouseEvent) => void;
  currency: string;
  strategy?: Strategy;
  accountName?: string;
}

export function TradeRow({
  trade,
  onClick,
  onViewDetails,
  currency,
  strategy,
  accountName,
}: TradeRowProps) {
  const directionIcon = trade.direction === 'long' ? '▲' : '▼';
  const directionClass = trade.direction === 'long' ? 'text-accent-primary' : 'text-accent-danger';
  const priceDecimals = trade.symbol.includes('JPY')
    ? 3
    : trade.symbol.includes('XAU') || trade.symbol.includes('BTC') || trade.symbol.includes('ETH')
    ? 2
    : 5;

  return (
    <tr
      onClick={onClick}
      className="cursor-pointer transition-colors hover:bg-bg-tertiary/50"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <td className="px-4 py-3 text-text-primary font-mono text-sm whitespace-nowrap">
        {formatDateTime(trade.entryTime, {
          hour: '2-digit',
          minute: '2-digit',
          month: 'short',
          day: 'numeric',
        })}
      </td>
      <td className="px-4 py-3">
        <span className="font-medium text-text-primary">{trade.symbol}</span>
      </td>
      <td className="px-4 py-3">
        <span className={cn('font-medium whitespace-nowrap', directionClass)}>
          {directionIcon} {trade.direction.toUpperCase()}
        </span>
      </td>
      <td className="px-4 py-3 font-mono text-sm text-text-secondary">
        {formatNumber(trade.volume)}
      </td>
      <td className="px-4 py-3 font-mono text-sm text-text-secondary">
        {trade.entryPrice.toFixed(priceDecimals)}
      </td>
      <td className="px-4 py-3 font-mono text-sm text-text-secondary">
        {trade.exitPrice !== null ? trade.exitPrice.toFixed(priceDecimals) : '—'}
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        {trade.profit !== null ? (
          <span className={cn('font-mono font-medium', pnlColor(trade.profit))}>
            {trade.profit >= 0 ? '+' : ''}
            {formatCurrency(trade.profit, currency)}
          </span>
        ) : (
          <span className="text-text-muted">—</span>
        )}
      </td>
      <td className="px-4 py-3">
        <Badge
          variant={
            trade.status === 'open' ? 'warning' : trade.status === 'cancelled' ? 'danger' : 'outline'
          }
          size="sm"
          className="capitalize"
        >
          {trade.status}
        </Badge>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1 flex-wrap">
          {accountName && (
            <Badge variant="info" size="sm">
              {accountName}
            </Badge>
          )}
          {strategy && (
            <Badge
              variant="outline"
              size="sm"
              style={{ borderColor: `${strategy.color}66`, color: strategy.color }}
            >
              {strategy.name}
            </Badge>
          )}
          {trade.tags.length > 0 && (
            <Badge variant="outline" size="sm">
              {trade.tags.length} tag{trade.tags.length > 1 ? 's' : ''}
            </Badge>
          )}
          {trade.notes && (
            <Badge variant="outline" size="sm">
              <FileText className="h-3 w-3 mr-1" />
              Notes
            </Badge>
          )}
          {trade.screenshotUrls.length > 0 && (
            <Badge variant="outline" size="sm">
              <Image className="h-3 w-3 mr-1" />
              {trade.screenshotUrls.length}
            </Badge>
          )}
        </div>
      </td>
      <td className="px-4 py-3 text-center">
        <button
          type="button"
          onClick={onViewDetails}
          className="p-1.5 text-text-muted hover:text-text-primary hover:bg-bg-tertiary rounded transition-colors"
          aria-label="View trade details"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </td>
    </tr>
  );
}

export const TRADE_COLUMNS: TableColumn<Trade>[] = [
  { key: 'entryTime', header: 'Date / Time', width: '160px' },
  { key: 'symbol', header: 'Symbol', width: '100px' },
  { key: 'direction', header: 'Direction', width: '100px' },
  { key: 'volume', header: 'Volume', width: '80px' },
  { key: 'entryPrice', header: 'Entry', width: '100px' },
  { key: 'exitPrice', header: 'Exit', width: '100px' },
  { key: 'profit', header: 'P&L', width: '120px' },
  { key: 'status', header: 'Status', width: '100px' },
  { key: 'tags', header: 'Context', width: '170px' },
  { key: 'actions', header: '', width: '50px' },
];
