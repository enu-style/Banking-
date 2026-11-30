import * as React from 'react';
import { cva } from 'class-variance-authority';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

const alertVariants = cva('flex gap-3 rounded-lg border p-3.5 text-sm', {
  variants: {
    variant: {
      info: 'border-secondary/25 bg-secondary/5 text-foreground',
      success: 'border-success/25 bg-success/5 text-foreground',
      warning: 'border-warning/30 bg-warning/5 text-foreground',
      destructive: 'border-destructive/30 bg-destructive/5 text-foreground',
    },
  },
  defaultVariants: { variant: 'info' },
});

const icons = {
  info: { Icon: Info, className: 'text-secondary' },
  success: { Icon: CheckCircle2, className: 'text-success' },
  warning: { Icon: AlertTriangle, className: 'text-warning' },
  destructive: { Icon: AlertCircle, className: 'text-destructive' },
};

// Errors use role="alert" so screen readers announce them immediately.
function Alert({ className, variant = 'info', title, children, ...props }) {
  const { Icon, className: iconClass } = icons[variant];
  return (
    <div role={variant === 'destructive' ? 'alert' : 'status'} className={cn(alertVariants({ variant }), className)} {...props}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconClass)} aria-hidden="true" />
      <div className="space-y-0.5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}

export { Alert };
