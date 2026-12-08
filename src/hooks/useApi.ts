import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../services/api";

export function useApi<T>(url: string, params?: Record<string, unknown>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const key = JSON.stringify(params ?? {});

  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    let alive = true;
    setLoading(true);
    api.get<T>(url, { params: JSON.parse(key) })
      .then(r => { if (alive) { setData(r.data); setError(null); } })
      .catch(e => { if (alive) setError(errorMessage(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [url, key, tick, enabled]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { data, error, loading, reload };
}
