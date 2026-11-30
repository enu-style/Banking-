import { useState } from 'react';
import { Check, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebounce } from '@/hooks/useDebounce';
import { useFetch } from '@/hooks/useFetch';
import { listCustomers } from '@/services/customers';

// Search for a customer and pick one. `value` is the chosen customer (or null).
export function CustomerPicker({ value, onChange, error, inputId = 'customer-search' }) {
  const [text, setText] = useState('');
  const search = useDebounce(text.trim(), 300);
  const { data, loading } = useFetch((signal) => listCustomers({ search: search || undefined, limit: 6 }, signal), [search], { enabled: !value });

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <UserRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{value.fullName}</p>
            <p className="text-xs text-muted-foreground">{value.customerNumber}</p>
          </div>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => onChange(null)}>
          Change
        </Button>
      </div>
    );
  }

  const items = data?.items ?? [];
  return (
    <div className="space-y-2">
      <Input
        id={inputId}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search by name, number, phone or email…"
        autoComplete="off"
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${inputId}-error` : undefined}
      />
      <ul className="max-h-48 divide-y overflow-y-auto rounded-lg border" aria-label="Matching customers">
        {loading && items.length === 0 && (
          <li className="p-3">
            <Skeleton className="h-4 w-2/3" />
          </li>
        )}
        {!loading && items.length === 0 && <li className="p-3 text-sm text-muted-foreground">No customers found.</li>}
        {items.map((customer) => (
          <li key={customer.id}>
            <button
              type="button"
              onClick={() => onChange(customer)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{customer.fullName}</span>
                <span className="block text-xs text-muted-foreground">
                  {customer.customerNumber} · {customer.phone}
                </span>
              </span>
              <Check className="h-4 w-4 shrink-0 text-transparent" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
