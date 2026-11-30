import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { exportStatement } from '@/services/transactions';
import { downloadBlob } from '@/utils/download';
import { getErrorMessage } from '@/utils/errors';

// Downloads a CSV statement for the given filters (an account number and/or a date range).
export function useStatementExport() {
  const [exporting, setExporting] = useState(false);

  const run = useCallback(async (params) => {
    setExporting(true);
    try {
      const { blob, filename } = await exportStatement(params);
      downloadBlob(blob, filename);
      toast.success(`Downloaded ${filename}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not export the statement.'));
    } finally {
      setExporting(false);
    }
  }, []);

  return { exporting, exportCsv: run };
}
