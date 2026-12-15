import { useState } from 'react';
import { Trade, Account, Strategy, Tag as TagType } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { formatCurrency, formatNumber, formatDateTime, pnlColor, cn } from '@/lib/utils';
import {
  ArrowLeft,
  Edit,
  Trash2,
  Copy,
  Image as ImageIcon,
  Tag,
  Target,
  DollarSign,
  TrendingUp,
  X,
} from 'lucide-react';

interface TradeDetailsProps {
  trade: Trade | null;
  account: Account | null;
  strategies?: Strategy[];
  tags?: TagType[];
  signedUrlMap?: Record<string, string>;
  onClose: () => void;
  onEdit: (trade: Trade) => void;
  onDelete: (trade: Trade) => void;
  onDuplicate: (trade: Trade) => void;
}

export function TradeDetails({
  trade,
  account,
  strategies = [],
  tags = [],
  signedUrlMap = {},
  onClose,
  onEdit,
  onDelete,
  onDuplicate,
}: TradeDetailsProps) {
  const [zoomedUrl, setZoomedUrl] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  if (!trade) return null;

  const isOpen = trade.status === 'open';
  const pnl = trade.profit ?? 0;
  const currency = account?.currency || trade.profitCurrency || 'USD';
  const strategy = strategies.find((s) => s.id === trade.strategyId);
  const tagMap = new Map(tags.map((t) => [t.id, t]));
  const priceDecimals = trade.symbol.includes('JPY')
    ? 3
    : trade.symbol.includes('XAU') || trade.symbol.includes('BTC') || trade.symbol.includes('ETH')
    ? 2
    : 5;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-bg-card rounded-xl border border-border-primary w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border-primary">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-semibold text-text-primary">{trade.symbol}</h2>
                {trade.profit !== null ? (
                  <span
                    className={cn(
                      'font-mono tabular-nums text-xs font-semibold px-2.5 py-0.5 rounded-md border',
                      pnl >= 0
                        ? 'text-accent-primary bg-accent-primary/10 border-accent-primary/30'
                        : 'text-accent-danger bg-accent-danger/10 border-accent-danger/30'
                    )}
                  >
                    {pnl >= 0 ? '+' : ''}
                    {formatCurrency(pnl, currency)}
                  </span>
                ) : (
                  <Badge variant={isOpen ? 'warning' : 'outline'} size="sm">
                    {trade.status.toUpperCase()}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-text-secondary mt-0.5">
                {trade.direction.toUpperCase()} • {trade.status.toUpperCase()}
                {strategy ? ` • ${strategy.name}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onDuplicate(trade)}
              aria-label="Duplicate trade"
              title="Duplicate trade"
            >
              <Copy className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Duplicate</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onEdit(trade)}
              aria-label="Edit trade"
              title="Edit trade"
            >
              <Edit className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Edit</span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => onDelete(trade)}
              aria-label="Delete trade"
              title="Delete trade"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="ml-1 p-1.5 rounded-lg bg-bg-secondary border border-border-primary text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Left Column - Trade Details */}
            <div className="lg:col-span-2 space-y-4">
              <Card className="bg-bg-secondary" padding="sm">
                <CardHeader className="mb-3">
                  <CardTitle className="text-xs font-medium text-text-secondary flex items-center gap-1.5">
                    <DollarSign className="h-4 w-4 text-accent-primary" />
                    Trade Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">Symbol</span>
                      <span className="font-mono font-medium text-text-primary">
                        {trade.symbol}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">Direction</span>
                      <span
                        className={cn(
                          'font-semibold',
                          trade.direction === 'long' ? 'text-accent-primary' : 'text-accent-danger'
                        )}
                      >
                        {trade.direction === 'long' ? '▲ LONG' : '▼ SHORT'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">Volume</span>
                      <span className="font-mono tabular-nums text-text-primary">
                        {formatNumber(trade.volume)} lots
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">Status</span>
                      <span className="text-text-primary capitalize">{trade.status}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">Entry Price</span>
                      <span className="font-mono tabular-nums text-text-primary">
                        {trade.entryPrice.toFixed(priceDecimals)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">Exit Price</span>
                      <span className="font-mono tabular-nums text-text-primary">
                        {trade.exitPrice !== null ? trade.exitPrice.toFixed(priceDecimals) : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary">Entry Time</span>
                      <span className="font-mono tabular-nums text-text-primary text-right">
                        {formatDateTime(trade.entryTime)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary">Exit Time</span>
                      <span className="font-mono tabular-nums text-text-primary text-right">
                        {trade.exitTime ? formatDateTime(trade.exitTime) : '—'}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* P&L Breakdown */}
              <Card className="bg-bg-secondary" padding="sm">
                <CardHeader className="mb-3">
                  <CardTitle className="text-xs font-medium text-text-secondary flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-accent-primary" />
                    P&amp;L Breakdown
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Gross P&amp;L</span>
                      <span className="font-mono tabular-nums text-text-primary">
                        {trade.profit !== null
                          ? formatCurrency(pnl + trade.commission - trade.swap, currency)
                          : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Commission</span>
                      <span className="font-mono tabular-nums text-accent-danger">
                        -{formatCurrency(trade.commission, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Swap</span>
                      <span
                        className={cn(
                          'font-mono tabular-nums',
                          trade.swap >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                        )}
                      >
                        {trade.swap >= 0 ? '+' : ''}
                        {formatCurrency(trade.swap, currency)}
                      </span>
                    </div>
                    <Separator />
                    <div className="flex justify-between text-sm font-semibold pt-1">
                      <span className="text-text-primary">Net P&amp;L</span>
                      <span className={cn('font-mono tabular-nums', pnlColor(pnl))}>
                        {trade.profit !== null
                          ? `${pnl >= 0 ? '+' : ''}${formatCurrency(pnl, currency)}`
                          : '—'}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Tags, Notes & Screenshots */}
              <Card className="bg-bg-secondary" padding="sm">
                <CardHeader className="mb-3">
                  <CardTitle className="text-xs font-medium text-text-secondary flex items-center gap-1.5">
                    <Tag className="h-4 w-4 text-accent-primary" />
                    Execution Notes, Tags &amp; Screenshot
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {trade.tags.length > 0 ? (
                      trade.tags.map((tagId) => {
                        const tagObj = tagMap.get(tagId);
                        return (
                          <Badge
                            key={tagId}
                            variant="outline"
                            size="sm"
                            style={
                              tagObj
                                ? {
                                    borderColor: `${tagObj.color}66`,
                                    color: tagObj.color,
                                  }
                                : undefined
                            }
                          >
                            {tagObj?.name || tagId}
                          </Badge>
                        );
                      })
                    ) : (
                      <span className="text-text-muted text-xs">No tags</span>
                    )}
                  </div>

                  {trade.notes && (
                    <p className="text-text-primary bg-bg-card border border-border-primary p-3 rounded-lg whitespace-pre-wrap text-xs leading-relaxed">
                      {trade.notes}
                    </p>
                  )}

                  {trade.screenshotUrls.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {trade.screenshotUrls.map((rawUrl, index) => {
                        const url = signedUrlMap[rawUrl] || rawUrl;
                        return brokenImages[url] ? (
                          <div
                            key={index}
                            className="h-36 bg-bg-card rounded-lg border border-border-primary flex flex-col items-center justify-center text-text-muted text-xs gap-1"
                          >
                            <ImageIcon className="h-5 w-5" />
                            <span>Preview unavailable</span>
                          </div>
                        ) : (
                          <button
                            key={index}
                            type="button"
                            onClick={() => setZoomedUrl(url)}
                            className="group relative rounded-lg border border-border-primary overflow-hidden bg-bg-card text-left hover:border-text-primary transition-colors"
                          >
                            <img
                              src={url}
                              alt={`${trade.symbol} trade chart ${index + 1}`}
                              className="w-full h-44 object-cover"
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [url]: true }))
                              }
                            />
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[11px] text-white">
                              Click to zoom
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Column - Account & Meta */}
            <div className="space-y-4">
              <Card className="bg-bg-secondary" padding="sm">
                <CardHeader className="mb-3">
                  <CardTitle className="text-xs font-medium text-text-secondary flex items-center gap-1.5">
                    <Target className="h-4 w-4 text-accent-primary" />
                    Account &amp; Meta
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {account && (
                    <>
                      <div className="p-3 bg-bg-card border border-border-primary rounded-lg">
                        <p className="text-xs font-semibold text-text-primary">{account.name}</p>
                        <p className="text-[11px] text-text-secondary mt-0.5">
                          {account.broker} • {account.currency}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-2.5 bg-bg-card border border-border-primary rounded-lg">
                          <p className="text-[11px] text-text-secondary">Balance</p>
                          <p className="font-mono tabular-nums text-xs font-semibold text-text-primary mt-0.5">
                            {formatCurrency(account.balance, account.currency)}
                          </p>
                        </div>
                        <div className="p-2.5 bg-bg-card border border-border-primary rounded-lg">
                          <p className="text-[11px] text-text-secondary">Equity</p>
                          <p className="font-mono tabular-nums text-xs font-semibold text-text-primary mt-0.5">
                            {formatCurrency(account.equity, account.currency)}
                          </p>
                        </div>
                      </div>
                    </>
                  )}

                  <Separator />

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary">Created</span>
                      <span className="font-mono tabular-nums text-text-primary text-right">
                        {formatDateTime(trade.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary">Updated</span>
                      <span className="font-mono tabular-nums text-text-primary text-right">
                        {formatDateTime(trade.updatedAt)}
                      </span>
                    </div>
                    {trade.strategyId && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-text-secondary">Strategy</span>
                        <Badge
                          variant="outline"
                          size="sm"
                          style={
                            strategy
                              ? { borderColor: `${strategy.color}66`, color: strategy.color }
                              : undefined
                          }
                        >
                          {strategy?.name || trade.strategyId}
                        </Badge>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-border-primary bg-bg-secondary flex justify-between gap-2">
          <Button variant="secondary" size="sm" onClick={() => onEdit(trade)}>
            <Edit className="h-3.5 w-3.5" />
            Edit Trade
          </Button>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {/* Zoom Lightbox */}
      {zoomedUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setZoomedUrl(null)}
        >
          <button
            type="button"
            onClick={() => setZoomedUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-bg-card border border-border-primary text-text-primary hover:bg-bg-tertiary"
            aria-label="Close zoomed screenshot"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={zoomedUrl}
            alt="Zoomed trade chart"
            className="max-w-full max-h-[90vh] rounded-lg border border-border-secondary"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
