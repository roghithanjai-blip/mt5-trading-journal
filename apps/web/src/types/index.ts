export interface Account {
  id: string;
  name: string;
  broker: string;
  currency: string;
  balance: number;
  equity: number;
  marginUsed: number;
  marginFree: number;
  leverage: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Trade {
  id: string;
  accountId: string;
  symbol: string;
  direction: 'long' | 'short';
  entryPrice: number;
  exitPrice: number | null;
  volume: number;
  entryTime: Date;
  exitTime: Date | null;
  commission: number;
  swap: number;
  profit: number | null;
  profitCurrency: string;
  status: 'open' | 'closed' | 'cancelled';
  strategyId: string | null;
  tags: string[];
  notes: string;
  screenshotUrls: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Strategy {
  id: string;
  name: string;
  description: string;
  color: string;
  tradeCount: number;
  totalProfit: number;
  winRate: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  tradeCount: number;
  createdAt: Date;
}

export interface DashboardMetrics {
  netPnL: number;
  winRate: number;
  totalTrades: number;
  profitFactor: number | null;
  avgWin: number;
  avgLoss: number;
  maxDrawdown: number;
  sharpeRatio: number | null;
  expectancy: number | null;
}

export interface EquityPoint {
  date: Date;
  equity: number;
  balance: number;
  drawdown: number;
}

export interface DailyPnL {
  date: Date;
  pnl: number;
  trades: number;
}

export interface WinLossDistribution {
  range: string;
  count: number;
  percentage: number;
}

export interface DateRange {
  from: Date;
  to: Date;
}

export interface TradeFilters {
  accountId?: string;
  symbol?: string;
  direction?: 'long' | 'short';
  status?: 'open' | 'closed' | 'cancelled';
  strategyId?: string;
  tags?: string[];
  dateRange?: DateRange;
  search?: string;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type ViewMode = 'dashboard' | 'accounts' | 'trades' | 'analytics' | 'strategies' | 'settings';

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}