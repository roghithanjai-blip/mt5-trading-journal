import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:border-text-primary disabled:opacity-45 disabled:pointer-events-none cursor-pointer';

    const variants = {
      primary: 'bg-cta-primary text-cta-text hover:bg-cta-hover',
      secondary:
        'bg-bg-secondary text-text-primary hover:bg-bg-tertiary border border-border-secondary',
      outline:
        'bg-bg-secondary/70 border border-border-secondary text-text-primary hover:bg-bg-tertiary',
      ghost: 'text-text-secondary hover:text-text-primary hover:bg-bg-secondary',
      danger:
        'bg-bg-secondary border border-border-secondary text-accent-danger hover:bg-accent-danger/10 hover:border-accent-danger/40',
    };

    const sizes = {
      sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
      md: 'h-9 px-3.5 text-[13px] rounded-lg gap-2',
      lg: 'h-11 px-5 text-sm rounded-lg gap-2',
    };
    
    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
export { Button };