-- MT5 Trading Journal — Initial Schema, RLS Policies, and Storage Setup

-- 1. Trading Accounts (multiple MT5 / broker accounts per user)
create table if not exists public.trading_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  broker text not null,
  currency text not null default 'USD',
  balance numeric(14, 2) not null default 0,
  equity numeric(14, 2) not null default 0,
  margin_used numeric(14, 2) not null default 0,
  margin_free numeric(14, 2) not null default 0,
  leverage integer not null default 30,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_trading_accounts_user_id on public.trading_accounts(user_id);

-- 2. Strategies
create table if not exists public.strategies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  description text not null default '',
  color text not null default '#10b981',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_strategies_user_id on public.strategies(user_id);

-- 3. Tags
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  color text not null default '#3b82f6',
  created_at timestamptz not null default now()
);

create index if not exists idx_tags_user_id on public.tags(user_id);

-- 4. Trades
create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  account_id uuid not null references public.trading_accounts(id) on delete cascade,
  symbol text not null,
  direction text not null check (direction in ('long', 'short')),
  entry_price numeric(18, 6) not null,
  exit_price numeric(18, 6),
  volume numeric(12, 4) not null,
  entry_time timestamptz not null,
  exit_time timestamptz,
  commission numeric(12, 2) not null default 0,
  swap numeric(12, 2) not null default 0,
  profit numeric(14, 2),
  profit_currency text not null default 'USD',
  status text not null default 'closed' check (status in ('open', 'closed', 'cancelled')),
  strategy_id uuid references public.strategies(id) on delete set null,
  notes text not null default '',
  screenshot_urls text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_trades_user_entry_time on public.trades(user_id, entry_time desc);
create index if not exists idx_trades_account_id on public.trades(account_id);
create index if not exists idx_trades_strategy_id on public.trades(strategy_id);

-- 5. Trade <-> Tags join table
create table if not exists public.trade_tags (
  trade_id uuid not null references public.trades(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  primary key (trade_id, tag_id)
);

create index if not exists idx_trade_tags_user_id on public.trade_tags(user_id);
create index if not exists idx_trade_tags_tag_id on public.trade_tags(tag_id);

-- 6. User Settings
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  full_name text not null default 'Trader',
  email text not null default '',
  timezone text not null default 'UTC',
  base_currency text not null default 'USD',
  trading_name text not null default 'My Trading Journal',
  default_volume text not null default '0.10',
  default_risk text not null default '1.0',
  commission_per_lot text not null default '7.00',
  auto_calculate_pnl boolean not null default true,
  confirm_close_trades boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Explicit table privileges for authenticated role (keep anon ungranted)
grant select, insert, update, delete on public.trading_accounts to authenticated;
grant select, insert, update, delete on public.strategies to authenticated;
grant select, insert, update, delete on public.tags to authenticated;
grant select, insert, update, delete on public.trades to authenticated;
grant select, insert, delete on public.trade_tags to authenticated;
grant select, insert, update on public.user_settings to authenticated;

-- Enable Row Level Security on all tables
alter table public.trading_accounts enable row level security;
alter table public.strategies enable row level security;
alter table public.tags enable row level security;
alter table public.trades enable row level security;
alter table public.trade_tags enable row level security;
alter table public.user_settings enable row level security;

-- RLS Policies: trading_accounts
create policy "trading_accounts_select_own"
  on public.trading_accounts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "trading_accounts_insert_own"
  on public.trading_accounts for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "trading_accounts_update_own"
  on public.trading_accounts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "trading_accounts_delete_own"
  on public.trading_accounts for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies: strategies
create policy "strategies_select_own"
  on public.strategies for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "strategies_insert_own"
  on public.strategies for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "strategies_update_own"
  on public.strategies for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "strategies_delete_own"
  on public.strategies for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies: tags
create policy "tags_select_own"
  on public.tags for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "tags_insert_own"
  on public.tags for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "tags_update_own"
  on public.tags for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "tags_delete_own"
  on public.tags for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies: trades
create policy "trades_select_own"
  on public.trades for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "trades_insert_own"
  on public.trades for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "trades_update_own"
  on public.trades for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "trades_delete_own"
  on public.trades for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies: trade_tags
create policy "trade_tags_select_own"
  on public.trade_tags for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "trade_tags_insert_own"
  on public.trade_tags for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "trade_tags_delete_own"
  on public.trade_tags for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies: user_settings
create policy "user_settings_select_own"
  on public.user_settings for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_settings_insert_own"
  on public.user_settings for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_settings_update_own"
  on public.user_settings for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Private Storage bucket for trade chart screenshots
insert into storage.buckets (id, name, public)
values ('trade-screenshots', 'trade-screenshots', false)
on conflict (id) do nothing;

create policy "screenshots_select_own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'trade-screenshots'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "screenshots_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'trade-screenshots'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "screenshots_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'trade-screenshots'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'trade-screenshots'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "screenshots_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'trade-screenshots'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
