import { Trade, TradeFilters, Account, Strategy } from '@/types';
import { TradeRow, TRADE_COLUMNS } from './TradeRow';
import { Card, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectOption } from '@/components/ui/Select';
import {
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowUpDown,
  ArrowRight,
} from 'lucide-react';
import { cn, formatCurrency, formatNumber, pnlColor } from '@/lib/utils';

export type TradeSortField = 'entryTime' | 'symbol' | 'direction' | 'volume' | 'profit';
export type SortDirection = 'asc' | 'desc';

interface TradeHistoryProps {
  trades: Trade[];
  accounts: Account[];
  strategies: Strategy[];
  availableSymbols: string[];
  currentAccountId: string | null;
  filters: TradeFilters;
  onFiltersChange: (filters: TradeFilters) => void;
  onTradeClick: (trade: Trade) => void;
  onAddTrade: () => void;
  onExport: () => void;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  sortField: TradeSortField;
  sortDirection: SortDirection;
  onSortChange: (field: TradeSortField) => void;
  isLoading?: boolean;
}

const STATUS_OPTIONS: SelectOption[] = [
  { value: '', label: 'Status: All' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const DIRECTION_OPTIONS: SelectOption[] = [
  { value: '', label: 'Direction: All' },
  { value: 'long', label: 'LONG' },
  { value: 'short', label: 'SHORT' },
];

const SORTABLE_KEYS = new Set<string>(['entryTime', 'symbol', 'direction', 'volume', 'profit']);

export function TradeHistory({
  trades,
  accounts,
  strategies,
  availableSymbols,
  currentAccountId,
  filters,
  onFiltersChange,
  onTradeClick,
  onAddTrade,
  onExport,
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  sortField,
  sortDirection,
  onSortChange,
  isLoading,
}: TradeHistoryProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentAccount =
    currentAccountId && currentAccountId !== 'all'
      ? accounts.find((a) => a.id === currentAccountId)
      : null;
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const strategyMap = new Map(strategies.map((s) => [s.id, s]));

  const symbolOptions: SelectOption[] = [
    { value: '', label: 'Symbol: All' },
    ...availableSymbols.map((s) => ({ value: s, label: s })),
  ];

  const strategyOptions: SelectOption[] = [
    { value: '', label: 'Strategy: All' },
    ...strategies.map((s) => ({ value: s.id, label: s.name })),
  ];

  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
            Trade History
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-0.5">
            {total} trade{total !== 1 ? 's' : ''} found
            {currentAccount ? ` • ${currentAccount.name}` : ' • All Accounts'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={onExport} disabled={total === 0}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button size="sm" onClick={onAddTrade}>
            <Plus className="h-3.5 w-3.5" />
            Log Trade
          </Button>
        </div>
      </div>

      {/* Filter Bar Card */}
      <Card padding="sm">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          <div className="relative w-full lg:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary pointer-events-none" />
            <Input
              placeholder="Search symbol, ticket, or notes..."
              value={filters.search || ''}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              className="pl-9 py-1.5 text-xs"
              aria-label="Search trades"
            />
          </div>

          <div className="flex flex-wrap gap-2 w-full lg:w-auto">
            <Select
              options={symbolOptions}
              value={filters.symbol || ''}
              onChange={(e) => onFiltersChange({ ...filters, symbol: e.target.value || undefined })}
              className="w-32 text-xs py-1.5"
              aria-label="Filter by symbol"
            />
            <Select
              options={DIRECTION_OPTIONS}
              value={filters.direction || ''}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  direction: (e.target.value || undefined) as 'long' | 'short' | undefined,
                })
              }
              className="w-32 text-xs py-1.5"
              aria-label="Filter by direction"
            />
            <Select
              options={STATUS_OPTIONS}
              value={filters.status || ''}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  status: (e.target.value || undefined) as
                    | 'open'
                    | 'closed'
                    | 'cancelled'
                    | undefined,
                })
              }
              className="w-28 text-xs py-1.5"
              aria-label="Filter by status"
            />
            <Select
              options={strategyOptions}
              value={filters.strategyId || ''}
              onChange={(e) =>
                onFiltersChange({ ...filters, strategyId: e.target.value || undefined })
              }
              className="w-36 text-xs py-1.5"
              aria-label="Filter by strategy"
            />
          </div>

          <div className="flex items-center gap-2 lg:ml-auto">
            <span className="font-mono tabular-nums text-xs text-text-secondary whitespace-nowrap">
              Showing {startIndex}–{endIndex} of {total}
            </span>
          </div>
        </div>
      </Card>

      {/* Trades List / Table */}
      <Card padding="none" className="overflow-hidden">
        <CardContent className="p-0">
          {trades.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
              <div className="mx-auto mb-3 p-3 bg-bg-secondary border border-border-primary rounded-full w-14 h-14 flex items-center justify-center">
                <Search className="h-6 w-6 text-text-muted" />
              </div>
              <h3 className="text-base font-medium text-text-primary mb-1">No trades found</h3>
              <p className="text-xs text-text-secondary mb-5">
                {filters.search ||
                filters.symbol ||
                filters.direction ||
                filters.status ||
                filters.strategyId
                  ? 'Try adjusting your search, filters, or date range'
                  : 'Start by logging your first trade'}
              </p>
              <Button size="sm" onClick={onAddTrade}>
                <Plus className="h-3.5 w-3.5" />
                Log Trade
              </Button>
            </div>
          ) : (
            <>
              {/* Desktop Sortable Table */}
              <div className="hidden md:block w-full overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-primary bg-bg-secondary">
                      {TRADE_COLUMNS.map((col) => {
                        const isSortable = SORTABLE_KEYS.has(col.key);
                        const isActive = sortField === col.key;
                        return (
                          <th
                            key={col.key}
                            scope="col"
                            style={{ width: col.width }}
                            className="px-4 py-3 text-left font-medium text-text-secondary uppercase tracking-wider text-[11px]"
                          >
                            {isSortable ? (
                              <button
                                type="button"
                                onClick={() => onSortChange(col.key as TradeSortField)}
                                className={cn(
                                  'inline-flex items-center gap-1 hover:text-text-primary transition-colors cursor-pointer',
                                  isActive && 'text-text-primary'
                                )}
                              >
                                <span>{col.header}</span>
                                <ArrowUpDown className="h-3 w-3" />
                                {isActive && (
                                  <span className="text-[10px] font-mono">
                                    {sortDirection === 'asc' ? '↑' : '↓'}
                                  </span>
                                )}
                              </button>
                            ) : (
                              col.header
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-primary">
                    {isLoading ? (
                      <tr>
                        <td
                          colSpan={TRADE_COLUMNS.length}
                          className="px-4 py-8 text-center text-xs text-text-muted"
                        >
                          Loading...
                        </td>
                      </tr>
                    ) : (
                      trades.map((trade) => (
                        <TradeRow
                          key={trade.id}
                          trade={trade}
                          onClick={() => onTradeClick(trade)}
                          onViewDetails={(e) => {
                            e.stopPropagation();
                            onTradeClick(trade);
                          }}
                          currency={currentAccount?.currency || trade.profitCurrency || 'USD'}
                          strategy={trade.strategyId ? strategyMap.get(trade.strategyId) : undefined}
                          accountName={
                            !currentAccount ? accountMap.get(trade.accountId)?.name : undefined
                          }
                        />
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Compact Trade Cards */}
              <div className="md:hidden divide-y divide-border-primary">
                {trades.map((trade) => {
                  const account = accountMap.get(trade.accountId);
                  const currency = account?.currency || trade.profitCurrency || 'USD';
                  const priceDecimals = trade.symbol.includes('JPY')
                    ? 3
                    : trade.symbol.includes('XAU') ||
                      trade.symbol.includes('BTC') ||
                      trade.symbol.includes('ETH')
                    ? 2
                    : 5;

                  return (
                    <button
                      key={trade.id}
                      type="button"
                      onClick={() => onTradeClick(trade)}
                      className="w-full p-3.5 text-left space-y-2 hover:bg-bg-secondary transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-text-primary tracking-tight">
                            {trade.symbol}
                          </span>
                          <span
                            className={cn(
                              'bg-bg-tertiary text-[11px] font-medium px-1.5 py-0.5 rounded',
                              trade.direction === 'long'
                                ? 'text-accent-primary'
                                : 'text-accent-danger'
                            )}
                          >
                            {trade.direction.toUpperCase()}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-text-secondary">
                            {formatNumber(trade.volume)} lots
                          </span>
                        </div>
                        <span
                          className={cn(
                            'font-mono tabular-nums text-sm font-semibold',
                            trade.profit !== null ? pnlColor(trade.profit) : 'text-text-muted'
                          )}
                        >
                          {trade.profit !== null
                            ? `${trade.profit >= 0 ? '+' : ''}${formatCurrency(
                                trade.profit,
                                currency
                              )}`
                            : 'Open'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-text-secondary">
                        <div className="font-mono tabular-nums flex items-center gap-1">
                          <span>{trade.entryPrice.toFixed(priceDecimals)}</span>
                          <ArrowRight className="h-3 w-3" />
                          <span>
                            {trade.exitPrice !== null ? trade.exitPrice.toFixed(priceDecimals) : '—'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="bg-bg-secondary border border-border-primary text-[10px] font-medium uppercase px-1.5 py-0.5 rounded">
                            {trade.status}
                          </span>
                          {account && (
                            <span className="bg-bg-secondary text-[10px] px-1.5 py-0.5 rounded">
                              {account.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Pagination Footer */}
              <CardFooter className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 mt-0 border-t border-border-primary bg-bg-secondary">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(page - 1)}
                    disabled={page <= 1}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="px-2 text-xs font-mono tabular-nums text-text-primary">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(page + 1)}
                    disabled={page >= totalPages}
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-text-secondary">Rows per page:</span>
                  <Select
                    aria-label="Rows per page"
                    options={[
                      { value: '10', label: '10' },
                      { value: '25', label: '25' },
                      { value: '50', label: '50' },
                      { value: '100', label: '100' },
                    ]}
                    value={String(pageSize)}
                    onChange={(e) => {
                      const newSize = parseInt(e.target.value, 10);
                      onPageSizeChange(newSize);
                      onPageChange(1);
                    }}
                    className="w-20 h-8 py-1 text-xs font-mono"
                  />
                </div>
              </CardFooter>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
