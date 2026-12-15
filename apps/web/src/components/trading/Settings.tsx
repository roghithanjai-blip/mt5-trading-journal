import { useState } from 'react';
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
  { value: 'USD', label: 'USD - US Dollar' },
  { value: 'EUR', label: 'EUR - Euro' },
  { value: 'GBP', label: 'GBP - British Pound' },
  { value: 'JPY', label: 'JPY - Japanese Yen' },
  { value: 'AUD', label: 'AUD - Australian Dollar' },
  { value: 'CAD', label: 'CAD - Canadian Dollar' },
  { value: 'CHF', label: 'CHF - Swiss Franc' },
  { value: 'USDT', label: 'USDT - Tether' },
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Settings</h1>
          <p className="text-text-secondary mt-1">
            Configure your journal profile, defaults, and local data storage
          </p>
        </div>
        {savedNotice && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent-primary/10 border border-accent-primary/30 text-accent-primary text-sm">
            <Check className="h-4 w-4" />
            Settings saved
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <Card>
            <CardContent className="p-2">
              <nav className="space-y-1">
                {sections.map((section) => {
                  const Icon = section.icon;
                  const isActive = activeSection === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => setActiveSection(section.id)}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-accent-primary/10 text-accent-primary'
                          : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{section.label}</span>
                    </button>
                  );
                })}
              </nav>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3 space-y-6">
          {activeSection === 'general' && (
            <Card>
              <CardHeader>
                <CardTitle>General Profile</CardTitle>
                <CardDescription>Trader display details and base preferences</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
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
              <CardFooter className="border-t border-border-primary flex justify-end">
                <Button onClick={handleSave}>
                  <Save className="h-4 w-4 mr-2" />
                  Save Changes
                </Button>
              </CardFooter>
            </Card>
          )}

          {activeSection === 'trading' && (
            <Card>
              <CardHeader>
                <CardTitle>Trading Defaults</CardTitle>
                <CardDescription>Default sizing and calculation behavior for new trades</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input
                    label="Default Volume (Lots)"
                    type="number"
                    step="0.01"
                    value={form.defaultVolume}
                    onChange={(e) => setForm({ ...form, defaultVolume: e.target.value })}
                  />
                  <Input
                    label="Default Risk (%)"
                    type="number"
                    step="0.1"
                    value={form.defaultRisk}
                    onChange={(e) => setForm({ ...form, defaultRisk: e.target.value })}
                  />
                  <Input
                    label="Commission per Lot"
                    type="number"
                    step="0.01"
                    value={form.commissionPerLot}
                    onChange={(e) => setForm({ ...form, commissionPerLot: e.target.value })}
                  />
                </div>
                <Separator />
                <div className="space-y-3">
                  <label className="flex items-center justify-between p-3 bg-bg-secondary/50 rounded-lg cursor-pointer">
                    <div>
                      <p className="text-sm font-medium text-text-primary">Auto-calculate P&amp;L</p>
                      <p className="text-xs text-text-secondary">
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
                </div>
              </CardContent>
              <CardFooter className="border-t border-border-primary flex justify-end">
                <Button onClick={handleSave}>
                  <Save className="h-4 w-4 mr-2" />
                  Save Changes
                </Button>
              </CardFooter>
            </Card>
          )}

          {activeSection === 'data' && (
            <Card>
              <CardHeader>
                <CardTitle>Data &amp; Local Storage</CardTitle>
                <CardDescription>
                  All trades, accounts, strategies, tags, and screenshots are saved in your browser
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-bg-secondary/50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-text-primary">Export Full Backup (JSON)</p>
                    <p className="text-xs text-text-secondary">
                      Download all accounts, trades, strategies, and tags as JSON
                    </p>
                  </div>
                  <Button variant="outline" onClick={onExportJson}>
                    <Download className="h-4 w-4 mr-2" />
                    Export JSON
                  </Button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-bg-secondary/50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-text-primary">Reset Sample Data</p>
                    <p className="text-xs text-text-secondary">
                      Restore the initial sample MT5 accounts and 64 trades
                      {isDemoData ? ' (currently active)' : ''}
                    </p>
                  </div>
                  <Button variant="outline" onClick={onResetDemo}>
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Load Sample Data
                  </Button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-accent-danger/5 border border-accent-danger/30 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-text-primary">Clear All Trades</p>
                    <p className="text-xs text-text-secondary">
                      Remove all recorded trades and start with a blank journal
                    </p>
                  </div>
                  <Button variant="danger" onClick={onClearTrades}>
                    <Trash2 className="h-4 w-4 mr-2" />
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
