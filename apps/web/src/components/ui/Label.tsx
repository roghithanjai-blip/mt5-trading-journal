import { forwardRef, type LabelHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

const Label = forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required, children, ...props }, ref) => (
    <label
      ref={ref}
      className={cn('block text-sm font-medium text-text-secondary', className)}
      {...props}
    >
      {children}
      {required && <span className="ml-1 text-accent-danger" aria-hidden="true">*</span>}
    </label>
  )
);

Label.displayName = 'Label';
export { Label };