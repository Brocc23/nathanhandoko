import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const SUPPORTED_EXTENSIONS = ['.svg', '.webp', '.png', '.jpg', '.jpeg', '.avif'];

async function collectFiles(
  dirPath: string,
  urlPrefix: string,
  target: Record<string, string>,
  overwrite: boolean
) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const sortedEntries = entries
      .filter((entry) => entry.isFile())
      .sort((a, b) => {
        const extA = path.extname(a.name).toLowerCase();
        const extB = path.extname(b.name).toLowerCase();
        const indexA = SUPPORTED_EXTENSIONS.indexOf(extA);
        const indexB = SUPPORTED_EXTENSIONS.indexOf(extB);
        if (indexA === -1 && indexB === -1) return 0;
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexB - indexA;
      });

    for (const entry of sortedEntries) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTENSIONS.includes(ext)) {
        const baseName = path.basename(entry.name, ext).toLowerCase();
        if (overwrite || !target[baseName]) {
          target[baseName] = `${urlPrefix}/${entry.name}`;
        }
      }
    }
  } catch {
    // Gracefully skip missing directories
  }
}

async function collectNestedAssets(
  rootPath: string,
  urlRoot: string,
  target: Record<string, string>
) {
  try {
    const subDirs = await fs.readdir(rootPath, { withFileTypes: true });
    for (const sub of subDirs) {
      if (!sub.isDirectory()) continue;
      await collectFiles(
        path.join(rootPath, sub.name),
        `${urlRoot}/${sub.name}`,
        target,
        false
      );
    }
  } catch {
    // Gracefully skip missing directories
  }
}

export async function GET() {
  const manifest: {
    site: Record<string, string>;
    games: Record<string, string>;
    banners: Record<string, string>;
    weapons: Record<string, string>;
  } = {
    site: {},
    games: {},
    banners: {},
    weapons: {},
  };

  const folders = ['site', 'games', 'banners'] as const;
  for (const folder of folders) {
    const dirPath = path.join(process.cwd(), 'public', 'assets', folder);
    await collectFiles(dirPath, `/assets/${folder}`, manifest[folder], true);
  }

  await collectNestedAssets(
    path.join(process.cwd(), 'public', 'assets', 'splash'),
    '/assets/splash',
    manifest.banners
  );

  await collectNestedAssets(
    path.join(process.cwd(), 'public', 'assets', 'weapons'),
    '/assets/weapons',
    manifest.weapons
  );

  return NextResponse.json(manifest);
}
