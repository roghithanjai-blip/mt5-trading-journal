import { Account } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatNumber, cn } from '@/lib/utils';
import { Plus, Edit, Trash2 } from 'lucide-react';

interface TradingAccountsProps {
  accounts: Account[];
  currentAccountId: string | null;
  isAllAccounts?: boolean;
  onSelectAccount: (accountId: string) => void;
  onAddAccount: () => void;
  onEditAccount: (account: Account) => void;
  onDeleteAccount?: (account: Account) => void;
}

export function TradingAccounts({
  accounts,
  currentAccountId,
  isAllAccounts = false,
  onSelectAccount,
  onAddAccount,
  onEditAccount,
  onDeleteAccount,
}: TradingAccountsProps) {
  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const totalEquity = accounts.reduce((sum, a) => sum + a.equity, 0);
  const totalFloating = totalEquity - totalBalance;
  const activeCount = accounts.filter((a) => a.isActive).length;
  const summaryCurrency = accounts[0]?.currency || 'USD';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
            Trading Accounts
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Run multiple MT5 &amp; broker accounts simultaneously or focus on one
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {accounts.length > 1 && (
            <Button
              variant={isAllAccounts ? 'primary' : 'outline'}
              size="sm"
              onClick={() => onSelectAccount('all')}
            >
              {isAllAccounts ? 'Viewing All Accounts' : `View All (${accounts.length})`}
            </Button>
          )}
          <Button size="sm" onClick={onAddAccount}>
            <Plus className="h-3.5 w-3.5" />
            Add Account
          </Button>
        </div>
      </div>

      {/* Summary Banner */}
      {accounts.length > 0 && (
        <Card padding="sm" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <p className="text-[11px] font-medium text-text-secondary uppercase tracking-wider">
              Total Balance
            </p>
            <p className="text-lg font-semibold font-mono tabular-nums text-text-primary mt-1">
              {formatCurrency(totalBalance, summaryCurrency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-text-secondary uppercase tracking-wider">
              Total Equity
            </p>
            <p className="text-lg font-semibold font-mono tabular-nums text-text-primary mt-1">
              {formatCurrency(totalEquity, summaryCurrency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-text-secondary uppercase tracking-wider">
              Floating P&amp;L
            </p>
            <p
              className={cn(
                'text-lg font-semibold font-mono tabular-nums mt-1',
                totalFloating >= 0 ? 'text-accent-primary' : 'text-accent-danger'
              )}
            >
              {totalFloating >= 0 ? '+' : ''}
              {formatCurrency(totalFloating, summaryCurrency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-text-secondary uppercase tracking-wider">
              Active Workspaces
            </p>
            <p className="text-lg font-semibold font-mono tabular-nums text-text-primary mt-1">
              {activeCount} / {accounts.length}
            </p>
          </div>
        </Card>
      )}

      {/* Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {accounts.map((account) => {
          const isSelected = currentAccountId === account.id;
          const marginLevel =
            account.marginUsed > 0 ? (account.equity / account.marginUsed) * 100 : 0;
          const floating = account.equity - account.balance;

          return (
            <article
              key={account.id}
              className={cn(
                'bg-bg-card border rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors duration-150',
                isSelected ? 'border-text-primary' : 'border-border-primary'
              )}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-border-primary">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-[15px] font-semibold text-text-primary truncate">
                      {account.name}
                    </h2>
                    {isSelected && (
                      <span className="px-2 py-0.5 rounded bg-cta-primary text-cta-text text-[11px] font-medium">
                        Selected
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-secondary mt-0.5">
                    {account.broker} • {account.currency}
                  </p>
                </div>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-lg bg-bg-secondary border border-border-primary text-[11px] font-medium shrink-0',
                    account.isActive ? 'text-accent-primary' : 'text-text-secondary'
                  )}
                >
                  {account.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              {/* Key Metrics */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-3 pb-2.5 border-b border-border-primary">
                  <div>
                    <span className="text-[11px] font-medium text-text-secondary">Balance</span>
                    <p className="font-mono tabular-nums text-base font-semibold text-text-primary mt-0.5">
                      {formatCurrency(account.balance, account.currency)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-medium text-text-secondary">Equity</span>
                    <p className="font-mono tabular-nums text-base font-semibold text-text-primary mt-0.5">
                      {formatCurrency(account.equity, account.currency)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">Floating P&amp;L</span>
                  <span
                    className={cn(
                      'font-mono tabular-nums font-medium',
                      floating >= 0 ? 'text-accent-primary' : 'text-accent-danger'
                    )}
                  >
                    {floating >= 0 ? '+' : ''}
                    {formatCurrency(floating, account.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">Margin Level</span>
                  <span className="font-mono tabular-nums text-text-primary">
                    {marginLevel > 0 ? `${formatNumber(marginLevel)}%` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">Free Margin</span>
                  <span className="font-mono tabular-nums text-text-primary">
                    {formatCurrency(account.marginFree, account.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">Used Margin</span>
                  <span className="font-mono tabular-nums text-text-primary">
                    {formatCurrency(account.marginUsed, account.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">Leverage</span>
                  <span className="font-mono tabular-nums text-text-primary">
                    1:{account.leverage}
                  </span>
                </div>
              </div>

              {/* Footer Action Row */}
              <div className="flex items-center gap-2 pt-3 border-t border-border-primary">
                <Button
                  variant={isSelected ? 'primary' : 'secondary'}
                  size="sm"
                  className="flex-1"
                  onClick={() => onSelectAccount(account.id)}
                  disabled={isSelected}
                >
                  {isSelected ? 'Selected' : 'Select Account'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onEditAccount(account)}
                  aria-label={`Edit ${account.name}`}
                >
                  <Edit className="h-3.5 w-3.5 sm:hidden" />
                  <span>Edit</span>
                </Button>
                {onDeleteAccount && accounts.length > 1 && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => onDeleteAccount(account)}
                    aria-label={`Delete ${account.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5 sm:hidden" />
                    <span>Delete</span>
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {accounts.length === 0 && (
        <Card variant="outlined" className="text-center py-12">
          <div className="mx-auto mb-4 p-3 bg-bg-secondary border border-border-primary rounded-full w-14 h-14 flex items-center justify-center">
            <Plus className="h-6 w-6 text-text-muted" />
          </div>
          <h3 className="text-base font-medium text-text-primary mb-1">No Trading Accounts</h3>
          <p className="text-xs text-text-secondary mb-5">
            Add your first trading account to start journaling
          </p>
          <Button onClick={onAddAccount}>
            <Plus className="h-4 w-4" />
            Add Your First Account
          </Button>
        </Card>
      )}
    </div>
  );
}
