import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Search } from 'lucide-react';
import { NotificationsMenu } from '@/components/layout/NotificationsMenu';
import { UserMenu } from '@/components/layout/UserMenu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';

// Staff search for customers; customers search their own transactions by reference.
const SEARCH_BY_ROLE = {
  ADMIN: { path: '/customers', param: 'search', placeholder: 'Search customers…' },
  TELLER: { path: '/customers', param: 'search', placeholder: 'Search customers…' },
  CUSTOMER: { path: '/transactions', param: 'reference', placeholder: 'Find a transaction by reference…' },
};

export function TopBar({ onMenuClick }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const target = SEARCH_BY_ROLE[user.role];

  function handleSubmit(event) {
    event.preventDefault();
    const text = query.trim();
    if (!text) return;
    navigate(`${target.path}?${target.param}=${encodeURIComponent(text)}`);
    setQuery('');
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenuClick} aria-label="Open menu">
        <Menu className="h-5 w-5" aria-hidden="true" />
      </Button>

      <form onSubmit={handleSubmit} role="search" className="relative max-w-md flex-1">
        <label htmlFor="global-search" className="sr-only">
          {target.placeholder}
        </label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          id="global-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={target.placeholder}
          className="h-10 bg-muted/60 pl-9 shadow-none"
          autoComplete="off"
        />
      </form>

      <div className="ml-auto flex items-center gap-1.5">
        <NotificationsMenu />
        <UserMenu />
      </div>
    </header>
  );
}
