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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-bg-card rounded-xl border border-border-primary w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border-primary">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h2 className="text-lg font-semibold text-text-primary">{trade.symbol}</h2>
              <p className="text-sm text-text-secondary">
                {trade.direction.toUpperCase()} • {trade.status.toUpperCase()}
                {strategy ? ` • ${strategy.name}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {trade.profit !== null ? (
              <Badge variant={pnl >= 0 ? 'success' : 'danger'} className="text-sm">
                {pnl >= 0 ? '+' : ''}
                {formatCurrency(pnl, currency)}
              </Badge>
            ) : (
              <Badge variant={isOpen ? 'warning' : 'outline'} className="text-sm">
                {trade.status.toUpperCase()}
              </Badge>
            )}
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDuplicate(trade)}
                aria-label="Duplicate trade"
                title="Duplicate trade"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(trade)}
                aria-label="Edit trade"
                title="Edit trade"
              >
                <Edit className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDelete(trade)}
                aria-label="Delete trade"
                title="Delete trade"
                className="text-accent-danger hover:text-accent-danger/80"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column - Trade Details */}
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5 text-accent-primary" />
                    Trade Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Symbol
                      </p>
                      <p className="text-lg font-mono text-text-primary">{trade.symbol}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Direction
                      </p>
                      <p
                        className={cn(
                          'text-lg font-semibold',
                          trade.direction === 'long' ? 'text-accent-primary' : 'text-accent-danger'
                        )}
                      >
                        {trade.direction === 'long' ? '▲ LONG' : '▼ SHORT'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Volume
                      </p>
                      <p className="text-lg font-mono text-text-primary">
                        {formatNumber(trade.volume)} lots
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Status
                      </p>
                      <Badge
                        variant={
                          trade.status === 'open'
                            ? 'warning'
                            : trade.status === 'closed'
                            ? 'default'
                            : 'danger'
                        }
                      >
                        {trade.status.toUpperCase()}
                      </Badge>
                    </div>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Entry Price
                      </p>
                      <p className="text-lg font-mono text-text-primary">
                        {trade.entryPrice.toFixed(priceDecimals)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Exit Price
                      </p>
                      <p className="text-lg font-mono text-text-primary">
                        {trade.exitPrice !== null ? trade.exitPrice.toFixed(priceDecimals) : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Entry Time
                      </p>
                      <p className="text-sm font-mono text-text-primary">
                        {formatDateTime(trade.entryTime)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Exit Time
                      </p>
                      <p className="text-sm font-mono text-text-primary">
                        {trade.exitTime ? formatDateTime(trade.exitTime) : '—'}
                      </p>
                    </div>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Commission
                      </p>
                      <p className="text-lg font-mono text-text-primary">
                        {formatCurrency(trade.commission, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Swap
                      </p>
                      <p
                        className={cn(
                          'text-lg font-mono',
                          trade.swap >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                        )}
                      >
                        {trade.swap >= 0 ? '+' : ''}
                        {formatCurrency(trade.swap, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                        Net P&amp;L
                      </p>
                      <p className={cn('text-lg font-bold font-mono', pnlColor(pnl))}>
                        {trade.profit !== null
                          ? `${pnl >= 0 ? '+' : ''}${formatCurrency(pnl, currency)}`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* P&L Breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-accent-primary" />
                    P&amp;L Breakdown
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-text-secondary">Gross P&amp;L</span>
                      <span className="font-mono text-text-primary">
                        {trade.profit !== null
                          ? formatCurrency(pnl + trade.commission - trade.swap, currency)
                          : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-text-secondary">Commission</span>
                      <span className="font-mono text-accent-danger">
                        -{formatCurrency(trade.commission, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-text-secondary">Swap</span>
                      <span
                        className={cn(
                          'font-mono',
                          trade.swap >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                        )}
                      >
                        {trade.swap >= 0 ? '+' : ''}
                        {formatCurrency(trade.swap, currency)}
                      </span>
                    </div>
                    <Separator />
                    <div className="flex justify-between text-base font-semibold">
                      <span>Net P&amp;L</span>
                      <span className={cn(pnlColor(pnl))}>
                        {trade.profit !== null
                          ? `${pnl >= 0 ? '+' : ''}${formatCurrency(pnl, currency)}`
                          : '—'}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Tags, Notes & Screenshots */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Tag className="h-5 w-5 text-accent-primary" />
                    Tags, Notes &amp; Chart Screenshot
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-text-secondary uppercase tracking-wider mb-2">
                      Tags
                    </p>
                    <div className="flex flex-wrap gap-2">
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
                                      backgroundColor: `${tagObj.color}20`,
                                      color: tagObj.color,
                                      borderColor: `${tagObj.color}66`,
                                    }
                                  : undefined
                              }
                            >
                              {tagObj?.name || tagId}
                            </Badge>
                          );
                        })
                      ) : (
                        <span className="text-text-muted text-sm">No tags</span>
                      )}
                    </div>
                  </div>

                  {trade.notes && (
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider mb-2">
                        Notes
                      </p>
                      <p className="text-text-primary bg-bg-secondary p-4 rounded-lg whitespace-pre-wrap text-sm">
                        {trade.notes}
                      </p>
                    </div>
                  )}

                  {trade.screenshotUrls.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-text-secondary uppercase tracking-wider mb-2">
                        Screenshots
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {trade.screenshotUrls.map((rawUrl, index) => {
                          const url = signedUrlMap[rawUrl] || rawUrl;
                          return brokenImages[url] ? (
                            <div
                              key={index}
                              className="h-36 bg-bg-tertiary rounded-lg border border-border-secondary flex flex-col items-center justify-center text-text-muted text-xs gap-1"
                            >
                              <ImageIcon className="h-6 w-6" />
                              <span>Preview unavailable</span>
                            </div>
                          ) : (
                            <button
                              key={index}
                              type="button"
                              onClick={() => setZoomedUrl(url)}
                              className="group relative rounded-lg border border-border-secondary overflow-hidden bg-bg-secondary text-left hover:border-accent-primary transition-colors"
                            >
                              <img
                                src={url}
                                alt={`${trade.symbol} trade chart ${index + 1}`}
                                className="w-full h-44 object-cover"
                                onError={() =>
                                  setBrokenImages((prev) => ({ ...prev, [url]: true }))
                                }
                              />
                              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/70 text-xs text-white opacity-90 group-hover:opacity-100">
                                Click to zoom
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Column - Account & Meta */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-accent-primary" />
                    Account &amp; Meta
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {account && (
                    <>
                      <div className="flex items-center gap-3 p-3 bg-bg-secondary/50 rounded-lg">
                        <div className="p-2 bg-accent-primary/10 rounded-lg">
                          <DollarSign className="h-5 w-5 text-accent-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-text-primary">{account.name}</p>
                          <p className="text-xs text-text-secondary">
                            {account.broker} • {account.currency}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 bg-bg-secondary/50 rounded-lg">
                          <p className="text-xs text-text-secondary">Balance</p>
                          <p className="font-mono text-text-primary">
                            {formatCurrency(account.balance, account.currency)}
                          </p>
                        </div>
                        <div className="p-3 bg-bg-secondary/50 rounded-lg">
                          <p className="text-xs text-text-secondary">Equity</p>
                          <p className="font-mono text-text-primary">
                            {formatCurrency(account.equity, account.currency)}
                          </p>
                        </div>
                      </div>
                    </>
                  )}

                  <Separator />

                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-text-secondary">Created</span>
                      <span className="font-mono text-text-primary">
                        {formatDateTime(trade.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-text-secondary">Updated</span>
                      <span className="font-mono text-text-primary">
                        {formatDateTime(trade.updatedAt)}
                      </span>
                    </div>
                    {trade.strategyId && (
                      <div className="flex items-center justify-between text-sm">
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
        <div className="p-4 border-t border-border-primary flex justify-between gap-2">
          <Button variant="outline" onClick={() => onEdit(trade)}>
            <Edit className="h-4 w-4 mr-2" />
            Edit Trade
          </Button>
          <Button variant="outline" onClick={onClose}>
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
            className="absolute top-4 right-4 p-2 rounded-full bg-bg-card text-text-primary hover:bg-bg-tertiary"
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
