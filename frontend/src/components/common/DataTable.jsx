import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

/**
 * columns: [{ key, header, cell: (row) => node, className?, headerClassName? }]
 * While the first load is running it shows skeleton rows; while a later load runs
 * it keeps the old rows visible (dimmed).
 */
export function DataTable({ columns, rows, loading, getRowKey, caption, empty }) {
  const firstLoad = loading && rows.length === 0;
  const isEmpty = !loading && rows.length === 0;

  return (
    <>
      <div className="overflow-x-auto">
        <Table aria-busy={loading || undefined}>
          {caption && <caption className="sr-only">{caption}</caption>}
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((column) => (
                <TableHead key={column.key} className={column.headerClassName}>
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className={cn(loading && rows.length > 0 && 'opacity-60 transition-opacity')}>
            {firstLoad &&
              Array.from({ length: 6 }, (_, index) => (
                <TableRow key={index} className="hover:bg-transparent">
                  {columns.map((column) => (
                    <TableCell key={column.key}>
                      <Skeleton className="h-4 w-full max-w-[9rem]" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            {rows.map((row) => (
              <TableRow key={getRowKey(row)}>
                {columns.map((column) => (
                  <TableCell key={column.key} className={column.className}>
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {isEmpty && empty}
    </>
  );
}
