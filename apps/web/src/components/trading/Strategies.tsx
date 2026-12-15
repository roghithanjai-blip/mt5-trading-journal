import { useState } from 'react';
import { Tag } from '@/types';
import { StrategyStats } from '@/lib/journal-store';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Separator } from '@/components/ui/Separator';
import { formatCurrency, formatPercent, formatNumber, cn } from '@/lib/utils';
import { Plus, Edit, Trash2, Target, Tag as TagIcon } from 'lucide-react';

interface StrategiesProps {
  strategies: StrategyStats[];
  tags: Tag[];
  currency?: string;
  onAddStrategy: () => void;
  onEditStrategy: (strategy: StrategyStats) => void;
  onDeleteStrategy: (strategy: StrategyStats) => void;
  onAddTag: () => void;
  onEditTag: (tag: Tag) => void;
  onDeleteTag: (tag: Tag) => void;
}

export function Strategies({
  strategies,
  tags,
  currency = 'USD',
  onAddStrategy,
  onEditStrategy,
  onDeleteStrategy,
  onAddTag,
  onEditTag,
  onDeleteTag,
}: StrategiesProps) {
  const [activeTab, setActiveTab] = useState<'strategies' | 'tags'>('strategies');

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
            Strategies &amp; Tags
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-0.5">
            Organize your playbook and measure strategy performance from your recorded trades
          </p>
        </div>
        <Button
          size="sm"
          onClick={activeTab === 'strategies' ? onAddStrategy : onAddTag}
          className="self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          Add {activeTab === 'strategies' ? 'Strategy' : 'Tag'}
        </Button>
      </div>

      {/* Full-Width Segmented Tab Switcher */}
      <div
        role="tablist"
        aria-label="Playbook Categories"
        className="w-full p-1 rounded-xl bg-bg-card border border-border-primary grid grid-cols-2 gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'strategies'}
          onClick={() => setActiveTab('strategies')}
          className={cn(
            'py-2 px-4 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer flex items-center justify-center gap-2',
            activeTab === 'strategies'
              ? 'bg-bg-tertiary text-text-primary font-semibold border border-border-secondary'
              : 'text-text-secondary hover:text-text-primary hover:bg-bg-secondary border border-transparent'
          )}
        >
          <Target className="h-3.5 w-3.5" />
          Strategies ({strategies.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tags'}
          onClick={() => setActiveTab('tags')}
          className={cn(
            'py-2 px-4 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer flex items-center justify-center gap-2',
            activeTab === 'tags'
              ? 'bg-bg-tertiary text-text-primary font-semibold border border-border-secondary'
              : 'text-text-secondary hover:text-text-primary hover:bg-bg-secondary border border-transparent'
          )}
        >
          <TagIcon className="h-3.5 w-3.5" />
          Tags ({tags.length})
        </button>
      </div>

      {activeTab === 'strategies' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {strategies.map((strategy) => (
            <article
              key={strategy.id}
              className="bg-bg-card border border-border-primary rounded-xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                {/* Top Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg bg-bg-secondary border border-border-primary flex items-center justify-center shrink-0"
                    >
                      <Target className="h-4 w-4" style={{ color: strategy.color }} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[15px] font-semibold text-text-primary truncate">
                        {strategy.name}
                      </h2>
                      <p className="text-xs text-text-secondary line-clamp-2 mt-0.5">
                        {strategy.description || 'No description'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditStrategy(strategy)}
                      aria-label={`Edit ${strategy.name}`}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-secondary transition-colors cursor-pointer"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteStrategy(strategy)}
                      aria-label={`Delete ${strategy.name}`}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-accent-danger hover:bg-bg-secondary transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* 3 Summary Tiles */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-bg-secondary border border-border-primary rounded-lg p-2.5 flex flex-col gap-0.5">
                    <span className="text-[11px] text-text-secondary">Trades</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-text-primary">
                      {strategy.tradeCount}
                    </span>
                  </div>
                  <div className="bg-bg-secondary border border-border-primary rounded-lg p-2.5 flex flex-col gap-0.5">
                    <span className="text-[11px] text-text-secondary">Total P&amp;L</span>
                    <span
                      className={cn(
                        'font-mono tabular-nums text-sm font-semibold',
                        strategy.totalProfit >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                      )}
                    >
                      {strategy.totalProfit >= 0 ? '+' : ''}
                      {formatCurrency(strategy.totalProfit, currency)}
                    </span>
                  </div>
                  <div className="bg-bg-secondary border border-border-primary rounded-lg p-2.5 flex flex-col gap-0.5">
                    <span className="text-[11px] text-text-secondary">Win Rate</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-text-primary">
                      {formatPercent(strategy.winRate)}
                    </span>
                  </div>
                </div>

                <Separator />

                {/* 2x2 Stats */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-text-secondary">Avg Win</span>
                    <span className="font-mono tabular-nums text-accent-primary">
                      {strategy.avgWin > 0 ? `+${formatCurrency(strategy.avgWin, currency)}` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-secondary">Avg Loss</span>
                    <span className="font-mono tabular-nums text-accent-danger">
                      {strategy.avgLoss > 0 ? `-${formatCurrency(strategy.avgLoss, currency)}` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-secondary">Profit Factor</span>
                    <span className="font-mono tabular-nums text-text-primary">
                      {strategy.profitFactor !== null ? formatNumber(strategy.profitFactor) : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-secondary">Expectancy</span>
                    <span
                      className={cn(
                        'font-mono tabular-nums',
                        strategy.expectancy >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                      )}
                    >
                      {strategy.expectancy >= 0 ? '+' : ''}
                      {formatCurrency(strategy.expectancy, currency)}
                    </span>
                  </div>
                </div>
              </div>

              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => onEditStrategy(strategy)}
              >
                Edit Strategy
              </Button>
            </article>
          ))}

          {strategies.length === 0 && (
            <Card variant="outlined" className="col-span-full text-center py-12">
              <div className="mx-auto mb-3 p-3 bg-bg-secondary border border-border-primary rounded-full w-14 h-14 flex items-center justify-center">
                <Target className="h-6 w-6 text-text-muted" />
              </div>
              <h3 className="text-base font-medium text-text-primary mb-1">No Strategies Yet</h3>
              <p className="text-xs text-text-secondary mb-5">
                Create your first strategy to organize trades
              </p>
              <Button size="sm" onClick={onAddStrategy}>
                <Plus className="h-3.5 w-3.5" />
                Create Strategy
              </Button>
            </Card>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {tags.map((tag) => (
            <div
              key={tag.id}
              className="bg-bg-card border border-border-primary rounded-xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="px-2.5 py-0.5 rounded bg-bg-secondary border text-xs font-medium truncate"
                  style={{
                    borderColor: `${tag.color}66`,
                    color: tag.color,
                  }}
                >
                  {tag.name}
                </span>
                <span className="text-xs text-text-secondary font-mono tabular-nums whitespace-nowrap">
                  {tag.tradeCount} trade{tag.tradeCount !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onEditTag(tag)}
                  aria-label={`Edit ${tag.name}`}
                  className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-secondary transition-colors cursor-pointer"
                >
                  <Edit className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTag(tag)}
                  aria-label={`Delete ${tag.name}`}
                  className="p-1.5 rounded-lg text-text-secondary hover:text-accent-danger hover:bg-bg-secondary transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {tags.length === 0 && (
            <Card variant="outlined" className="col-span-full text-center py-12">
              <div className="mx-auto mb-3 p-3 bg-bg-secondary border border-border-primary rounded-full w-14 h-14 flex items-center justify-center">
                <TagIcon className="h-6 w-6 text-text-muted" />
              </div>
              <h3 className="text-base font-medium text-text-primary mb-1">No Tags Yet</h3>
              <p className="text-xs text-text-secondary mb-5">
                Create tags to categorize your trades
              </p>
              <Button size="sm" onClick={onAddTag}>
                <Plus className="h-3.5 w-3.5" />
                Create Tag
              </Button>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
