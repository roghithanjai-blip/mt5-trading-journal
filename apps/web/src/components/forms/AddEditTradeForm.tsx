import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Trade } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectOption } from '@/components/ui/Select';
import { Label } from '@/components/ui/Label';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Separator } from '@/components/ui/Separator';
import { X } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { TradeScreenshot } from './TradeScreenshot';
import { blobToDataUrl } from '@/lib/screenshot-compression';
import { calculateTradeProfit } from '@/lib/journal-store';

const parseOptionalNumber = (value: unknown): number | null => {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
};

const parseRequiredNumber = (value: unknown): number => {
  if (value === '' || value === null || value === undefined) return NaN;
  return Number(value);
};

const tradeSchema = z
  .object({
    accountId: z.string().min(1, 'Account is required'),
    symbol: z.string().trim().min(1, 'Symbol is required').max(20),
    direction: z.enum(['long', 'short']),
    entryPrice: z
      .number({ error: 'Entry price is required' })
      .positive('Entry price must be positive'),
    exitPrice: z
      .number({ error: 'Exit price must be a valid number' })
      .positive('Exit price must be positive')
      .nullable()
      .optional(),
    volume: z
      .number({ error: 'Volume is required' })
      .positive('Volume must be positive'),
    entryTime: z.string().min(1, 'Entry time is required'),
    exitTime: z.string().optional().nullable(),
    commission: z.number().min(0, 'Commission cannot be negative'),
    swap: z.number(),
    profit: z.number().nullable().optional(),
    status: z.enum(['open', 'closed', 'cancelled']),
    strategyId: z.string().optional().nullable(),
    tags: z.array(z.string()),
    notes: z.string().optional(),
    screenshot: z.any().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'closed' && (data.exitPrice === null || data.exitPrice === undefined) && (data.profit === null || data.profit === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Closed trades need either an Exit Price or a Net P&L',
        path: ['exitPrice'],
      });
    }
  });

export type TradeFormSubmitPayload = Omit<z.infer<typeof tradeSchema>, 'screenshot'> & {
  screenshotUrls: string[];
};

interface AddEditTradeFormProps {
  initialData?: Partial<Trade>;
  defaultAccountId?: string;
  onSubmit: (data: TradeFormSubmitPayload) => void;
  onCancel: () => void;
  isLoading?: boolean;
  accounts: { id: string; name: string; currency: string }[];
  strategies: { id: string; name: string; color: string }[];
  availableTags: { id: string; name: string; color: string }[];
  availableSymbols: string[];
  initialScreenshot?: string | null;
  initialScreenshotPreview?: string | null;
}

function toLocalDateTimeInput(date?: Date | string | null): string {
  const d = date ? new Date(date) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AddEditTradeForm({
  initialData,
  defaultAccountId,
  onSubmit,
  onCancel,
  isLoading,
  accounts,
  strategies,
  availableTags,
  availableSymbols,
  initialScreenshot,
  initialScreenshotPreview,
}: AddEditTradeFormProps) {
  const isEditing = !!initialData?.id;
  const resolvedInitialScreenshot = initialScreenshot ?? initialData?.screenshotUrls?.[0] ?? null;
  const resolvedPreviewScreenshot = initialScreenshotPreview ?? resolvedInitialScreenshot;
  const [screenshotRemoved, setScreenshotRemoved] = useState(false);

  const form = useForm<z.infer<typeof tradeSchema>>({
    resolver: zodResolver(tradeSchema),
    defaultValues: {
      accountId: initialData?.accountId || defaultAccountId || accounts[0]?.id || '',
      symbol: initialData?.symbol || availableSymbols[0] || 'EURUSD',
      direction: initialData?.direction || 'long',
      entryPrice: initialData?.entryPrice ?? undefined,
      exitPrice: initialData?.exitPrice ?? null,
      volume: initialData?.volume ?? 0.1,
      entryTime: initialData?.entryTime
        ? toLocalDateTimeInput(initialData.entryTime)
        : toLocalDateTimeInput(new Date()),
      exitTime: initialData?.exitTime ? toLocalDateTimeInput(initialData.exitTime) : '',
      commission: initialData?.commission ?? 0,
      swap: initialData?.swap ?? 0,
      profit: initialData?.profit ?? null,
      status: initialData?.status || 'closed',
      strategyId: initialData?.strategyId || '',
      tags: initialData?.tags || [],
      notes: initialData?.notes || '',
      screenshot: null,
    },
  });

  const watchedStatus = useWatch({ control: form.control, name: 'status' });
  const watchedTags = useWatch({ control: form.control, name: 'tags' }) || [];
  const watchedAccountId = useWatch({ control: form.control, name: 'accountId' });
  const watchedSymbol = useWatch({ control: form.control, name: 'symbol' });
  const watchedDirection = useWatch({ control: form.control, name: 'direction' });
  const watchedEntryPrice = useWatch({ control: form.control, name: 'entryPrice' });
  const watchedExitPrice = useWatch({ control: form.control, name: 'exitPrice' });
  const watchedVolume = useWatch({ control: form.control, name: 'volume' });
  const watchedCommission = useWatch({ control: form.control, name: 'commission' });
  const watchedSwap = useWatch({ control: form.control, name: 'swap' });
  const watchedProfit = useWatch({ control: form.control, name: 'profit' });

  const selectedAccount = accounts.find((a) => a.id === watchedAccountId) || accounts[0];
  const currency = selectedAccount?.currency || 'USD';

  const estimatedProfit =
    watchedStatus === 'closed' &&
      typeof watchedEntryPrice === 'number' &&
      !Number.isNaN(watchedEntryPrice) &&
      typeof watchedExitPrice === 'number' &&
      !Number.isNaN(watchedExitPrice) &&
      typeof watchedVolume === 'number' &&
      !Number.isNaN(watchedVolume)
      ? calculateTradeProfit({
        symbol: watchedSymbol || 'EURUSD',
        direction: watchedDirection || 'long',
        entryPrice: watchedEntryPrice,
        exitPrice: watchedExitPrice,
        volume: watchedVolume,
        commission: Number(watchedCommission) || 0,
        swap: Number(watchedSwap) || 0,
      })
      : null;

  const handleSubmit = async (data: z.infer<typeof tradeSchema>) => {
    let screenshotUrls: string[] = [];
    if (data.screenshot instanceof File) {
      const dataUrl = await blobToDataUrl(data.screenshot);
      screenshotUrls = [dataUrl];
    } else if (!screenshotRemoved && resolvedInitialScreenshot) {
      screenshotUrls = [resolvedInitialScreenshot];
    }

    const computedProfit =
      data.status === 'closed'
        ? data.profit !== null && data.profit !== undefined && !Number.isNaN(data.profit)
          ? Number(data.profit.toFixed(2))
          : calculateTradeProfit({
            symbol: data.symbol.toUpperCase(),
            direction: data.direction,
            entryPrice: data.entryPrice,
            exitPrice: data.exitPrice ?? null,
            volume: data.volume,
            commission: data.commission,
            swap: data.swap,
          })
        : null;

    const submitData: TradeFormSubmitPayload = {
      accountId: data.accountId,
      symbol: data.symbol.trim().toUpperCase(),
      direction: data.direction,
      entryPrice: data.entryPrice,
      exitPrice: data.status === 'open' ? null : data.exitPrice ?? null,
      volume: data.volume,
      entryTime: data.entryTime,
      exitTime:
        data.status === 'open'
          ? null
          : data.exitTime || toLocalDateTimeInput(new Date()),
      commission: data.commission,
      swap: data.swap,
      profit: computedProfit,
      status: data.status,
      strategyId: data.strategyId || null,
      tags: data.tags || [],
      notes: data.notes || '',
      screenshotUrls,
    };

    onSubmit(submitData);
  };

  const accountOptions: SelectOption[] = accounts.map((acc) => ({
    value: acc.id,
    label: `${acc.name} (${acc.currency})`,
  }));

  const strategyOptions: SelectOption[] = [
    { value: '', label: 'No Strategy' },
    ...strategies.map((s) => ({ value: s.id, label: s.name })),
  ];

  const directionOptions: SelectOption[] = [
    { value: 'long', label: 'Long (Buy)' },
    { value: 'short', label: 'Short (Sell)' },
  ];

  const statusOptions: SelectOption[] = [
    { value: 'closed', label: 'Closed' },
    { value: 'open', label: 'Open' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
      <Card padding="none" className="border-0">
        <CardHeader className="flex flex-row items-center justify-between px-6 py-4 border-b border-border-primary mb-0">
          <div>
            <CardTitle className="text-base">{isEditing ? 'Edit Trade' : 'Log New Trade'}</CardTitle>
            <p className="text-xs text-text-secondary mt-0.5">
              Record execution parameters, strategy context, and chart proof
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-secondary transition-colors cursor-pointer"
            aria-label="Close trade form"
          >
            <X className="h-4 w-4" />
          </button>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="accountId">Trading Account *</Label>
              <Select
                id="accountId"
                options={accountOptions}
                {...form.register('accountId')}
              />
              {form.formState.errors.accountId && (
                <p className="mt-1 text-sm text-accent-danger">
                  {form.formState.errors.accountId.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="symbol">Symbol *</Label>
              <Input
                id="symbol"
                list="mt5-symbols"
                placeholder="e.g. EURUSD, XAUUSD, NAS100"
                {...form.register('symbol')}
              />
              <datalist id="mt5-symbols">
                {availableSymbols.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              {form.formState.errors.symbol && (
                <p className="mt-1 text-sm text-accent-danger">
                  {form.formState.errors.symbol.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="direction">Direction *</Label>
              <Select
                id="direction"
                options={directionOptions}
                {...form.register('direction')}
              />
            </div>

            <div>
              <Label htmlFor="status">Status *</Label>
              <Select
                id="status"
                options={statusOptions}
                {...form.register('status')}
              />
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="entryPrice">Entry Price *</Label>
              <Input
                id="entryPrice"
                type="number"
                step="any"
                placeholder="1.08500"
                {...form.register('entryPrice', { setValueAs: parseRequiredNumber })}
              />
              {form.formState.errors.entryPrice && (
                <p className="mt-1 text-sm text-accent-danger">
                  {form.formState.errors.entryPrice.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="exitPrice">Exit Price</Label>
              <Input
                id="exitPrice"
                type="number"
                step="any"
                placeholder="1.09100"
                disabled={watchedStatus === 'open'}
                {...form.register('exitPrice', { setValueAs: parseOptionalNumber })}
              />
              {form.formState.errors.exitPrice && (
                <p className="mt-1 text-sm text-accent-danger">
                  {form.formState.errors.exitPrice.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="volume">Volume (Lots) *</Label>
              <Input
                id="volume"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.10"
                {...form.register('volume', { setValueAs: parseRequiredNumber })}
              />
              {form.formState.errors.volume && (
                <p className="mt-1 text-sm text-accent-danger">
                  {form.formState.errors.volume.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="entryTime">Entry Time *</Label>
              <Input
                id="entryTime"
                type="datetime-local"
                {...form.register('entryTime')}
              />
              {form.formState.errors.entryTime && (
                <p className="mt-1 text-sm text-accent-danger">
                  {form.formState.errors.entryTime.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="exitTime">Exit Time</Label>
              <Input
                id="exitTime"
                type="datetime-local"
                disabled={watchedStatus === 'open'}
                {...form.register('exitTime')}
              />
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Label htmlFor="commission">Commission</Label>
              <Input
                id="commission"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                {...form.register('commission', {
                  setValueAs: (v) => (v === '' || Number.isNaN(Number(v)) ? 0 : Number(v)),
                })}
              />
            </div>

            <div>
              <Label htmlFor="swap">Swap</Label>
              <Input
                id="swap"
                type="number"
                step="0.01"
                placeholder="0.00"
                {...form.register('swap', {
                  setValueAs: (v) => (v === '' || Number.isNaN(Number(v)) ? 0 : Number(v)),
                })}
              />
            </div>

            <div>
              <Label htmlFor="profit">
                Net P&amp;L ({currency})
              </Label>
              <Input
                id="profit"
                type="number"
                step="0.01"
                disabled={watchedStatus !== 'closed'}
                placeholder={
                  estimatedProfit !== null ? String(estimatedProfit) : 'Auto from price'
                }
                {...form.register('profit', { setValueAs: parseOptionalNumber })}
              />
              <p className="mt-1 text-xs text-text-muted">
                {watchedStatus !== 'closed'
                  ? 'Available when closed'
                  : watchedProfit !== null && watchedProfit !== undefined
                    ? 'Using manual Net P&L'
                    : estimatedProfit !== null
                      ? `Est: ${estimatedProfit >= 0 ? '+' : ''}${formatCurrency(estimatedProfit, currency)}`
                      : 'Leave blank to auto-calculate'}
              </p>
            </div>

            <div>
              <Label htmlFor="strategyId">Strategy</Label>
              <Select
                id="strategyId"
                options={strategyOptions}
                {...form.register('strategyId')}
              />
            </div>
          </div>

          <div>
            <Label>Tags</Label>
            <div className="flex flex-wrap gap-2 mt-1.5">
              {availableTags.map((tag) => {
                const isSelected = watchedTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => {
                      const nextTags = isSelected
                        ? watchedTags.filter((t) => t !== tag.id)
                        : [...watchedTags, tag.id];
                      form.setValue('tags', nextTags, { shouldDirty: true });
                    }}
                    style={
                      isSelected
                        ? {
                          backgroundColor: `${tag.color}25`,
                          color: tag.color,
                          borderColor: tag.color,
                        }
                        : undefined
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                      !isSelected &&
                      'bg-bg-tertiary text-text-secondary border-border-secondary hover:text-text-primary'
                    )}
                  >
                    {tag.name}
                    {isSelected && <X className="h-3 w-3" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label htmlFor="notes">Trade Notes &amp; Reflections</Label>
            <textarea
              id="notes"
              {...form.register('notes')}
              className="w-full px-3 py-2 bg-bg-secondary border border-border-secondary text-sm text-text-primary placeholder-text-muted rounded-lg focus:outline-none focus:border-text-primary min-h-[88px] resize-y"
              rows={3}
              placeholder="Setup rationale, execution quality, emotions, lessons learned..."
            />
          </div>

          <TradeScreenshot
            initialScreenshot={screenshotRemoved ? null : resolvedPreviewScreenshot}
            onScreenshotChange={(file) => {
              if (file === null) {
                setScreenshotRemoved(true);
                form.setValue('screenshot', null);
              } else {
                setScreenshotRemoved(false);
                form.setValue('screenshot', file);
              }
            }}
          />
        </CardContent>
        <CardFooter className="px-6 py-4 flex justify-end gap-2.5 border-t border-border-primary bg-bg-secondary mt-0">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" loading={isLoading}>
            {isEditing ? 'Update Trade' : 'Save Trade'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
