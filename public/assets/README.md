# TrackurGacha.Com Local Asset Drop Directory

Drop custom images in these folders to customize your TrackurGacha.Com interface.

Supported image formats: `.png`, `.webp`, `.jpg`, `.jpeg`, `.svg`, `.avif` (if multiple extensions share the same name, priority is `.svg`, `.webp`, `.png`, `.jpg`, `.jpeg`, `.avif`).

## Folders & Naming Convention

### `site/`
- `logo.png` (or `.svg` / `.webp`) -> Website logo shown in the desktop sidebar, mobile header, and login/register pages (recommended square or 1:1 mark, min 128x128px; also used if `icon.*` is absent).
- `icon.png` (optional) -> Compact website icon (32x32 / 64x64). Note: browser tab favicon is `frontend/src/app/favicon.ico`.

### `games/`
- Exact filenames matching each `gameKey`: `wuwa.png`, `hsr.png`, `genshin.png`, `zzz.png`, `r1999.png` (recommended 1:1 square, 128x128px).

### `splash/<game-folder>/`
- Character splash arts organized by game folder:
  - `genshin-impact/<character-slug>.png`
  - `honkai-star-rail/<character-slug>.png`
  - `zenless-zone-zero/<character-slug>.png`
  - `wuthering-waves/<character-slug>.png`
  - `reverse-1999/<character-slug>.png`
- Filenames match the lowercase slug of `featuredUnit` / `itemName` (e.g. `furina.png`, `aeon-aha.png`, `silver-wolf-lv-999.png`, `severian.png`).

### `banners/`
- Optional wide 16:9 banner overrides matching `<featuredUnit-slug>.png` or `<gameKey>-<bannerType>.png` (e.g. `wuwa-featured_character.png`). Recommended 16:9 landscape (e.g. `1280x720` or `960x540`).

Until files are placed, the UI renders honest placeholders with zero 404 console errors.
