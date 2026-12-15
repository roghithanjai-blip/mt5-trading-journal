import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { supabase } from '@/lib/supabase';
import {
  LayoutDashboard,
  Mail,
  Lock,
  User,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

type AuthMode = 'signin' | 'signup' | 'forgot';

export const TEST_ACCOUNT_CREDENTIALS = {
  email: 'trader.test@mt5journal.dev',
  password: 'Test@1234',
} as const;

interface AuthPageProps {
  onSuccess?: () => void;
}

export function AuthPage({ onSuccess }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfoMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!supabase) {
      setError('Supabase client is not configured.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'forgot') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: window.location.origin,
        });
        if (resetError) throw resetError;
        setInfoMessage('Password reset instructions have been sent to your email.');
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim() || 'Trader',
            },
          },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          onSuccess?.();
        } else {
          setMode('signin');
          setInfoMessage(
            'Account created. You can sign in now (if Supabase "Confirm email" is still enabled, turn it off in Auth → Providers → Email).'
          );
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInError) throw signInError;
        onSuccess?.();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-primary shadow-lg shadow-accent-primary/20">
            <LayoutDashboard className="h-6 w-6 text-bg-primary" />
          </div>
          <h1 className="text-2xl font-bold text-text-primary">MT5 Journal</h1>
          <p className="text-sm text-text-secondary">
            Track multiple trading accounts, review execution, and visualize your edge
          </p>
        </div>

        <Card variant="elevated">
          <CardHeader>
            <div className="flex gap-1 bg-bg-secondary rounded-lg p-1 mb-3">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                  mode === 'signin'
                    ? 'bg-bg-card text-text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                  mode === 'signup'
                    ? 'bg-bg-card text-text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Create Account
              </button>
            </div>
            <CardTitle>
              {mode === 'signin'
                ? 'Welcome back'
                : mode === 'signup'
                ? 'Create your journal'
                : 'Reset password'}
            </CardTitle>
            <CardDescription>
              {mode === 'signin'
                ? 'Sign in to access your synced accounts and trade history'
                : mode === 'signup'
                ? 'Create an account and log in immediately'
                : 'Enter your email to receive a password reset link'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-lg bg-accent-danger/10 border border-accent-danger/30 text-accent-danger text-sm"
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {infoMessage && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-accent-primary/10 border border-accent-primary/30 text-accent-primary text-sm">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {mode === 'signup' && (
                <div className="relative">
                  <Input
                    label="Full Name"
                    type="text"
                    placeholder="Alex Trader"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="pl-10"
                    required
                  />
                  <User className="h-4 w-4 text-text-muted absolute left-3 top-[38px]" />
                </div>
              )}

              <div className="relative">
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  required
                />
                <Mail className="h-4 w-4 text-text-muted absolute left-3 top-[38px]" />
              </div>

              {mode !== 'forgot' && (
                <div className="relative">
                  <Input
                    label="Password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10"
                    required
                  />
                  <Lock className="h-4 w-4 text-text-muted absolute left-3 top-[38px]" />
                </div>
              )}

              {mode === 'signup' && (
                <div className="relative">
                  <Input
                    label="Confirm Password"
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-10"
                    required
                  />
                  <Lock className="h-4 w-4 text-text-muted absolute left-3 top-[38px]" />
                </div>
              )}

              <Button type="submit" className="w-full rounded-md" loading={isSubmitting}>
                {mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
              </Button>

              <div className="flex items-center justify-between pt-1 text-xs">
                {mode === 'signin' ? (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-text-secondary hover:text-accent-primary transition-colors"
                  >
                    Forgot password?
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="text-text-secondary hover:text-accent-primary transition-colors"
                  >
                    Back to Sign In
                  </button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
