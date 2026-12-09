'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { theme } from 'antd';
import { PictureOutlined, StarOutlined } from '@ant-design/icons';
import { GAME_CATALOG, formatBannerType, type GameKey } from '@/lib/games';
import {
  useLocalAssets,
  resolveSiteLogo,
  resolveGameIcon,
  resolveBannerSplash,
  resolveUnitThumb,
} from '@/lib/assets';
import { useApp } from '@/lib/app-context';

const GAME_SHORT_CODES: Record<GameKey, string> = {
  wuwa: 'WW',
  hsr: 'HSR',
  genshin: 'GI',
  zzz: 'ZZZ',
  r1999: 'R19',
};

interface SiteLogoProps {
  size?: number;
  decorative?: boolean;
}

export function SiteLogo({ size = 32, decorative = false }: SiteLogoProps) {
  const { token } = theme.useToken();
  const manifest = useLocalAssets();
  const src = resolveSiteLogo(manifest);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = src && src !== failedSrc ? src : null;

  if (activeSrc) {
    return (
      <Image
        src={activeSrc}
        alt={decorative ? '' : 'TrackurGacha.Com logo'}
        aria-hidden={decorative ? true : undefined}
        width={size}
        height={size}
        unoptimized
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          borderRadius: 8,
          display: 'block',
          flexShrink: 0,
        }}
        onError={() => setFailedSrc(activeSrc)}
      />
    );
  }

  return (
    <span
      className="tabular-nums"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'TrackurGacha.Com'}
      aria-hidden={decorative ? true : undefined}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.38)),
        fontWeight: 700,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: token.colorPrimary,
        color: '#FFFFFF',
        borderRadius: 8,
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      TG
    </span>
  );
}

interface GameIconProps {
  gameKey: GameKey | string;
  size?: number;
  decorative?: boolean;
}

export function GameIcon({ gameKey, size = 24, decorative = false }: GameIconProps) {
  const { themeMode } = useApp();
  const manifest = useLocalAssets();
  const key = gameKey.toLowerCase() as GameKey;
  const meta = GAME_CATALOG[key];
  const accent = meta
    ? themeMode === 'dark'
      ? meta.accentDark
      : meta.accentLight
    : 'var(--gg-active-fg)';
  const src = resolveGameIcon(manifest, key);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = src && src !== failedSrc ? src : null;
  const code = GAME_SHORT_CODES[key] || key.slice(0, 3).toUpperCase();

  if (activeSrc) {
    return (
      <Image
        src={activeSrc}
        alt={decorative ? '' : `${meta?.name || gameKey} icon`}
        aria-hidden={decorative ? true : undefined}
        width={size}
        height={size}
        unoptimized
        style={{
          width: size,
          height: size,
          objectFit: 'cover',
          borderRadius: Math.max(5, Math.round(size * 0.25)),
          border: `1px solid ${accent}`,
          display: 'block',
          flexShrink: 0,
        }}
        onError={() => setFailedSrc(activeSrc)}
      />
    );
  }

  return (
    <span
      className="tabular-nums"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : `${meta?.name || gameKey}`}
      aria-hidden={decorative ? true : undefined}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.36)),
        fontWeight: 700,
        letterSpacing: '-0.02em',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--gg-surface-muted)',
        color: accent,
        borderRadius: Math.max(5, Math.round(size * 0.25)),
        border: `1px solid ${accent}`,
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      {code}
    </span>
  );
}

interface BannerSplashProps {
  featuredUnit: string;
  gameKey: string;
  bannerType: string;
  compact?: boolean;
  priority?: boolean;
}

export function BannerSplash({
  featuredUnit,
  gameKey,
  bannerType,
  compact = false,
  priority = false,
}: BannerSplashProps) {
  const { themeMode } = useApp();
  const manifest = useLocalAssets();
  const key = gameKey.toLowerCase() as GameKey;
  const meta = GAME_CATALOG[key];
  const accent = meta
    ? themeMode === 'dark'
      ? meta.accentDark
      : meta.accentLight
    : 'var(--gg-active-fg)';

  const { src, isWeaponAsset } = resolveBannerSplash(manifest, featuredUnit, key, bannerType);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = src && src !== failedSrc ? src : null;
  const isWeaponFrame = isWeaponAsset || bannerType === 'featured_weapon';
  const unitInitials = (featuredUnit || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

  if (activeSrc) {
    return (
      <div
        className="gg-banner-splash"
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          overflow: 'hidden',
          borderRadius: 10,
          background: isWeaponFrame
            ? `radial-gradient(circle at 50% 45%, color-mix(in srgb, ${accent} 24%, var(--gg-surface-muted)) 0%, var(--gg-surface-muted) 72%)`
            : 'var(--gg-surface-muted)',
          border: '1px solid var(--gg-border)',
        }}
      >
        <Image
          src={activeSrc}
          alt={`${featuredUnit} ${isWeaponFrame ? 'weapon' : 'banner'} artwork`}
          width={640}
          height={360}
          priority={priority}
          unoptimized
          style={{
            width: '100%',
            height: '100%',
            objectFit: isWeaponFrame ? 'contain' : 'cover',
            objectPosition: isWeaponFrame ? 'center' : '50% 22%',
            padding: isWeaponFrame ? (compact ? 8 : 12) : 0,
            display: 'block',
          }}
          onError={() => setFailedSrc(activeSrc)}
        />
      </div>
    );
  }

  return (
    <div
      className="gg-banner-splash gg-banner-splash-placeholder"
      role="img"
      aria-label={`${featuredUnit} banner emblem`}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '16 / 9',
        padding: compact ? '12px 14px' : '16px 20px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 6 : 8,
        background: `radial-gradient(circle at 50% 35%, color-mix(in srgb, ${accent} 16%, var(--gg-surface-muted)) 0%, var(--gg-surface-muted) 76%)`,
        border: '1px solid var(--gg-border-strong)',
        borderTop: `3px solid ${accent}`,
        borderRadius: 10,
        textAlign: 'center',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <GameIcon gameKey={key} size={compact ? 26 : 32} decorative />
        <div
          className="tabular-nums"
          style={{
            width: compact ? 36 : 44,
            height: compact ? 36 : 44,
            borderRadius: 12,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: `1px solid ${accent}`,
            color: accent,
            background: 'var(--gg-surface)',
            fontSize: compact ? 14 : 16,
            fontWeight: 700,
          }}
          aria-hidden="true"
        >
          {unitInitials || (isWeaponFrame ? <StarOutlined /> : <PictureOutlined />)}
        </div>
      </div>
      <div
        style={{
          fontSize: compact ? 13 : 15,
          fontWeight: 600,
          color: 'var(--gg-text)',
          lineHeight: 1.25,
          maxWidth: '100%',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {featuredUnit}
      </div>
      <div
        style={{
          fontSize: 11,
          color: 'var(--gg-text-muted)',
        }}
      >
        {formatBannerType(bannerType, meta ? key : undefined)}
      </div>
    </div>
  );
}

interface UnitThumbProps {
  unitName: string;
  gameKey: GameKey | string;
  bannerType?: string;
  size?: number;
}

export function UnitThumb({ unitName, gameKey, bannerType, size = 24 }: UnitThumbProps) {
  const { themeMode } = useApp();
  const manifest = useLocalAssets();
  const key = (gameKey || 'wuwa').toLowerCase() as GameKey;
  const meta = GAME_CATALOG[key];
  const accent = meta
    ? themeMode === 'dark'
      ? meta.accentDark
      : meta.accentLight
    : 'var(--gg-active-fg)';
  const src = resolveUnitThumb(manifest, unitName, bannerType);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = src && src !== failedSrc ? src : null;
  const isWeapon = bannerType === 'featured_weapon' || Boolean(activeSrc?.includes('/weapons/'));

  if (activeSrc) {
    return (
      <Image
        src={activeSrc}
        alt=""
        aria-hidden
        width={size}
        height={size}
        unoptimized
        style={{
          width: size,
          height: size,
          objectFit: isWeapon ? 'contain' : 'cover',
          objectPosition: isWeapon ? 'center' : '50% 20%',
          background: 'var(--gg-surface-muted)',
          borderRadius: Math.max(4, Math.round(size * 0.25)),
          border: `1px solid ${accent}`,
          display: 'block',
          flexShrink: 0,
        }}
        onError={() => setFailedSrc(activeSrc)}
      />
    );
  }

  const initial = (unitName || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <span
      aria-hidden="true"
      className="tabular-nums"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.45)),
        fontWeight: 700,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: Math.max(4, Math.round(size * 0.25)),
        background: 'var(--gg-surface-muted)',
        color: accent,
        border: `1px solid ${accent}`,
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      {initial}
    </span>
  );
}
