'use client';

import { useState, useEffect } from 'react';

export interface LocalAssetManifest {
  site: Record<string, string>;
  games: Record<string, string>;
  banners: Record<string, string>;
  weapons: Record<string, string>;
}

const EMPTY_MANIFEST: LocalAssetManifest = {
  site: {},
  games: {},
  banners: {},
  weapons: {},
};

export function slugifyAssetName(value: string): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getCandidateSlugs(rawName: string): string[] {
  const candidates: string[] = [];
  const push = (val: string) => {
    const s = slugifyAssetName(val);
    if (s && !candidates.includes(s)) candidates.push(s);
  };
  push(rawName);
  push(rawName.replace(/\([^)]*\)/g, ''));
  for (const part of rawName.split(/[\/,&]/)) {
    push(part);
    push(part.replace(/\([^)]*\)/g, ''));
  }
  return candidates;
}

// Module-level cache & in-flight promise to prevent duplicate requests across components
let cachedManifest: LocalAssetManifest | null = null;
let fetchPromise: Promise<LocalAssetManifest> | null = null;

async function fetchManifest(): Promise<LocalAssetManifest> {
  if (cachedManifest) return cachedManifest;
  if (fetchPromise) return fetchPromise;

  fetchPromise = fetch('/api/local-assets')
    .then(async (res) => {
      if (!res.ok) throw new Error('Failed to fetch local assets');
      const data = await res.json();
      cachedManifest = {
        site: data.site || {},
        games: data.games || {},
        banners: data.banners || {},
        weapons: data.weapons || {},
      };
      return cachedManifest;
    })
    .catch(() => {
      cachedManifest = EMPTY_MANIFEST;
      return EMPTY_MANIFEST;
    })
    .finally(() => {
      fetchPromise = null;
    });

  return fetchPromise;
}

export function useLocalAssets(): LocalAssetManifest {
  const [manifest, setManifest] = useState<LocalAssetManifest>(
    cachedManifest || EMPTY_MANIFEST
  );

  useEffect(() => {
    if (cachedManifest) {
      setManifest(cachedManifest);
      return;
    }
    let isMounted = true;
    fetchManifest().then((data) => {
      if (isMounted) {
        setManifest(data);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  return manifest;
}

export function resolveSiteLogo(manifest: LocalAssetManifest): string | null {
  return manifest.site.logo || manifest.site.icon || null;
}

export function resolveGameIcon(manifest: LocalAssetManifest, gameKey: string): string | null {
  if (!gameKey) return null;
  return manifest.games[gameKey.toLowerCase()] || null;
}

export function resolveBannerSplash(
  manifest: LocalAssetManifest,
  featuredUnit: string,
  gameKey: string,
  bannerType: string
): { src: string | null; expectedSlug: string; isWeaponAsset: boolean } {
  const slugs = getCandidateSlugs(featuredUnit);
  const expectedSlug = slugs[0] || '';
  const fallbackKey = `${gameKey.toLowerCase()}-${bannerType.toLowerCase()}`;
  const isWeapon = bannerType === 'featured_weapon';

  if (isWeapon) {
    for (const s of slugs) {
      if (manifest.weapons[s]) {
        return { src: manifest.weapons[s], expectedSlug: s, isWeaponAsset: true };
      }
    }
  }

  for (const s of slugs) {
    if (manifest.banners[s]) {
      return { src: manifest.banners[s], expectedSlug: s, isWeaponAsset: isWeapon };
    }
    if (manifest.weapons[s]) {
      return { src: manifest.weapons[s], expectedSlug: s, isWeaponAsset: true };
    }
  }

  return {
    src: manifest.banners[fallbackKey] || null,
    expectedSlug,
    isWeaponAsset: isWeapon,
  };
}

export function resolveUnitThumb(
  manifest: LocalAssetManifest,
  unitName: string,
  bannerType?: string
): string | null {
  const slugs = getCandidateSlugs(unitName);
  const preferWeapon = bannerType === 'featured_weapon';
  if (preferWeapon) {
    for (const s of slugs) {
      if (manifest.weapons[s]) return manifest.weapons[s];
    }
  }
  for (const s of slugs) {
    if (manifest.banners[s]) return manifest.banners[s];
    if (manifest.weapons[s]) return manifest.weapons[s];
  }
  return null;
}
