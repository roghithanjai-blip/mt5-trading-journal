import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(
  value: number | null | undefined,
  currency = 'USD',
  options: Intl.NumberFormatOptions = {}
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  // Use caller-provided fraction digits, or default to 2 for currency
  // If maximumFractionDigits is explicitly set, ensure minimum doesn't exceed it
  const { minimumFractionDigits, maximumFractionDigits, ...restOptions } = options;
  const minDigits = minimumFractionDigits ?? (maximumFractionDigits !== undefined ? Math.min(2, maximumFractionDigits) : 2);
  const maxDigits = maximumFractionDigits ?? 2;
  
  // List of supported ISO 4217 currency codes
  // For unsupported codes (e.g., USDT), fall back to USD but display the code
  const supportedCurrencies = new Set([
    'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD', 'CNY', 'HKD',
    'SGD', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'ILS', 'MXN', 'BRL',
    'ZAR', 'TRY', 'INR', 'KRW', 'THB', 'MYR', 'PHP', 'IDR', 'VND', 'TWD',
    'AED', 'SAR', 'QAR', 'KWD', 'BHD', 'OMR', 'JOD', 'LBP', 'EGP', 'MAD',
    'TND', 'KES', 'NGN', 'GHS', 'UGX', 'TZS', 'ZMW', 'BWP', 'MUR', 'SCR'
  ]);
  
  const isSupported = supportedCurrencies.has(currency);
  const formatCurrency = isSupported ? currency : 'USD';
  
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: formatCurrency,
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
    ...restOptions,
  }).format(value);
  
  // If currency is not supported, append the code for clarity
  if (!isSupported) {
    return `${formatted} ${currency}`;
  }
  
  return formatted;
}

export function formatNumber(
  value: number | null | undefined,
  options: Intl.NumberFormatOptions = {}
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    ...options,
  }).format(value);
}

export function formatPercent(
  value: number | null | undefined,
  options: Intl.NumberFormatOptions = {}
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return new Intl.NumberFormat('en-US', {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    ...options,
  }).format(value / 100);
}

export function formatDate(
  date: Date | string | number | null | undefined,
  options: Intl.DateTimeFormatOptions = {}
): string {
  if (!date) return '—';
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
  }).format(d);
}

export function formatDateTime(
  date: Date | string | number | null | undefined,
  options: Intl.DateTimeFormatOptions = {}
): string {
  if (!date) return '—';
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  }).format(d);
}

export function formatPnL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  const formatted = formatNumber(Math.abs(value));
  const prefix = value >= 0 ? '+' : '-';
  return `${prefix}$${formatted}`;
}

export function pnlColor(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'text-text-muted';
  }
  return value >= 0 ? 'text-accent-primary' : 'text-accent-danger';
}

export function pnlBgColor(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'bg-transparent';
  }
  return value >= 0 ? 'bg-accent-primary/10' : 'bg-accent-danger/10';
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return `${str.slice(0, length)}...`;
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Derive the account holder's possessive journal title (e.g., "Marcus's Journal").
 */
export function resolveAccountHolderName(fullName?: string, email?: string): string {
  const cleanedName = fullName?.trim();
  if (cleanedName && cleanedName.toLowerCase() !== 'trader') {
    const firstToken = cleanedName.split(/\s+/)[0];
    if (firstToken) return firstToken;
  }

  const cleanedEmail = email?.trim();
  if (cleanedEmail && cleanedEmail.toLowerCase() !== 'trader@mt5journal.local') {
    const localPart = cleanedEmail.split('@')[0] || '';
    const firstSegment = localPart.split(/[._-]+/).find(Boolean);
    if (firstSegment) {
      return firstSegment.charAt(0).toUpperCase() + firstSegment.slice(1);
    }
  }

  return 'Trader';
}

export function formatJournalBrandTitle(fullName?: string, email?: string): string {
  return `${resolveAccountHolderName(fullName, email)}'s Journal`;
}

export function getUserInitials(fullName?: string, email?: string): string {
  const cleaned = fullName?.trim();
  if (cleaned && cleaned.toLowerCase() !== 'trader') {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    if (parts[0]) {
      return parts[0].slice(0, 2).toUpperCase();
    }
  }
  const holder = resolveAccountHolderName(fullName, email);
  return holder.slice(0, 2).toUpperCase();
}