import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/useDebounce';

// A search box that reports its text after the user pauses typing.
// `value` is the current filter (from the URL); it also updates the box when the URL changes.
export function SearchInput({ value, onChange, placeholder, label, className, id = 'list-search' }) {
  const [text, setText] = useState(value);
  const debounced = useDebounce(text, 350);

  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  useEffect(() => {
    setText(value);
  }, [value]);

  return (
    <div className={`relative ${className || ''}`}>
      <label htmlFor={id} className="sr-only">
        {label || placeholder}
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input id={id} type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder={placeholder} className="pl-9" autoComplete="off" />
    </div>
  );
}
