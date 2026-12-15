import { Account } from '@/types';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatNumber, cn } from '@/lib/utils';
import { Plus, Settings, DollarSign, Shield, Activity, Trash2 } from 'lucide-react';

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
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Trading Accounts</h1>
          <p className="text-text-secondary mt-1">
            Run multiple MT5 &amp; broker accounts simultaneously or focus on one
          </p>
        </div>
        <div className="flex items-center gap-2">
          {accounts.length > 1 && (
            <Button
              variant={isAllAccounts ? 'primary' : 'outline'}
              onClick={() => onSelectAccount('all')}
            >
              {isAllAccounts ? 'Viewing All Accounts' : `View All (${accounts.length})`}
            </Button>
          )}
          <Button onClick={onAddAccount}>
            <Plus className="h-4 w-4 mr-2" />
            Add Account
          </Button>
        </div>
      </div>

      {/* Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {accounts.map((account) => {
          const isActive = currentAccountId === account.id;
          const marginLevel =
            account.marginUsed > 0 ? (account.equity / account.marginUsed) * 100 : 0;

          return (
            <Card
              key={account.id}
              variant={isActive ? 'elevated' : 'default'}
              className={cn(
                'relative overflow-hidden',
                isActive && 'ring-2 ring-accent-primary/50'
              )}
            >
              {isActive && <div className="absolute top-0 left-0 right-0 h-px bg-accent-primary" />}

              <CardHeader className="flex flex-row items-start justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 flex-wrap">
                    {account.name}
                    {isActive && (
                      <Badge variant="success" size="sm" dot>
                        Active
                      </Badge>
                    )}
                    {!account.isActive && (
                      <Badge variant="outline" size="sm">
                        Inactive
                      </Badge>
                    )}
                  </CardTitle>
                  <p className="text-sm text-text-secondary mt-1">
                    {account.broker} • {account.currency}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEditAccount(account)}
                    aria-label={`Edit ${account.name}`}
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                  {onDeleteAccount && accounts.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeleteAccount(account)}
                      aria-label={`Delete ${account.name}`}
                      className="text-accent-danger hover:text-accent-danger/80"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-bg-secondary/50 rounded-lg">
                    <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                      Balance
                    </p>
                    <p className="text-xl font-bold font-mono text-text-primary mt-1">
                      {formatCurrency(account.balance, account.currency)}
                    </p>
                  </div>
                  <div className="p-3 bg-bg-secondary/50 rounded-lg">
                    <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                      Equity
                    </p>
                    <p className="text-xl font-bold font-mono text-text-primary mt-1">
                      {formatCurrency(account.equity, account.currency)}
                    </p>
                  </div>
                  <div className="p-3 bg-bg-secondary/50 rounded-lg">
                    <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                      Floating P&amp;L
                    </p>
                    <p
                      className={cn(
                        'text-lg font-bold font-mono mt-1',
                        account.equity >= account.balance
                          ? 'text-accent-primary'
                          : 'text-accent-danger'
                      )}
                    >
                      {account.equity >= account.balance ? '+' : ''}
                      {formatCurrency(account.equity - account.balance, account.currency)}
                    </p>
                  </div>
                  <div className="p-3 bg-bg-secondary/50 rounded-lg">
                    <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                      Margin Level
                    </p>
                    <p className="text-xl font-bold font-mono text-text-primary mt-1">
                      {marginLevel > 0 ? `${formatNumber(marginLevel)}%` : 'N/A'}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-border-primary">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-2.5 bg-bg-secondary/50 rounded-lg">
                      <DollarSign className="h-4 w-4 mx-auto text-text-secondary mb-1" />
                      <p className="text-xs text-text-secondary">Free Margin</p>
                      <p className="font-mono text-xs text-text-primary mt-0.5">
                        {formatCurrency(account.marginFree, account.currency)}
                      </p>
                    </div>
                    <div className="p-2.5 bg-bg-secondary/50 rounded-lg">
                      <Shield className="h-4 w-4 mx-auto text-text-secondary mb-1" />
                      <p className="text-xs text-text-secondary">Used Margin</p>
                      <p className="font-mono text-xs text-text-primary mt-0.5">
                        {formatCurrency(account.marginUsed, account.currency)}
                      </p>
                    </div>
                    <div className="p-2.5 bg-bg-secondary/50 rounded-lg">
                      <Activity className="h-4 w-4 mx-auto text-text-secondary mb-1" />
                      <p className="text-xs text-text-secondary">Leverage</p>
                      <p className="font-mono text-xs text-text-primary mt-0.5">
                        1:{account.leverage}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex flex-col sm:flex-row gap-2 border-t border-border-primary">
                <Button
                  variant={isActive ? 'primary' : 'outline'}
                  className="flex-1"
                  onClick={() => onSelectAccount(account.id)}
                  disabled={isActive}
                >
                  {isActive ? 'Selected' : 'Select Account'}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => onEditAccount(account)}>
                  Edit
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      {accounts.length === 0 && (
        <Card variant="outlined" className="text-center py-12">
          <div className="mx-auto mb-4 p-3 bg-bg-tertiary rounded-full w-16 h-16 flex items-center justify-center">
            <Plus className="h-8 w-8 text-text-muted" />
          </div>
          <h3 className="text-lg font-medium text-text-primary mb-2">No Trading Accounts</h3>
          <p className="text-text-secondary mb-6">
            Add your first trading account to start journaling
          </p>
          <Button onClick={onAddAccount} size="lg">
            <Plus className="h-4 w-4 mr-2" />
            Add Your First Account
          </Button>
        </Card>
      )}
    </div>
  );
}
