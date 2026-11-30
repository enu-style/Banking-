import { NavLink } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { NAV_ICONS } from '@/components/layout/icons';
import { Button } from '@/components/ui/button';
import { getNavFor, groupBySection } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

function NavList() {
  const { user } = useAuth();
  const groups = groupBySection(getNavFor(user.role));

  return (
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-5">
      {groups.map(({ section, items }) => (
        <div key={section} className="mb-6 last:mb-0">
          <p className="px-3 pb-2 text-xs font-medium text-white/50">{section}</p>
          <ul className="space-y-1">
            {items.map((item) => {
              const Icon = NAV_ICONS[item.icon];
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal',
                        isActive ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-teal" aria-hidden="true" />}
                        <Icon className={cn('h-[18px] w-[18px]', isActive ? 'text-teal' : 'text-white/60 group-hover:text-white')} aria-hidden="true" />
                        {item.title}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarBody({ trailing }) {
  return (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <Logo tone="light" />
        {trailing}
      </div>
      <NavList />
      <div className="shrink-0 border-t border-white/10 px-5 py-4">
        <p className="text-xs leading-relaxed text-white/50">Simulated banking environment. No real money is handled.</p>
      </div>
    </>
  );
}

// Desktop: a fixed sidebar. Mobile: the same content in a slide-over drawer
// (Radix Dialog gives it focus trapping, Escape to close and scroll lock).
export function Sidebar({ open, onOpenChange }) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-primary text-primary-foreground lg:flex">
        <SidebarBody />
      </aside>

      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-primary/50 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 lg:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-primary text-primary-foreground shadow-pop focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left lg:hidden"
          >
            <DialogPrimitive.Title className="sr-only">Navigation menu</DialogPrimitive.Title>
            <SidebarBody
              trailing={
                <DialogPrimitive.Close asChild>
                  <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" aria-label="Close menu">
                    <X className="h-5 w-5" aria-hidden="true" />
                  </Button>
                </DialogPrimitive.Close>
              }
            />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
