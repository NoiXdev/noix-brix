/**
 * Stand-in map tiles for the playground: each tile is an SVG drawn from a `data:` address, a grid
 * square that names its own zoom and position, so the map pans and zooms over something visible
 * and the page asks no server for a tile. The `{z}`, `{x}` and `{y}` stay unencoded, for the map
 * library to fill in.
 */
function tiles(ground: string, line: string, ink: string): string {
    const head = encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">` +
            `<rect width="256" height="256" fill="${ground}"/>` +
            `<path d="M0 .5H256M.5 0V256M0 128H256M128 0V256" stroke="${line}" fill="none"/>` +
            `<text x="12" y="28" font-family="sans-serif" font-size="14" fill="${ink}">`,
    );
    const tail = encodeURIComponent(`</text></svg>`);
    return `data:image/svg+xml,${head}{z}%2F{x}%2F{y}${tail}`;
}

/** The light tiles: a pale ground with grey grid lines. */
export const STAND_IN_TILES = tiles('#eef1ec', '#c9cfc6', '#6b7268');

/** The dark tiles, drawn while the map is in dark mode. */
export const STAND_IN_TILES_DARK = tiles('#1f2320', '#3a403b', '#9aa198');

/** What the stand-in tiles are credited to. */
export const STAND_IN_ATTRIBUTION = 'Stand-in tiles drawn by the playground';
