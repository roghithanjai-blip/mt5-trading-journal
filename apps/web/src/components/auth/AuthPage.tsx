import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { supabase } from '@/lib/supabase';
import {
  CandlestickChart,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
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
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="min-h-screen bg-bg-primary text-text-primary flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        {/* Institutional Brand Header */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-10 h-10 rounded-lg bg-bg-secondary border border-border-secondary flex items-center justify-center">
            <CandlestickChart className="h-5 w-5 text-text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-text-primary tracking-tight">MT5 Journal</h1>
            <p className="text-xs text-text-secondary mt-0.5">
              Institutional Execution Analytics
            </p>
          </div>
        </div>

        <Card className="bg-bg-card border border-border-primary rounded-xl" padding="none">
          <div className="p-6 sm:p-8 space-y-6">
            <CardHeader className="mb-0">
              <div className="grid grid-cols-2 p-1 bg-bg-secondary border border-border-primary rounded-lg mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  aria-pressed={mode === 'signin'}
                  className={`py-1.5 px-3 rounded text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-bg-tertiary text-text-primary font-semibold'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  aria-pressed={mode === 'signup'}
                  className={`py-1.5 px-3 rounded text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-bg-tertiary text-text-primary font-semibold'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <CardTitle className="text-2xl font-semibold tracking-tight text-text-primary">
                {mode === 'signin'
                  ? 'Welcome back'
                  : mode === 'signup'
                  ? 'Create your journal'
                  : 'Reset password'}
              </CardTitle>
              <CardDescription className="text-xs text-text-secondary mt-1">
                {mode === 'signin'
                  ? 'Enter your credentials to access your trading desk.'
                  : mode === 'signup'
                  ? 'Set up your personal multi-account MT5 trading journal.'
                  : 'Enter your email to receive a password reset link.'}
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-lg bg-accent-danger/10 border border-accent-danger/30 text-accent-danger text-xs"
                  >
                    <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {infoMessage && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-accent-primary/10 border border-accent-primary/30 text-accent-primary text-xs">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>{infoMessage}</span>
                  </div>
                )}

                {mode === 'signup' && (
                  <div className="relative">
                    <Input
                      label="Full Name"
                      type="text"
                      placeholder="Alex Mercer"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="pl-9"
                      required
                    />
                    <User className="h-4 w-4 text-text-muted absolute left-3 top-[33px]" />
                  </div>
                )}

                <div className="relative">
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="trader@firm.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9"
                    required
                  />
                  <Mail className="h-4 w-4 text-text-muted absolute left-3 top-[33px]" />
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="password"
                        className="block text-xs font-medium text-text-secondary"
                      >
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-medium text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="••••••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pl-9 pr-10"
                        required
                      />
                      <Lock className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <button
                        type="button"
                        aria-label="Toggle password visibility"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 px-3 flex items-center text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'signup' && (
                  <div className="relative">
                    <Input
                      label="Confirm Password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pl-9"
                      required
                    />
                    <Lock className="h-4 w-4 text-text-muted absolute left-3 top-[33px]" />
                  </div>
                )}

                <div className="pt-1">
                  <Button type="submit" className="w-full py-2.5 h-10 font-semibold" loading={isSubmitting}>
                    {mode === 'signin'
                      ? 'Sign In'
                      : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
                  </Button>
                </div>

                {mode !== 'signin' && (
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="text-xs text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                    >
                      Back to Sign In
                    </button>
                  </div>
                )}
              </form>
            </CardContent>
          </div>
        </Card>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-text-muted">
          <Lock className="h-3.5 w-3.5" />
          <span>End-to-end encrypted MT5 terminal sync</span>
        </div>
      </div>
    </div>
  );
}
