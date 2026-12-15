import { useState } from 'react';
import { Trade, TradeFilters, Account, Strategy } from '@/types';
import { TradeRow, TRADE_COLUMNS } from './TradeRow';
import { Card, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectOption } from '@/components/ui/Select';
import { Search, Download, ChevronLeft, ChevronRight, Plus, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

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
  { value: '', label: 'All Status' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const DIRECTION_OPTIONS: SelectOption[] = [
  { value: '', label: 'All Directions' },
  { value: 'long', label: 'Long' },
  { value: 'short', label: 'Short' },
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
    { value: '', label: 'All Symbols' },
    ...availableSymbols.map((s) => ({ value: s, label: s })),
  ];

  const strategyOptions: SelectOption[] = [
    { value: '', label: 'All Strategies' },
    ...strategies.map((s) => ({ value: s.id, label: s.name })),
  ];

  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Trade History</h1>
          <p className="text-text-secondary mt-1">
            {total} trade{total !== 1 ? 's' : ''} found
            {currentAccount && ` • ${currentAccount.name}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={onExport} disabled={total === 0}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
          <Button onClick={onAddTrade}>
            <Plus className="h-4 w-4 mr-2" />
            Log Trade
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card variant="outlined" padding="md">
        <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center">
          <div className="relative w-full lg:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <Input
              placeholder="Search trades..."
              value={filters.search || ''}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              className="pl-10"
              aria-label="Search trades"
            />
          </div>

          <div className="flex flex-wrap gap-3 w-full lg:w-auto">
            <Select
              options={symbolOptions}
              value={filters.symbol || ''}
              onChange={(e) => onFiltersChange({ ...filters, symbol: e.target.value || undefined })}
              className="w-36"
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
              className="w-36"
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
              className="w-32"
              aria-label="Filter by status"
            />
            <Select
              options={strategyOptions}
              value={filters.strategyId || ''}
              onChange={(e) =>
                onFiltersChange({ ...filters, strategyId: e.target.value || undefined })
              }
              className="w-40"
              aria-label="Filter by strategy"
            />
          </div>

          <div className="flex items-center gap-2 lg:ml-auto">
            <span className="text-sm text-text-secondary whitespace-nowrap">
              Showing {startIndex}–{endIndex} of {total}
            </span>
          </div>
        </div>
      </Card>

      {/* Trades Table */}
      <Card>
        <CardContent className="p-0">
          {trades.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <div className="mx-auto mb-4 p-3 bg-bg-tertiary rounded-full w-16 h-16 flex items-center justify-center">
                <Search className="h-8 w-8 text-text-muted" />
              </div>
              <h3 className="text-lg font-medium text-text-primary mb-2">No trades found</h3>
              <p className="text-text-secondary mb-6">
                {filters.search || filters.symbol || filters.direction || filters.status || filters.strategyId
                  ? 'Try adjusting your search, filters, or date range'
                  : 'Start by logging your first trade'}
              </p>
              <Button onClick={onAddTrade}>
                <Plus className="h-4 w-4 mr-2" />
                Log Trade
              </Button>
            </div>
          ) : (
            <>
              <div className="w-full overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border-secondary">
                      {TRADE_COLUMNS.map((col) => {
                        const isSortable = SORTABLE_KEYS.has(col.key);
                        const isActive = sortField === col.key;
                        return (
                          <th
                            key={col.key}
                            scope="col"
                            style={{ width: col.width }}
                            className="px-4 py-3 text-left font-medium text-text-secondary uppercase tracking-wider text-xs"
                          >
                            {isSortable ? (
                              <button
                                type="button"
                                onClick={() => onSortChange(col.key as TradeSortField)}
                                className={cn(
                                  'inline-flex items-center gap-1 hover:text-text-primary transition-colors',
                                  isActive && 'text-accent-primary'
                                )}
                              >
                                <span>{col.header}</span>
                                <ArrowUpDown className="h-3 w-3" />
                                {isActive && (
                                  <span className="text-[10px]">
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
                          className="px-4 py-8 text-center text-text-muted"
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

              {/* Pagination */}
              <CardFooter className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border-primary">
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
                  <span className="px-3 text-sm font-mono text-text-primary">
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
                  <span className="text-sm text-text-secondary">Rows per page:</span>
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
                    className="w-24"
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
