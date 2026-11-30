import { Landmark, Printer } from 'lucide-react';
import { TransactionStatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDateTime, formatMoney } from '@/utils/format';

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium text-foreground">{children}</dd>
    </div>
  );
}

/**
 * A transaction receipt, also used as the "transaction details" view.
 * Pass the receipt returned by the API; pass null to close.
 * "Print" prints only the receipt (see the @media print rules in index.css).
 */
export function ReceiptDialog({ receipt, onClose }) {
  const isDeposit = receipt?.transactionType === 'DEPOSIT';
  const currency = receipt?.account?.currency || 'ETB';

  return (
    <Dialog open={Boolean(receipt)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="print-receipt max-w-md" aria-describedby="receipt-description">
        {receipt && (
          <>
            <DialogHeader className="items-center text-center">
              <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-teal">
                <Landmark className="h-5 w-5" aria-hidden="true" />
              </span>
              <DialogTitle>Transaction receipt</DialogTitle>
              <DialogDescription id="receipt-description">Injibara Bank · simulated transaction</DialogDescription>
            </DialogHeader>

            <div className="text-center">
              <p className="text-sm text-muted-foreground">{isDeposit ? 'Amount deposited' : 'Amount withdrawn'}</p>
              <p className={`mt-1 text-3xl font-semibold tabular-nums ${isDeposit ? 'text-success' : 'text-foreground'}`}>
                {formatMoney(receipt.amount, currency)}
              </p>
              <div className="mt-2">
                <TransactionStatusBadge status={receipt.status} />
              </div>
            </div>

            <dl className="divide-y rounded-xl border px-4">
              <Row label="Reference">
                <span className="font-mono text-[13px]">{receipt.referenceNumber}</span>
              </Row>
              <Row label="Date and time">{formatDateTime(receipt.createdAt)}</Row>
              <Row label="Type">{isDeposit ? 'Deposit' : 'Withdrawal'}</Row>
              <Row label="Account">
                <span className="font-mono text-[13px]">{receipt.account.accountNumber}</span> · {receipt.account.accountType === 'SAVINGS' ? 'Savings' : 'Current'}
              </Row>
              {receipt.customer && <Row label="Customer">{receipt.customer.fullName}</Row>}
              <Row label="Balance before">{formatMoney(receipt.previousBalance, currency)}</Row>
              <Row label="Balance after">{formatMoney(receipt.newBalance, currency)}</Row>
              {receipt.description && <Row label="Description">{receipt.description}</Row>}
              {receipt.performedBy && <Row label="Processed by">{receipt.performedBy.fullName}</Row>}
            </dl>

            <p className="text-center text-xs text-muted-foreground">Keep this receipt for your records.</p>

            <DialogFooter>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print
              </Button>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
