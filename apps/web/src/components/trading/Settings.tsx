import { useState, useEffect } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectOption } from '@/components/ui/Select';
import { Separator } from '@/components/ui/Separator';
import { JournalSettings } from '@/lib/journal-store';
import { User, Monitor, Database, Save, Download, RotateCcw, Trash2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SettingsProps {
  settings: JournalSettings;
  isDemoData: boolean;
  onSave: (settings: JournalSettings) => void;
  onExportJson: () => void;
  onResetDemo: () => void;
  onClearTrades: () => void;
}

const CURRENCY_OPTIONS: SelectOption[] = [
  { value: 'USD', label: 'USD — US Dollar' },
  { value: 'EUR', label: 'EUR — Euro' },
  { value: 'GBP', label: 'GBP — British Pound' },
  { value: 'JPY', label: 'JPY — Japanese Yen' },
  { value: 'AUD', label: 'AUD — Australian Dollar' },
  { value: 'CAD', label: 'CAD — Canadian Dollar' },
  { value: 'CHF', label: 'CHF — Swiss Franc' },
  { value: 'USDT', label: 'USDT — Tether' },
];

const TIMEZONE_OPTIONS: SelectOption[] = [
  { value: 'UTC', label: 'UTC' },
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Paris (CET/CEST)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST)' },
  { value: 'Asia/Kolkata', label: 'India (IST)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
];

export function Settings({
  settings,
  isDemoData,
  onSave,
  onExportJson,
  onResetDemo,
  onClearTrades,
}: SettingsProps) {
  const [activeSection, setActiveSection] = useState<'general' | 'trading' | 'data'>('general');
  const [form, setForm] = useState<JournalSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const sections = [
    { id: 'general' as const, label: 'General', icon: User },
    { id: 'trading' as const, label: 'Trading Defaults', icon: Monitor },
    { id: 'data' as const, label: 'Data & Storage', icon: Database },
  ];

  const handleSave = () => {
    onSave(form);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
            Settings
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-0.5">
            Configure your journal profile, defaults, and account data
          </p>
        </div>
        {savedNotice && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-primary/10 border border-accent-primary/30 text-accent-primary text-xs font-medium self-start sm:self-auto">
            <Check className="h-3.5 w-3.5" />
            Changes saved
          </div>
        )}
      </div>

      {/* Mobile Horizontal Pills */}
      <nav aria-label="Settings sections mobile" className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1">
        {sections.map((section) => {
          const isActive = activeSection === section.id;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => setActiveSection(section.id)}
              className={cn(
                'shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150',
                isActive
                  ? 'bg-cta-primary text-cta-text font-semibold'
                  : 'bg-bg-card text-text-secondary border border-border-primary hover:bg-bg-secondary hover:text-text-primary'
              )}
            >
              {section.label}
            </button>
          );
        })}
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-start">
        {/* Desktop Vertical Section Nav */}
        <Card padding="none" className="hidden lg:block lg:col-span-1 p-2">
          <nav aria-label="Settings sections" className="flex flex-col gap-1">
            {sections.map((section) => {
              const Icon = section.icon;
              const isActive = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer',
                    isActive
                      ? 'bg-bg-tertiary text-text-primary font-semibold'
                      : 'text-text-secondary hover:text-text-primary hover:bg-bg-secondary'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{section.label}</span>
                </button>
              );
            })}
          </nav>
        </Card>

        <div className="lg:col-span-3 space-y-5">
          {activeSection === 'general' && (
            <Card padding="none" className="overflow-hidden">
              <CardHeader className="px-6 py-4 border-b border-border-primary mb-0">
                <CardTitle className="text-[15px]">General Profile</CardTitle>
                <CardDescription className="text-xs">
                  Account holder name appears across your personalized sidebar and mobile header
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Full Name"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                  <Select
                    label="Timezone"
                    options={TIMEZONE_OPTIONS}
                    value={form.timezone}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                  />
                  <Select
                    label="Base Currency"
                    options={CURRENCY_OPTIONS}
                    value={form.baseCurrency}
                    onChange={(e) => setForm({ ...form, baseCurrency: e.target.value })}
                  />
                </div>
                <Input
                  label="Journal Name"
                  value={form.tradingName}
                  onChange={(e) => setForm({ ...form, tradingName: e.target.value })}
                />
              </CardContent>
              <CardFooter className="px-6 py-4 border-t border-border-primary bg-bg-secondary mt-0 flex justify-end">
                <Button size="sm" onClick={handleSave}>
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </Button>
              </CardFooter>
            </Card>
          )}

          {activeSection === 'trading' && (
            <Card padding="none" className="overflow-hidden">
              <CardHeader className="px-6 py-4 border-b border-border-primary mb-0">
                <CardTitle className="text-[15px]">Trading Defaults</CardTitle>
                <CardDescription className="text-xs">
                  Default sizing and calculation behavior for new trades
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input
                    label="Default Volume (Lots)"
                    type="number"
                    step="0.01"
                    className="font-mono tabular-nums"
                    value={form.defaultVolume}
                    onChange={(e) => setForm({ ...form, defaultVolume: e.target.value })}
                  />
                  <Input
                    label="Default Risk (%)"
                    type="number"
                    step="0.1"
                    className="font-mono tabular-nums"
                    value={form.defaultRisk}
                    onChange={(e) => setForm({ ...form, defaultRisk: e.target.value })}
                  />
                  <Input
                    label="Commission per Lot"
                    type="number"
                    step="0.01"
                    className="font-mono tabular-nums"
                    value={form.commissionPerLot}
                    onChange={(e) => setForm({ ...form, commissionPerLot: e.target.value })}
                  />
                </div>
                <Separator />
                <label className="flex items-center justify-between p-3 bg-bg-secondary border border-border-primary rounded-lg cursor-pointer">
                  <div>
                    <p className="text-xs font-medium text-text-primary">Auto-calculate P&amp;L</p>
                    <p className="text-[11px] text-text-secondary mt-0.5">
                      Estimate profit from entry/exit prices when Net P&amp;L is left blank
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.autoCalculatePnl}
                    onChange={(e) => setForm({ ...form, autoCalculatePnl: e.target.checked })}
                    className="h-4 w-4 accent-accent-primary"
                  />
                </label>
              </CardContent>
              <CardFooter className="px-6 py-4 border-t border-border-primary bg-bg-secondary mt-0 flex justify-end">
                <Button size="sm" onClick={handleSave}>
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </Button>
              </CardFooter>
            </Card>
          )}

          {activeSection === 'data' && (
            <Card padding="none" className="overflow-hidden">
              <CardHeader className="px-6 py-4 border-b border-border-primary mb-0">
                <CardTitle className="text-[15px]">Data &amp; Storage</CardTitle>
                <CardDescription className="text-xs">
                  Download portable backups or manage journal history
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0 divide-y divide-border-primary">
                <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-text-primary">
                      Export Journal Archive (JSON)
                    </p>
                    <p className="text-[11px] text-text-secondary mt-0.5">
                      Download all executed trades, tags, and account snapshots as JSON
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={onExportJson}>
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </Button>
                </div>

                <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-text-primary">Reset Sample Data</p>
                    <p className="text-[11px] text-text-secondary mt-0.5">
                      Restore the initial sample MT5 accounts and 64 trades
                      {isDemoData ? ' (currently active)' : ''}
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={onResetDemo}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Load Sample Data
                  </Button>
                </div>

                <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-text-primary">Clear All Trades</p>
                    <p className="text-[11px] text-text-secondary mt-0.5">
                      Remove all recorded trades and start with a blank journal
                    </p>
                  </div>
                  <Button variant="danger" size="sm" onClick={onClearTrades}>
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Trades
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
