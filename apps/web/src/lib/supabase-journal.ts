import { Account, Strategy, Tag, Trade } from '@/types';
import { DEFAULT_SETTINGS, JournalSettings } from '@/lib/journal-store';
import { supabase } from '@/lib/supabase';

const SCREENSHOT_BUCKET = 'trade-screenshots';

export interface LoadedSupabaseJournal {
  accounts: Account[];
  strategies: Omit<Strategy, 'tradeCount' | 'totalProfit' | 'winRate'>[];
  tags: Omit<Tag, 'tradeCount'>[];
  trades: Trade[];
  settings: JournalSettings;
  signedUrlMap: Record<string, string>;
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

function mapAccountRow(row: any): Account {
  return {
    id: row.id,
    name: row.name,
    broker: row.broker,
    currency: row.currency,
    balance: Number(row.balance),
    equity: Number(row.equity),
    marginUsed: Number(row.margin_used),
    marginFree: Number(row.margin_free),
    leverage: Number(row.leverage),
    isActive: Boolean(row.is_active),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function mapStrategyRow(
  row: any
): Omit<Strategy, 'tradeCount' | 'totalProfit' | 'winRate'> {
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    color: row.color || '#10b981',
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function mapTagRow(row: any): Omit<Tag, 'tradeCount'> {
  return {
    id: row.id,
    name: row.name,
    color: row.color || '#3b82f6',
    createdAt: new Date(row.created_at),
  };
}

function mapSettingsRow(row: any, fallbackEmail?: string): JournalSettings {
  if (!row) {
    return {
      ...DEFAULT_SETTINGS,
      email: fallbackEmail || DEFAULT_SETTINGS.email,
    };
  }
  return {
    fullName: row.full_name ?? DEFAULT_SETTINGS.fullName,
    email: row.email || fallbackEmail || DEFAULT_SETTINGS.email,
    timezone: row.timezone ?? DEFAULT_SETTINGS.timezone,
    baseCurrency: row.base_currency ?? DEFAULT_SETTINGS.baseCurrency,
    tradingName: row.trading_name ?? DEFAULT_SETTINGS.tradingName,
    defaultVolume: row.default_volume ?? DEFAULT_SETTINGS.defaultVolume,
    defaultRisk: row.default_risk ?? DEFAULT_SETTINGS.defaultRisk,
    commissionPerLot: row.commission_per_lot ?? DEFAULT_SETTINGS.commissionPerLot,
    autoCalculatePnl: row.auto_calculate_pnl ?? DEFAULT_SETTINGS.autoCalculatePnl,
    confirmCloseTrades: row.confirm_close_trades ?? DEFAULT_SETTINGS.confirmCloseTrades,
  };
}

async function dataUrlToBlob(dataUrl: string): Promise<{ blob: Blob; ext: string; mime: string }> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const mime = blob.type || 'image/webp';
  const ext = mime.includes('png') ? 'png' : mime.includes('jpeg') ? 'jpg' : 'webp';
  return { blob, ext, mime };
}

export async function resolveSignedScreenshotUrls(
  paths: string[]
): Promise<Record<string, string>> {
  const client = requireClient();
  const storagePaths = paths.filter((p) => p && !p.startsWith('data:') && !p.startsWith('http'));
  if (storagePaths.length === 0) return {};

  const { data, error } = await client.storage
    .from(SCREENSHOT_BUCKET)
    .createSignedUrls(storagePaths, 3600);

  if (error || !data) return {};

  const map: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      map[item.path] = item.signedUrl;
    }
  }
  return map;
}

export async function uploadScreenshotUrls(
  userId: string,
  tradeId: string,
  urls: string[]
): Promise<string[]> {
  const client = requireClient();
  const storedPaths: string[] = [];

  for (const url of urls) {
    if (!url) continue;
    if (url.startsWith('data:')) {
      const { blob, ext, mime } = await dataUrlToBlob(url);
      const path = `${userId}/${tradeId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await client.storage.from(SCREENSHOT_BUCKET).upload(path, blob, {
        contentType: mime,
        upsert: true,
      });
      if (error) throw error;
      storedPaths.push(path);
    } else {
      storedPaths.push(url);
    }
  }

  return storedPaths;
}

export async function loadUserJournal(
  userId: string,
  userEmail?: string
): Promise<LoadedSupabaseJournal> {
  const client = requireClient();

  const [accountsRes, strategiesRes, tagsRes, tradesRes, tradeTagsRes, settingsRes] =
    await Promise.all([
      client.from('trading_accounts').select('*').order('created_at', { ascending: true }),
      client.from('strategies').select('*').order('created_at', { ascending: true }),
      client.from('tags').select('*').order('created_at', { ascending: true }),
      client.from('trades').select('*').order('entry_time', { ascending: false }),
      client.from('trade_tags').select('trade_id, tag_id'),
      client.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    ]);

  if (accountsRes.error) throw accountsRes.error;
  if (strategiesRes.error) throw strategiesRes.error;
  if (tagsRes.error) throw tagsRes.error;
  if (tradesRes.error) throw tradesRes.error;
  if (tradeTagsRes.error) throw tradeTagsRes.error;
  if (settingsRes.error) throw settingsRes.error;

  const tagLinks = new Map<string, string[]>();
  for (const link of tradeTagsRes.data || []) {
    const existing = tagLinks.get(link.trade_id) || [];
    existing.push(link.tag_id);
    tagLinks.set(link.trade_id, existing);
  }

  const allPaths: string[] = [];
  const trades: Trade[] = (tradesRes.data || []).map((row: any) => {
    const urls: string[] = Array.isArray(row.screenshot_urls) ? row.screenshot_urls : [];
    allPaths.push(...urls);
    return {
      id: row.id,
      accountId: row.account_id,
      symbol: row.symbol,
      direction: row.direction,
      entryPrice: Number(row.entry_price),
      exitPrice: row.exit_price !== null ? Number(row.exit_price) : null,
      volume: Number(row.volume),
      entryTime: new Date(row.entry_time),
      exitTime: row.exit_time ? new Date(row.exit_time) : null,
      commission: Number(row.commission ?? 0),
      swap: Number(row.swap ?? 0),
      profit: row.profit !== null ? Number(row.profit) : null,
      profitCurrency: row.profit_currency || 'USD',
      status: row.status,
      strategyId: row.strategy_id || null,
      tags: tagLinks.get(row.id) || [],
      notes: row.notes || '',
      screenshotUrls: urls,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  });

  const signedUrlMap = await resolveSignedScreenshotUrls(allPaths);

  return {
    accounts: (accountsRes.data || []).map(mapAccountRow),
    strategies: (strategiesRes.data || []).map(mapStrategyRow),
    tags: (tagsRes.data || []).map(mapTagRow),
    trades,
    settings: mapSettingsRow(settingsRes.data, userEmail),
    signedUrlMap,
  };
}

export async function createAccountRecord(
  userId: string,
  input: {
    name: string;
    broker: string;
    currency: string;
    balance: number;
    equity: number;
    leverage: number;
    isActive: boolean;
  }
): Promise<Account> {
  const client = requireClient();
  const { data, error } = await client
    .from('trading_accounts')
    .insert({
      user_id: userId,
      name: input.name,
      broker: input.broker,
      currency: input.currency,
      balance: input.balance,
      equity: input.equity,
      margin_used: 0,
      margin_free: input.equity,
      leverage: input.leverage,
      is_active: input.isActive,
    })
    .select('*')
    .single();
  if (error) throw error;
  return mapAccountRow(data);
}

export async function updateAccountRecord(
  accountId: string,
  input: {
    name: string;
    broker: string;
    currency: string;
    balance: number;
    equity: number;
    leverage: number;
    isActive: boolean;
    marginUsed: number;
  }
): Promise<Account> {
  const client = requireClient();
  const { data, error } = await client
    .from('trading_accounts')
    .update({
      name: input.name,
      broker: input.broker,
      currency: input.currency,
      balance: input.balance,
      equity: input.equity,
      margin_free: input.equity - input.marginUsed,
      leverage: input.leverage,
      is_active: input.isActive,
      updated_at: new Date().toISOString(),
    })
    .eq('id', accountId)
    .select('*')
    .single();
  if (error) throw error;
  return mapAccountRow(data);
}

export async function deleteAccountRecord(accountId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('trading_accounts').delete().eq('id', accountId);
  if (error) throw error;
}

export async function createStrategyRecord(
  userId: string,
  input: { name: string; description: string; color: string }
): Promise<Omit<Strategy, 'tradeCount' | 'totalProfit' | 'winRate'>> {
  const client = requireClient();
  const { data, error } = await client
    .from('strategies')
    .insert({
      user_id: userId,
      name: input.name,
      description: input.description,
      color: input.color,
    })
    .select('*')
    .single();
  if (error) throw error;
  return mapStrategyRow(data);
}

export async function updateStrategyRecord(
  strategyId: string,
  input: { name: string; description: string; color: string }
): Promise<Omit<Strategy, 'tradeCount' | 'totalProfit' | 'winRate'>> {
  const client = requireClient();
  const { data, error } = await client
    .from('strategies')
    .update({
      name: input.name,
      description: input.description,
      color: input.color,
      updated_at: new Date().toISOString(),
    })
    .eq('id', strategyId)
    .select('*')
    .single();
  if (error) throw error;
  return mapStrategyRow(data);
}

export async function deleteStrategyRecord(strategyId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('strategies').delete().eq('id', strategyId);
  if (error) throw error;
}

export async function createTagRecord(
  userId: string,
  input: { name: string; color: string }
): Promise<Omit<Tag, 'tradeCount'>> {
  const client = requireClient();
  const { data, error } = await client
    .from('tags')
    .insert({
      user_id: userId,
      name: input.name,
      color: input.color,
    })
    .select('*')
    .single();
  if (error) throw error;
  return mapTagRow(data);
}

export async function updateTagRecord(
  tagId: string,
  input: { name: string; color: string }
): Promise<Omit<Tag, 'tradeCount'>> {
  const client = requireClient();
  const { data, error } = await client
    .from('tags')
    .update({
      name: input.name,
      color: input.color,
    })
    .eq('id', tagId)
    .select('*')
    .single();
  if (error) throw error;
  return mapTagRow(data);
}

export async function deleteTagRecord(tagId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('tags').delete().eq('id', tagId);
  if (error) throw error;
}

export async function upsertTradeRecord(
  userId: string,
  trade: Omit<Trade, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<{ trade: Trade; signedUrlMap: Record<string, string> }> {
  const client = requireClient();
  const tradeId = trade.id || crypto.randomUUID();
  const storedPaths = await uploadScreenshotUrls(userId, tradeId, trade.screenshotUrls);

  const payload = {
    id: tradeId,
    user_id: userId,
    account_id: trade.accountId,
    symbol: trade.symbol,
    direction: trade.direction,
    entry_price: trade.entryPrice,
    exit_price: trade.exitPrice,
    volume: trade.volume,
    entry_time: trade.entryTime.toISOString(),
    exit_time: trade.exitTime ? trade.exitTime.toISOString() : null,
    commission: trade.commission,
    swap: trade.swap,
    profit: trade.profit,
    profit_currency: trade.profitCurrency,
    status: trade.status,
    strategy_id: trade.strategyId,
    notes: trade.notes,
    screenshot_urls: storedPaths,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await client
    .from('trades')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single();
  if (error) throw error;

  // Replace trade_tags links cleanly
  const { error: delTagsError } = await client
    .from('trade_tags')
    .delete()
    .eq('trade_id', tradeId);
  if (delTagsError) throw delTagsError;

  if (trade.tags.length > 0) {
    const { error: insTagsError } = await client.from('trade_tags').insert(
      trade.tags.map((tagId) => ({
        trade_id: tradeId,
        tag_id: tagId,
        user_id: userId,
      }))
    );
    if (insTagsError) throw insTagsError;
  }

  const signedUrlMap = await resolveSignedScreenshotUrls(storedPaths);

  return {
    trade: {
      id: data.id,
      accountId: data.account_id,
      symbol: data.symbol,
      direction: data.direction as Trade['direction'],
      entryPrice: Number(data.entry_price),
      exitPrice: data.exit_price !== null ? Number(data.exit_price) : null,
      volume: Number(data.volume),
      entryTime: new Date(data.entry_time),
      exitTime: data.exit_time ? new Date(data.exit_time) : null,
      commission: Number(data.commission ?? 0),
      swap: Number(data.swap ?? 0),
      profit: data.profit !== null ? Number(data.profit) : null,
      profitCurrency: data.profit_currency || 'USD',
      status: data.status as Trade['status'],
      strategyId: data.strategy_id || null,
      tags: trade.tags,
      notes: data.notes || '',
      screenshotUrls: storedPaths,
      createdAt: new Date(data.created_at),
      updatedAt: new Date(data.updated_at),
    },
    signedUrlMap,
  };
}

export async function deleteTradeRecord(trade: Trade): Promise<void> {
  const client = requireClient();
  const storagePaths = trade.screenshotUrls.filter(
    (p) => p && !p.startsWith('data:') && !p.startsWith('http')
  );
  if (storagePaths.length > 0) {
    await client.storage.from(SCREENSHOT_BUCKET).remove(storagePaths);
  }
  const { error } = await client.from('trades').delete().eq('id', trade.id);
  if (error) throw error;
}

export async function clearAllUserTrades(userId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('trades').delete().eq('user_id', userId);
  if (error) throw error;
}

export async function saveUserSettingsRecord(
  userId: string,
  settings: JournalSettings
): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('user_settings').upsert(
    {
      user_id: userId,
      full_name: settings.fullName,
      email: settings.email,
      timezone: settings.timezone,
      base_currency: settings.baseCurrency,
      trading_name: settings.tradingName,
      default_volume: settings.defaultVolume,
      default_risk: settings.defaultRisk,
      commission_per_lot: settings.commissionPerLot,
      auto_calculate_pnl: settings.autoCalculatePnl,
      confirm_close_trades: settings.confirmCloseTrades,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) throw error;
}
