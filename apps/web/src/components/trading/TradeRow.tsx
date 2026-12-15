import { Trade, Strategy } from '@/types';
import { formatCurrency, formatDateTime, formatNumber, pnlColor, cn } from '@/lib/utils';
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
  const directionClass =
    trade.direction === 'long' ? 'text-accent-primary' : 'text-accent-danger';
  const priceDecimals = trade.symbol.includes('JPY')
    ? 3
    : trade.symbol.includes('XAU') || trade.symbol.includes('BTC') || trade.symbol.includes('ETH')
    ? 2
    : 5;

  return (
    <tr
      onClick={onClick}
      className="cursor-pointer transition-colors duration-150 hover:bg-bg-secondary group"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <td className="px-4 py-3 text-text-secondary font-mono tabular-nums text-xs whitespace-nowrap">
        {formatDateTime(trade.entryTime, {
          hour: '2-digit',
          minute: '2-digit',
          month: 'short',
          day: 'numeric',
        })}
      </td>
      <td className="px-4 py-3 font-medium text-xs text-text-primary whitespace-nowrap">
        {trade.symbol}
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <span
          className={cn(
            'inline-flex items-center gap-1 px-2 py-0.5 rounded bg-bg-secondary text-[11px] font-medium',
            directionClass
          )}
        >
          {directionIcon} {trade.direction.toUpperCase()}
        </span>
      </td>
      <td className="px-4 py-3 font-mono tabular-nums text-xs text-text-primary whitespace-nowrap">
        {formatNumber(trade.volume)}
      </td>
      <td className="px-4 py-3 font-mono tabular-nums text-xs text-text-primary whitespace-nowrap">
        {trade.entryPrice.toFixed(priceDecimals)}
      </td>
      <td className="px-4 py-3 font-mono tabular-nums text-xs text-text-secondary whitespace-nowrap">
        {trade.exitPrice !== null ? trade.exitPrice.toFixed(priceDecimals) : '—'}
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        {trade.profit !== null ? (
          <span
            className={cn('font-mono tabular-nums text-sm font-medium', pnlColor(trade.profit))}
          >
            {trade.profit >= 0 ? '+' : ''}
            {formatCurrency(trade.profit, currency)}
          </span>
        ) : (
          <span className="text-text-muted">—</span>
        )}
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        {trade.status === 'open' ? (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-bg-tertiary text-accent-primary text-[11px] font-medium capitalize">
            <span className="w-1.5 h-1.5 rounded-full bg-accent-primary" />
            {trade.status}
          </span>
        ) : (
          <span
            className={cn(
              'inline-flex items-center px-2 py-0.5 rounded bg-bg-secondary text-[11px] font-medium capitalize',
              trade.status === 'cancelled' ? 'text-accent-danger' : 'text-text-secondary'
            )}
          >
            {trade.status}
          </span>
        )}
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {accountName && (
            <span className="px-2 py-0.5 rounded bg-bg-secondary border border-border-primary text-[11px] text-text-secondary">
              {accountName}
            </span>
          )}
          {strategy && (
            <span className="px-2 py-0.5 rounded bg-bg-secondary border border-border-primary text-[11px] text-text-primary">
              {strategy.name}
            </span>
          )}
          {trade.tags.length > 0 && (
            <span className="px-2 py-0.5 rounded bg-bg-secondary border border-border-primary text-[11px] text-text-secondary">
              {trade.tags.length} tag{trade.tags.length > 1 ? 's' : ''}
            </span>
          )}
          {trade.notes && (
            <FileText
              className="h-3.5 w-3.5 text-text-secondary"
              aria-label="Has notes"
            />
          )}
          {trade.screenshotUrls.length > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] text-text-secondary">
              <Image className="h-3.5 w-3.5" aria-label="Has chart screenshot" />
              {trade.screenshotUrls.length}
            </span>
          )}
        </div>
      </td>
      <td className="px-4 py-3 text-right">
        <button
          type="button"
          onClick={onViewDetails}
          className="p-1 text-text-muted group-hover:text-text-primary hover:bg-bg-tertiary rounded transition-colors"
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
  { key: 'tags', header: 'Context', width: '180px' },
  { key: 'actions', header: '', width: '44px' },
];
