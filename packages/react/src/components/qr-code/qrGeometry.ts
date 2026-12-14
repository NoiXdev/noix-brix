/**
 * The QR code's geometry, in whole CSS pixels. Private to the family and restated in each
 * package: a core helper would be public API nobody asked for.
 */

/** The smallest module the part draws: under it, phone cameras fail in practice. */
const MIN_MODULE = 2;

/** The quiet zone a scanner needs, in modules, on each side. */
const QUIET_ZONE = 4;

/**
 * The module's size and the quiet zone's offset for a code of `modules` a side on a plate of
 * `size` CSS pixels. The module is the largest whole pixel count that leaves four modules of
 * quiet zone on every side; what is left goes to the zone, split evenly. `null` when the module
 * would be under 2 pixels: the code is too long for the size.
 */
export function qrModule(modules: number, size: number): { module: number; offset: number } | null {
    const module = Math.floor(size / (modules + 2 * QUIET_ZONE));
    if (module < MIN_MODULE) return null;
    return { module, offset: Math.floor((size - module * modules) / 2) };
}

/**
 * One SVG path for the dark modules of `matrix`: a rectangle per maximal run of dark modules in a
 * row, each `module` pixels tall, offset by `offset` on both axes.
 */
export function qrPath(
    matrix: readonly (readonly boolean[])[],
    module: number,
    offset: number,
): string {
    let path = '';
    matrix.forEach((row, y) => {
        let x = 0;
        while (x < row.length) {
            if (!row[x]) {
                x++;
                continue;
            }
            const start = x;
            while (x < row.length && row[x]) x++;
            const width = (x - start) * module;
            path += `M${offset + start * module} ${offset + y * module}h${width}v${module}h-${width}z`;
        }
    });
    return path;
}
