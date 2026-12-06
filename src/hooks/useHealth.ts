import { useEffect, useState } from 'react';
import type { HealthResponse } from '../types/scam';

interface HealthState {
  health: HealthResponse | null;
  offline: boolean;
}

/**
 * Ask the Pages Function what it is running with. Used only to label the UI
 * honestly ("AI on" vs "edge only") — never to gate the scanner itself.
 */
export function useHealth(): HealthState {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/health', { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<HealthResponse>) : Promise.reject(new Error('offline'))))
      .then((payload) => setHealth(payload))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setOffline(true);
      });

    return () => controller.abort();
  }, []);

  return { health, offline };
}
