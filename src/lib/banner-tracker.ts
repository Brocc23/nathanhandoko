'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch, type Banner } from './api-client';
import type { GameKey } from './games';

export type ServerRegionKey = 'Asia/SEA' | 'Europe' | 'America';

export const SERVER_REGION_OPTIONS: { value: ServerRegionKey; label: string; tzLabel: string }[] = [
  { value: 'Asia/SEA', label: 'Asia / SEA', tzLabel: 'UTC+8' },
  { value: 'Europe', label: 'Europe', tzLabel: 'UTC+1' },
  { value: 'America', label: 'America', tzLabel: 'UTC-5' },
];

export function normalizeServerRegion(raw?: string | null): ServerRegionKey {
  const val = (raw || '').toLowerCase();
  if (val.includes('eur')) return 'Europe';
  if (val.includes('amer') || val === 'na' || val === 'us') return 'America';
  return 'Asia/SEA';
}

/**
 * Returns regional shift in milliseconds relative to Asia/SEA (UTC+8) base schedule.
 * Reverse: 1999 runs on unified Global UTC-5 timing across global servers.
 */
export function getRegionOffsetMs(gameKey: GameKey, region: ServerRegionKey): number {
  if (gameKey === 'r1999') return 0;
  if (region === 'Europe') return 7 * 3600 * 1000;
  if (region === 'America') return 13 * 3600 * 1000;
  return 0;
}

export interface LiveBannerWindow {
  banner: Banner;
  effectiveStatus: 'upcoming' | 'active' | 'ended';
  startsAtMs: number;
  endsAtMs: number;
  remainingMs: number;
  progressPct: number;
  isUrgent: boolean;
}

export function evaluateBannerWindow(
  banner: Banner,
  nowMs: number,
  region: ServerRegionKey
): LiveBannerWindow {
  const offset = getRegionOffsetMs(banner.gameKey, region);
  const startsAtMs = Date.parse(banner.startsAt) + offset;
  const endsAtMs = Date.parse(banner.endsAt) + offset;

  let effectiveStatus: 'upcoming' | 'active' | 'ended' = 'active';
  let remainingMs = 0;
  let progressPct = 100;

  if (Number.isNaN(startsAtMs) || Number.isNaN(endsAtMs)) {
    return {
      banner,
      effectiveStatus: banner.status,
      startsAtMs: nowMs,
      endsAtMs: nowMs,
      remainingMs: 0,
      progressPct: 0,
      isUrgent: false,
    };
  }

  if (nowMs < startsAtMs) {
    effectiveStatus = 'upcoming';
    remainingMs = startsAtMs - nowMs;
    progressPct = 0;
  } else if (nowMs >= endsAtMs) {
    effectiveStatus = 'ended';
    remainingMs = 0;
    progressPct = 100;
  } else {
    effectiveStatus = 'active';
    remainingMs = endsAtMs - nowMs;
    const total = Math.max(1, endsAtMs - startsAtMs);
    progressPct = Math.min(100, Math.max(0, Math.round(((nowMs - startsAtMs) / total) * 100)));
  }

  const isUrgent = effectiveStatus === 'active' && remainingMs > 0 && remainingMs <= 48 * 3600 * 1000;

  return {
    banner,
    effectiveStatus,
    startsAtMs,
    endsAtMs,
    remainingMs,
    progressPct,
    isUrgent,
  };
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return '00h 00m 00s';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

export type StreamConnectionState = 'live' | 'connecting' | 'polling';

export interface UpcomingSyncResponse {
  synced: number;
  perGame: Record<string, number>;
  errors?: Record<string, string>;
  syncedAt: string;
}

export function useLiveBannerTracker() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<StreamConnectionState>('connecting');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const serverOffsetRef = useRef<number>(0);

  const applyPayload = useCallback((list: Banner[], serverTime?: string) => {
    setBanners(list);
    setError(null);
    setLoading(false);
    setLastSyncedAt(new Date().toISOString());
    if (serverTime) {
      const parsed = Date.parse(serverTime);
      if (!Number.isNaN(parsed)) {
        serverOffsetRef.current = parsed - Date.now();
      }
    }
  }, []);

  const reload = useCallback(async () => {
    try {
      const data = await apiFetch<Banner[]>('/api/v1/banners', { skipAuthRedirect: true });
      applyPayload(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load banners');
      setLoading(false);
    }
  }, [applyPayload]);

  // 1-second real-time ticker synced to server clock offset
  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now() + serverOffsetRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // SSE stream with graceful polling fallback
  useEffect(() => {
    let es: EventSource | null = null;
    let fallbackInterval: ReturnType<typeof setInterval> | null = null;
    let closed = false;

    const startPolling = () => {
      if (fallbackInterval) return;
      setConnectionState('polling');
      void reload();
      fallbackInterval = setInterval(() => {
        void reload();
      }, 30000);
    };

    const stopPolling = () => {
      if (fallbackInterval) {
        clearInterval(fallbackInterval);
        fallbackInterval = null;
      }
    };

    if (typeof window !== 'undefined' && typeof EventSource !== 'undefined') {
      setConnectionState('connecting');
      void reload();
      es = new EventSource('/api/v1/banners/stream');

      const handleEvent = (ev: MessageEvent) => {
        try {
          const parsed = JSON.parse(ev.data) as { serverTime?: string; banners?: Banner[] };
          if (Array.isArray(parsed.banners)) {
            applyPayload(parsed.banners, parsed.serverTime);
          }
          setConnectionState('live');
          stopPolling();
        } catch {
          // ignore malformed payload
        }
      };

      es.addEventListener('snapshot', handleEvent);
      es.addEventListener('banners_updated', handleEvent);
      es.addEventListener('heartbeat', (ev: MessageEvent) => {
        try {
          const parsed = JSON.parse(ev.data) as { serverTime?: string };
          if (parsed.serverTime) {
            const t = Date.parse(parsed.serverTime);
            if (!Number.isNaN(t)) serverOffsetRef.current = t - Date.now();
          }
          setConnectionState('live');
        } catch {
          // ignore
        }
      });

      es.onopen = () => {
        if (!closed) {
          setConnectionState('live');
          stopPolling();
        }
      };

      es.onerror = () => {
        if (!closed) {
          startPolling();
        }
      };
    } else {
      startPolling();
    }

    return () => {
      closed = true;
      if (es) es.close();
      stopPolling();
    };
  }, [applyPayload, reload]);

  const syncUpcoming = useCallback(
    async (gameKey?: GameKey): Promise<UpcomingSyncResponse> => {
      const res = await apiFetch<UpcomingSyncResponse>('/api/v1/banners/sync-upcoming', {
        method: 'POST',
        body: JSON.stringify(gameKey ? { gameKey } : {}),
        skipAuthRedirect: true,
      });
      await reload();
      return res;
    },
    [reload]
  );

  const syncFolder = useCallback(async (): Promise<{ synced: number }> => {
    const res = await apiFetch<{ synced: number }>('/api/v1/banners/sync-folder', {
      method: 'POST',
      skipAuthRedirect: true,
    });
    await reload();
    return res;
  }, [reload]);

  return {
    banners,
    loading,
    error,
    nowMs,
    connectionState,
    lastSyncedAt,
    reload,
    syncUpcoming,
    syncFolder,
  };
}
