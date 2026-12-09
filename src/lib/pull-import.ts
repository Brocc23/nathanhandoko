import type { GameKey } from './games';

export interface PullImportRow {
  bannerType: string;
  itemName: string;
  rarity: number;
  isFeatured: boolean;
  pityAtPull: number;
  source?: string;
  pulledAt?: string;
}

export interface GameCacheGuide {
  supportsFileDrop: boolean;
  fileName: string;
  historyMenu: string;
  windowsPath: string;
  note?: string;
}

export const GAME_CACHE_GUIDES: Record<GameKey, GameCacheGuide> = {
  hsr: {
    supportsFileDrop: true,
    fileName: 'data_2',
    historyMenu: 'Warp -> View Details -> Records',
    windowsPath: '...\\StarRail_Data\\webCaches\\<newest version>\\Cache\\Cache_Data\\data_2',
    note: 'Pick the newest version folder (or drop %LOCALAPPDATA%Low\\Cognosphere\\Star Rail\\Player.log).',
  },
  genshin: {
    supportsFileDrop: true,
    fileName: 'data_2',
    historyMenu: 'Wish -> History',
    windowsPath: '...\\GenshinImpact_Data\\webCaches\\<newest version>\\Cache\\Cache_Data\\data_2',
    note: 'Open Wish History in-game before uploading data_2 so the latest wish token is cached.',
  },
  zzz: {
    supportsFileDrop: true,
    fileName: 'data_2',
    historyMenu: 'Signal Search -> Search History',
    windowsPath: '...\\ZenlessZoneZero_Data\\webCaches\\<newest version>\\Cache\\Cache_Data\\data_2',
    note: 'Pick the newest version folder inside webCaches.',
  },
  wuwa: {
    supportsFileDrop: true,
    fileName: 'Client.log',
    historyMenu: 'Convene -> History',
    windowsPath: '...\\Wuthering Waves Game\\Client\\Saved\\Logs\\Client.log',
    note: 'Open Convene History in-game first so Client.log records the latest convene link.',
  },
  r1999: {
    supportsFileDrop: false,
    fileName: '.json / .csv',
    historyMenu: 'Summon -> Record',
    windowsPath: 'Manual JSON/CSV export (no plain-text disk cache in Reverse: 1999)',
    note: 'Reverse: 1999 does not save summon logs locally. Drop or paste a JSON/CSV file below (map 6-star units to rarity 5).',
  },
};

export interface GameSampleSpec {
  fiveStarItem: string;
  fourStarItem: string;
  fiveStarPity: number;
  fourStarPity: number;
}

export const GAME_SAMPLES: Record<GameKey, GameSampleSpec> = {
  wuwa: { fiveStarItem: 'Jinhsi', fourStarItem: 'Sanhua', fiveStarPity: 72, fourStarPity: 8 },
  hsr: { fiveStarItem: 'Firefly', fourStarItem: 'Asta', fiveStarPity: 76, fourStarPity: 9 },
  genshin: { fiveStarItem: 'Furina', fourStarItem: 'Bennett', fiveStarPity: 78, fourStarPity: 8 },
  zzz: { fiveStarItem: 'Hoshimi Miyabi', fourStarItem: 'Soukaku', fiveStarPity: 75, fourStarPity: 7 },
  r1999: { fiveStarItem: 'Lucy', fourStarItem: 'Bkornblume', fiveStarPity: 64, fourStarPity: 9 },
};

export function getGameSampleMeta(gameKey?: GameKey | null): GameSampleSpec {
  return GAME_SAMPLES[gameKey || 'wuwa'] || GAME_SAMPLES.wuwa;
}

export function getSampleImportRows(gameKey?: GameKey | null): PullImportRow[] {
  const sample = getGameSampleMeta(gameKey);
  return [
    {
      bannerType: 'featured_character',
      itemName: sample.fiveStarItem,
      rarity: 5,
      isFeatured: true,
      pityAtPull: sample.fiveStarPity,
    },
    {
      bannerType: 'featured_character',
      itemName: sample.fourStarItem,
      rarity: 4,
      isFeatured: true,
      pityAtPull: sample.fourStarPity,
    },
  ];
}

export function getSampleImport(gameKey?: GameKey | null, format: 'json' | 'csv' = 'json'): string {
  const rows = getSampleImportRows(gameKey);
  if (format === 'csv') {
    return rows.map((r) => `${r.bannerType},${r.itemName},${r.rarity},${r.isFeatured},${r.pityAtPull}`).join('\n');
  }
  return JSON.stringify(rows, null, 2);
}

export function getSampleImportPlaceholder(gameKey?: GameKey | null, format: 'json' | 'csv' = 'json'): string {
  const sample = getGameSampleMeta(gameKey);
  if (format === 'csv') {
    return `featured_character,${sample.fiveStarItem},5,true,${sample.fiveStarPity}`;
  }
  return `[{"bannerType":"featured_character","itemName":"${sample.fiveStarItem}","rarity":5,"isFeatured":true,"pityAtPull":${sample.fiveStarPity}}]`;
}

export const SAMPLE_IMPORT_JSON = getSampleImport('wuwa', 'json');

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

export function parsePullImport(format: 'json' | 'csv', payload: string): PullImportRow[] {
  if (format === 'json') {
    const parsed = JSON.parse(payload) as unknown;
    const raw = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && 'records' in parsed && Array.isArray((parsed as { records: unknown }).records)
        ? (parsed as { records: unknown[] }).records
        : null;
    if (!raw) {
      throw new Error('JSON payload must be an array of pulls ([...]) or an object with a records array.');
    }
    if (raw.length === 0) {
      throw new Error('No pull records found in JSON payload.');
    }
    return raw.map((item) => {
      const r = item as Record<string, unknown>;
      return {
        bannerType: String(r.bannerType || 'featured_character'),
        itemName: String(r.itemName || 'Unknown'),
        rarity: Number(r.rarity) || 3,
        isFeatured: Boolean(r.isFeatured),
        pityAtPull: Number(r.pityAtPull) || 1,
        ...(typeof r.source === 'string' && r.source ? { source: r.source } : {}),
        ...(typeof r.pulledAt === 'string' && r.pulledAt ? { pulledAt: r.pulledAt } : {}),
      };
    });
  }

  const lines = payload.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return [];
  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader = firstCols.includes('itemname') || firstCols.includes('item_name');
  const isExported8Col = hasHeader && firstCols[0] === 'id' && firstCols.includes('banner_type');
  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines.map((line) => {
    const cols = splitCsvLine(line);
    if (isExported8Col || (cols.length >= 8 && (cols[1] === 'featured_character' || cols[1] === 'featured_weapon' || cols[1] === 'standard'))) {
      const [, bannerType, itemName, rarity, isFeatured, pityAtPull, source, pulledAt] = cols;
      return {
        bannerType: bannerType || 'featured_character',
        itemName: itemName || 'Unknown',
        rarity: Number(rarity) || 3,
        isFeatured: isFeatured === 'true',
        pityAtPull: Number(pityAtPull) || 1,
        ...(source ? { source } : {}),
        ...(pulledAt ? { pulledAt } : {}),
      };
    }
    const [bannerType, itemName, rarity, isFeatured, pityAtPull] = cols;
    return {
      bannerType: bannerType || 'featured_character',
      itemName: itemName || 'Unknown',
      rarity: Number(rarity) || 3,
      isFeatured: isFeatured === 'true',
      pityAtPull: Number(pityAtPull) || 1,
    };
  });
}

function collectHttpsStrings(bytes: Uint8Array): string[] {
  const urls: string[] = [];
  const decoder = new TextDecoder('ascii');
  let start = -1;

  const isUrlChar = (b: number) =>
    b >= 0x21 && b <= 0x7e && b !== 0x22 && b !== 0x27 && b !== 0x3c && b !== 0x3e && b !== 0x60;

  for (let i = 0; i <= bytes.length; i++) {
    const valid = i < bytes.length && isUrlChar(bytes[i]);
    if (valid && start === -1) {
      start = i;
    } else if (!valid && start !== -1) {
      if (i - start > 24) {
        const segment = decoder.decode(bytes.subarray(start, i));
        let idx = segment.indexOf('https://');
        while (idx !== -1) {
          urls.push(segment.slice(idx));
          idx = segment.indexOf('https://', idx + 8);
        }
      }
      start = -1;
    }
  }
  return urls;
}

function normalizeHoyoCandidate(rawUrl: string, gameKey: 'hsr' | 'genshin' | 'zzz'): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.get('authkey')) return null;
    if (parsed.pathname.endsWith('/getGachaLog')) {
      return rawUrl;
    }
    if (gameKey === 'hsr' && parsed.hostname === 'gs.hoyoverse.com' && parsed.pathname.includes('/e20211215gacha')) {
      const apiUrl = new URL('https://public-operation-hkrpg-sg.hoyoverse.com/common/hkrpg_gacha_record/api/getGachaLog');
      apiUrl.search = parsed.search;
      return apiUrl.toString();
    }
  } catch {
    return null;
  }
  return null;
}

const HOYO_GAME_HINTS: Record<'hsr' | 'genshin' | 'zzz', string[]> = {
  hsr: ['hkrpg', 'hkrpg_global'],
  genshin: ['hk4e', 'hk4e_global'],
  zzz: ['nap', 'sl-os'],
};

function detectGameFromUrl(rawUrl: string): GameKey | null {
  if (rawUrl.includes('/aki/gacha/index.html') && rawUrl.includes('record_id=') && rawUrl.includes('player_id=')) {
    return 'wuwa';
  }
  for (const [game, hints] of Object.entries(HOYO_GAME_HINTS) as Array<['hsr' | 'genshin' | 'zzz', string[]]>) {
    if (hints.some((h) => rawUrl.includes(h))) {
      return game;
    }
  }
  return null;
}

function detectAnyOtherGameUrl(rawCandidates: string[], targetGame: GameKey): GameKey | null {
  for (let i = rawCandidates.length - 1; i >= 0; i--) {
    const raw = rawCandidates[i];
    const detected = detectGameFromUrl(raw);
    if (!detected || detected === targetGame) continue;
    if (detected === 'wuwa' || raw.includes('authkey=') || raw.includes('/getGachaLog')) {
      return detected;
    }
  }
  return null;
}

export interface GachaExtractionResult {
  candidates: string[];
  detectedOtherGame: GameKey | null;
}

// Extracts deduplicated gacha history URLs locally in the browser, ordered newest-offset-first,
// strictly isolated to the target game so mismatched cache files are flagged instead of mixed.
export function extractGachaCandidatesWithStatus(buffer: ArrayBuffer, gameKey: GameKey): GachaExtractionResult {
  const rawCandidates = collectHttpsStrings(new Uint8Array(buffer));

  if (gameKey === 'wuwa') {
    const out: string[] = [];
    const seen = new Set<string>();
    for (let i = rawCandidates.length - 1; i >= 0; i--) {
      const c = rawCandidates[i];
      if (detectGameFromUrl(c) === 'wuwa') {
        try {
          const frag = c.split('?')[1] || '';
          const rec = new URLSearchParams(frag).get('record_id') || c;
          if (!seen.has(rec)) {
            seen.add(rec);
            out.push(c);
            if (out.length >= 10) break;
          }
        } catch {
          // ignore malformed candidate
        }
      }
    }
    return {
      candidates: out,
      detectedOtherGame: out.length === 0 ? detectAnyOtherGameUrl(rawCandidates, 'wuwa') : null,
    };
  }

  if (gameKey === 'hsr' || gameKey === 'genshin' || gameKey === 'zzz') {
    const preferred: string[] = [];
    const neutralFallback: string[] = [];
    const seenKeys = new Set<string>();
    let detectedOtherGame: GameKey | null = null;

    for (let i = rawCandidates.length - 1; i >= 0; i--) {
      const raw = rawCandidates[i];
      if (detectGameFromUrl(raw) === 'wuwa') {
        detectedOtherGame ??= 'wuwa';
        continue;
      }
      const normalized = normalizeHoyoCandidate(raw, gameKey);
      if (!normalized) continue;
      const detected = detectGameFromUrl(normalized);
      if (detected && detected !== gameKey) {
        detectedOtherGame ??= detected;
        continue;
      }
      try {
        const ak = new URL(normalized).searchParams.get('authkey') || normalized;
        if (seenKeys.has(ak)) continue;
        seenKeys.add(ak);
        if (detected === gameKey) {
          preferred.push(normalized);
        } else {
          neutralFallback.push(normalized);
        }
      } catch {
        // ignore malformed candidate
      }
    }
    const merged = preferred.length > 0 ? preferred : neutralFallback;
    return {
      candidates: merged.slice(0, 12),
      detectedOtherGame: merged.length === 0 ? detectedOtherGame : null,
    };
  }

  return {
    candidates: [],
    detectedOtherGame: detectAnyOtherGameUrl(rawCandidates, gameKey),
  };
}

export function extractGachaCandidatesFromBytes(buffer: ArrayBuffer, gameKey: GameKey): string[] {
  return extractGachaCandidatesWithStatus(buffer, gameKey).candidates;
}

export function extractGachaUrlFromBytes(buffer: ArrayBuffer, gameKey: GameKey): string | null {
  return extractGachaCandidatesFromBytes(buffer, gameKey)[0] || null;
}

export function describeRedactedSourceUrl(sourceUrl: string): string {
  try {
    const parsed = new URL(sourceUrl);
    return `${parsed.hostname}${parsed.pathname} (token redacted)`;
  } catch {
    return 'Detected gacha history endpoint (token redacted)';
  }
}
