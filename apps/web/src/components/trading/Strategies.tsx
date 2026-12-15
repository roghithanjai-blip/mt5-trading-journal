import { useState } from 'react';
import { Tag } from '@/types';
import { StrategyStats } from '@/lib/journal-store';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { formatCurrency, formatPercent, formatNumber, cn } from '@/lib/utils';
import { Plus, Edit, Trash2, Target, Trophy } from 'lucide-react';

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Strategies &amp; Tags</h1>
          <p className="text-text-secondary mt-1">
            Organize your playbook and measure strategy performance from your recorded trades
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={activeTab === 'strategies' ? onAddStrategy : onAddTag}
          >
            <Plus className="h-4 w-4 mr-2" />
            Add {activeTab === 'strategies' ? 'Strategy' : 'Tag'}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-bg-secondary rounded-lg p-1">
        <button
          type="button"
          onClick={() => setActiveTab('strategies')}
          className={cn(
            'flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors',
            activeTab === 'strategies'
              ? 'bg-bg-card text-text-primary shadow-sm'
              : 'text-text-secondary hover:text-text-primary'
          )}
        >
          <Target className="h-4 w-4 mr-2 inline" />
          Strategies ({strategies.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tags')}
          className={cn(
            'flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors',
            activeTab === 'tags'
              ? 'bg-bg-card text-text-primary shadow-sm'
              : 'text-text-secondary hover:text-text-primary'
          )}
        >
          <Trophy className="h-4 w-4 mr-2 inline" />
          Tags ({tags.length})
        </button>
      </div>

      {activeTab === 'strategies' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {strategies.map((strategy) => (
            <Card key={strategy.id} variant="default">
              <CardHeader className="flex flex-row items-start justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="p-2 rounded-lg"
                    style={{ backgroundColor: `${strategy.color}20` }}
                  >
                    <Target className="h-5 w-5" style={{ color: strategy.color }} />
                  </div>
                  <div>
                    <CardTitle className="text-base">{strategy.name}</CardTitle>
                    <p className="text-xs text-text-secondary">
                      {strategy.description || 'No description'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEditStrategy(strategy)}
                    aria-label={`Edit ${strategy.name}`}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDeleteStrategy(strategy)}
                    aria-label={`Delete ${strategy.name}`}
                    className="text-accent-danger hover:text-accent-danger/80"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 bg-bg-secondary/50 rounded-lg text-center">
                    <p className="text-xs text-text-secondary uppercase tracking-wider">Trades</p>
                    <p className="text-2xl font-bold font-mono text-text-primary">
                      {strategy.tradeCount}
                    </p>
                  </div>
                  <div className="p-3 bg-bg-secondary/50 rounded-lg text-center">
                    <p className="text-xs text-text-secondary uppercase tracking-wider">Total P&amp;L</p>
                    <p
                      className={cn(
                        'text-lg font-bold font-mono',
                        strategy.totalProfit >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                      )}
                    >
                      {strategy.totalProfit >= 0 ? '+' : ''}
                      {formatCurrency(strategy.totalProfit, currency)}
                    </p>
                  </div>
                  <div className="p-3 bg-bg-secondary/50 rounded-lg text-center">
                    <p className="text-xs text-text-secondary uppercase tracking-wider">Win Rate</p>
                    <p className="text-xl font-bold font-mono text-text-primary">
                      {formatPercent(strategy.winRate)}
                    </p>
                  </div>
                </div>

                <Separator />

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-text-secondary">Avg Win</span>
                    <span className="font-mono text-accent-primary">
                      {strategy.avgWin > 0 ? `+${formatCurrency(strategy.avgWin, currency)}` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-secondary">Avg Loss</span>
                    <span className="font-mono text-accent-danger">
                      {strategy.avgLoss > 0 ? `-${formatCurrency(strategy.avgLoss, currency)}` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-secondary">Profit Factor</span>
                    <span className="font-mono text-text-primary">
                      {strategy.profitFactor !== null ? formatNumber(strategy.profitFactor) : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-secondary">Expectancy</span>
                    <span
                      className={cn(
                        'font-mono',
                        strategy.expectancy >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                      )}
                    >
                      {strategy.expectancy >= 0 ? '+' : ''}
                      {formatCurrency(strategy.expectancy, currency)}
                    </span>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="border-t border-border-primary">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => onEditStrategy(strategy)}
                >
                  Edit Strategy
                </Button>
              </CardFooter>
            </Card>
          ))}

          {strategies.length === 0 && (
            <Card variant="outlined" className="col-span-full text-center py-12">
              <div className="mx-auto mb-4 p-3 bg-bg-tertiary rounded-full w-16 h-16 flex items-center justify-center">
                <Target className="h-8 w-8 text-text-muted" />
              </div>
              <h3 className="text-lg font-medium text-text-primary mb-2">No Strategies Yet</h3>
              <p className="text-text-secondary mb-6">
                Create your first strategy to organize trades
              </p>
              <Button onClick={onAddStrategy} size="lg">
                <Plus className="h-4 w-4 mr-2" />
                Create Strategy
              </Button>
            </Card>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tags.map((tag) => (
            <Card key={tag.id} variant="default" className="flex flex-row items-center p-4 gap-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: `${tag.color}20` }}
              >
                <Trophy className="h-5 w-5" style={{ color: tag.color }} />
              </div>
              <div className="flex-1 flex items-center justify-between min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  <Badge
                    variant="default"
                    className="text-sm truncate"
                    style={{
                      backgroundColor: `${tag.color}20`,
                      color: tag.color,
                      borderColor: `${tag.color}40`,
                    }}
                  >
                    {tag.name}
                  </Badge>
                  <span className="text-sm text-text-secondary whitespace-nowrap">
                    {tag.tradeCount} trade{tag.tradeCount !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEditTag(tag)}
                    aria-label={`Edit ${tag.name}`}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDeleteTag(tag)}
                    aria-label={`Delete ${tag.name}`}
                    className="text-accent-danger hover:text-accent-danger/80"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {tags.length === 0 && (
            <Card variant="outlined" className="col-span-full text-center py-12">
              <div className="mx-auto mb-4 p-3 bg-bg-tertiary rounded-full w-16 h-16 flex items-center justify-center">
                <Trophy className="h-8 w-8 text-text-muted" />
              </div>
              <h3 className="text-lg font-medium text-text-primary mb-2">No Tags Yet</h3>
              <p className="text-text-secondary mb-6">Create tags to categorize your trades</p>
              <Button onClick={onAddTag} size="lg">
                <Plus className="h-4 w-4 mr-2" />
                Create Tag
              </Button>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
