import { describe, expect, it } from 'vitest';
import {
    TILE_GRID_GAP,
    extendTiles,
    tileColumns,
    tileKeyAction,
    tileLines,
    tilePageLines,
    tileScrollTop,
    tileSections,
    tileWindow,
    toggleTile,
    type TileSegment,
} from './tileGrid';

const list = (groups: Record<string, number>): string[] =>
    Object.entries(groups).flatMap(([group, count]) => Array<string>(count).fill(group));
const sizes = { tileHeight: 100, headingHeight: 30 };

/** The height the segments stand for once drawn in grids with the gap between every two parts. */
function drawnHeight(
    segments: readonly TileSegment[],
    sections: ReturnType<typeof tileSections>,
    columns: number,
): number {
    const stack = (heights: number[]): number =>
        heights.reduce((sum, height) => sum + height, 0) + (heights.length - 1) * TILE_GRID_GAP;
    return stack(
        segments.map((segment) => {
            if (segment.type === 'gap') return segment.height;
            const headed = sections[segment.section]!.key !== null;
            return stack([
                ...(headed ? [sizes.headingHeight] : []),
                ...segment.parts.flatMap((part) =>
                    part.type === 'gap'
                        ? [part.height]
                        : Array<number>(Math.ceil((part.end - part.start) / columns)).fill(
                              sizes.tileHeight,
                          ),
                ),
            ]);
        }),
    );
}

describe('tileSections', () => {
    it('is one section without a heading for a list without groups, and none for no list', () => {
        expect(tileSections(['a', 'b'])).toEqual([{ key: null, start: 0, end: 2 }]);
        expect(tileSections([])).toEqual([]);
    });
    it('is one per run of neighbours, so a key that comes back is a second one', () => {
        expect(tileSections(['a', 'a', 'b', 'a'], (row) => row)).toEqual([
            { key: 'a', start: 0, end: 2 },
            { key: 'b', start: 2, end: 3 },
            { key: 'a', start: 3, end: 4 },
        ]);
    });
});

describe('tileColumns', () => {
    it("counts as the stylesheet's auto-fill does", () => {
        // Two tiles need 160 + 12 + 160.
        expect(tileColumns(331, 160)).toBe(1);
        expect(tileColumns(332, 160)).toBe(2);
        expect(tileColumns(1000, 160)).toBe(5);
    });
    it('is never under one', () => {
        for (const width of [0, 20, Number.NaN]) expect(tileColumns(width, 160)).toBe(1);
    });
});

describe('tileKeyAction', () => {
    // 0 1 2 | 3 4 || 5 6 7 | 8 9 10 | 11
    const lines = tileLines(
        tileSections(list({ folders: 5, files: 7 }), (row) => row),
        3,
    );
    const go = (key: string, index: number, extra = {}, rtl = false) =>
        tileKeyAction({ key, ...extra }, index, lines, { page: 2, rtl });

    it('stops at the ends of a line, in the reading direction', () => {
        expect(go('ArrowRight', 0)).toBe(1);
        expect(go('ArrowRight', 2)).toBe(2);
        expect(go('ArrowRight', 4)).toBe(4);
        expect(go('ArrowLeft', 3)).toBe(3);
        expect(go('ArrowLeft', 1, {}, true)).toBe(2);
        expect(go('ArrowRight', 0, {}, true)).toBe(0);
    });
    it('keeps the column, takes the last tile of a shorter line and crosses groups', () => {
        expect(go('ArrowDown', 0)).toBe(3);
        expect(go('ArrowDown', 2)).toBe(4);
        expect(go('ArrowDown', 4)).toBe(6);
        expect(go('ArrowUp', 7)).toBe(4);
        expect(go('ArrowDown', 10)).toBe(11);
    });
    it('clamps at the first and the last line', () => {
        expect(go('ArrowUp', 1)).toBe(1);
        expect(go('ArrowDown', 11)).toBe(11);
        expect(go('PageDown', 8)).toBe(11);
        expect(go('PageUp', 3)).toBe(0);
    });
    it('goes by a page of lines, to the ends of a line, and with Ctrl or Meta of the list', () => {
        expect(go('PageDown', 1)).toBe(6);
        expect(go('Home', 10)).toBe(8);
        expect(go('End', 3)).toBe(4);
        expect(go('Home', 10, { ctrlKey: true })).toBe(0);
        expect(go('End', 0, { metaKey: true })).toBe(11);
    });
    it('leaves every other key, and one with a modifier that is not its own', () => {
        expect(go('a', 0)).toBeNull();
        expect(go('ArrowDown', 0, { altKey: true })).toBeNull();
        expect(go('Home', 5, { altKey: true })).toBeNull();
        expect(go('ArrowRight', 0, { ctrlKey: true })).toBeNull();
        expect(go('PageDown', 0, { metaKey: true })).toBeNull();
        expect(tileKeyAction({ key: 'End' }, 99, lines, { page: 1 })).toBeNull();
    });
});

describe('tileWindow', () => {
    const grouped = tileSections(list({ a: 7, b: 1, c: 40, d: 3, e: 9 }), (row) => row);
    const flat = tileSections(Array.from({ length: 5000 }));

    it('is as tall as the whole list at every scroll position, headings included', () => {
        for (const sections of [grouped, flat]) {
            for (const columns of [1, 3, 5]) {
                const all = drawnHeight(
                    tileWindow({
                        ...sizes,
                        sections,
                        columns,
                        scrollTop: 0,
                        viewportHeight: 1e9,
                    }),
                    sections,
                    columns,
                );
                for (const scrollTop of [0, 1, 131, 142, 700, 1500, 2900, 40_000, 1e9]) {
                    const segments = tileWindow({
                        ...sizes,
                        sections,
                        columns,
                        scrollTop,
                        viewportHeight: 350,
                        keep: [2, 45],
                    });
                    expect(drawnHeight(segments, sections, columns)).toBe(all);
                }
            }
        }
    });

    it('draws every line that meets the view, and two beyond each edge', () => {
        const [before, section, after] = (() => {
            const [only] = tileWindow({
                ...sizes,
                sections: flat,
                columns: 4,
                scrollTop: 112 * 100,
                viewportHeight: 224,
            });
            if (only?.type !== 'section') throw new Error('no section');
            return only.parts;
        })();
        expect(before).toEqual({ type: 'gap', height: 98 * 112 - 12 });
        expect(section).toEqual({ type: 'rows', start: 98 * 4, end: 104 * 4 });
        expect(after?.type).toBe('gap');
    });

    it('draws the heading of a section whose tiles are drawn, and gaps for the rest', () => {
        const drawn = tileWindow({
            ...sizes,
            sections: grouped,
            columns: 1,
            scrollTop: 3000,
            viewportHeight: 200,
        });
        expect(drawn.map((segment) => segment.type)).toEqual(['gap', 'section', 'gap']);
        expect(drawn[1]).toMatchObject({ section: 2 });
    });

    it('keeps a tile far away in its section, whole line and all', () => {
        const drawn = tileWindow({
            ...sizes,
            sections: grouped,
            columns: 3,
            scrollTop: 0,
            viewportHeight: 100,
            keep: [59],
        });
        const kept = drawn[drawn.length - 1];
        expect(kept).toMatchObject({ type: 'section', section: 4 });
        expect(kept?.type === 'section' && kept.parts).toEqual([
            { type: 'gap', height: 2 * 112 - 12 },
            { type: 'rows', start: 57, end: 60 },
        ]);
    });

    it('takes the offset of what stands above the tiles, and draws nothing of nothing', () => {
        const at = (offset: number, scrollTop: number) =>
            tileWindow({
                ...sizes,
                sections: flat,
                columns: 1,
                scrollTop,
                viewportHeight: 100,
                offset,
            });
        expect(at(500, 5500)).toEqual(at(0, 5000));
        expect(
            tileWindow({
                ...sizes,
                sections: [],
                columns: 1,
                scrollTop: 0,
                viewportHeight: 9,
            }),
        ).toEqual([]);
    });
});

describe('tileScrollTop', () => {
    const sections = tileSections(list({ a: 4, b: 6 }), (row) => row);
    const at = (index: number, scrollTop: number) =>
        tileScrollTop(index, { ...sizes, sections, columns: 2, scrollTop, viewportHeight: 150 });
    // a: heading 0-30, lines 42-142 and 154-254; b: heading 266-296, lines 308, 420, 532.
    it('moves no further than the tile needs, past the headings', () => {
        expect(at(4, 0)).toBe(308 + 100 - 150);
        expect(at(4, 300)).toBe(300);
        expect(at(0, 500)).toBe(42);
        expect(at(99, 70)).toBe(70);
    });
});

it('tilePageLines counts the lines that fit, and never none', () => {
    expect(tilePageLines(436, 100)).toBe(4);
    expect(tilePageLines(435, 100)).toBe(3);
    expect(tilePageLines(20, 100)).toBe(1);
});

describe('choosing', () => {
    const loaded = ['a', 'b', 'c', 'd', 'e'];

    it('starts the next range at the tile that was toggled, and keeps what was chosen before', () => {
        const first = toggleTile(['away'], 'b');
        expect(first.selected).toEqual(['away', 'b']);
        const longer = extendTiles(first.selected, loaded, first.range, 'a', 'd');
        expect(longer.selected).toEqual(['away', 'b', 'c', 'd']);
        // Back again, and past the anchor: the range is made anew, never added up.
        const other = extendTiles(longer.selected, loaded, longer.range, 'd', 'a');
        expect(other.selected).toEqual(['away', 'b', 'a']);
        expect(toggleTile(first.selected, 'b').selected).toEqual(['away']);
    });

    it('starts at the given tile without a memory, and once the selection changed elsewhere', () => {
        expect(extendTiles([], loaded, null, 'b', 'c').selected).toEqual(['b', 'c']);
        const { range } = toggleTile(['a'], 'b');
        expect(extendTiles([], loaded, range, 'd', 'e').selected).toEqual(['d', 'e']);
    });

    it('passes over a tile that may not be chosen, also as an end', () => {
        const allowed = (key: string | number) => key !== 'c';
        expect(extendTiles([], loaded, null, 'a', 'd', allowed).selected).toEqual(['a', 'b', 'd']);
        expect(extendTiles([], loaded, null, 'a', 'c', allowed).selected).toEqual(['a', 'b']);
    });
});
