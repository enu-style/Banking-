import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';

/**
 * Loads data and tracks loading / error state.
 *
 *   const { data, loading, error, reload } = useFetch((signal) => listCustomers(params, signal), [key]);
 *
 * - runs again whenever something in `deps` changes, or when reload() is called
 * - cancels the previous request, so a slow old response can never overwrite a newer one
 * - keeps the previous data while loading, so lists do not flash empty
 * - `enabled: false` skips the request (and clears the data)
 */
export function useFetch(fetcher, deps, { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: enabled });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, error: null, loading: false });
      return undefined;
    }

    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true, error: null }));

    fetcher(controller.signal)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (axios.isCancel(error)) return; // replaced by a newer request
        setState((previous) => ({ ...previous, error, loading: false }));
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadCount, enabled]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { ...state, reload };
}
