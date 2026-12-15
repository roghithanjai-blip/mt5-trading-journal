import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'info' | 'outline';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export function Badge({ className, variant = 'default', size = 'md', dot, children, ...props }: BadgeProps) {
  const variants = {
    default: 'bg-bg-secondary text-text-secondary border border-border-primary',
    success: 'bg-bg-secondary text-accent-primary border border-border-primary',
    danger: 'bg-bg-secondary text-accent-danger border border-border-primary',
    warning: 'bg-bg-secondary text-accent-warning border border-border-primary',
    info: 'bg-bg-secondary text-text-primary border border-border-primary',
    outline: 'bg-transparent border border-border-secondary text-text-secondary',
  };

  const sizes = {
    sm: 'px-2 py-0.5 text-[11px] gap-1',
    md: 'px-2.5 py-0.5 text-xs gap-1.5',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center font-medium rounded-md',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {dot && (
        <span className={cn('w-1.5 h-1.5 rounded-full', {
          'bg-accent-primary': variant === 'success',
          'bg-accent-danger': variant === 'danger',
          'bg-accent-warning': variant === 'warning',
          'bg-accent-info': variant === 'info',
          'bg-text-muted': variant === 'default' || variant === 'outline',
        })} />
      )}
      {children}
    </span>
  );
}