import { Landmark } from 'lucide-react';
import { cn } from '@/lib/utils';

// tone="light" is for dark backgrounds (sidebar, login panel).
export function Logo({ tone = 'dark', className }) {
  const light = tone === 'light';
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal text-primary shadow-sm">
        <Landmark className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className={cn('block text-base font-semibold', light ? 'text-white' : 'text-foreground')}>Injibara Bank</span>
        <span className={cn('block text-xs', light ? 'text-white/60' : 'text-muted-foreground')}>Transaction Management</span>
      </span>
    </div>
  );
}
