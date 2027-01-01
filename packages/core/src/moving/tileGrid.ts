import { withRowSelected, type SelectionKey } from '../dataTable/selection';
import {
    VIRTUAL_INITIAL_ROWS,
    pageRows,
    scrollTopFor,
    type VirtualSegment,
} from '../dataTable/virtual';
import { messageRangeSelection } from '../messages/messageList';

/**
 * The arithmetic of a grid of tiles: how many stand side by side, where an arrow goes, and which
 * lines a windowed grid draws when group headings, which have a height of their own, stand between
 * them (ADR 0042). Pure: every size is passed in, nothing is read from a document.
 *
 * TWO HEIGHTS. Every tile is as tall as the one measured and every heading as tall as the one
 * measured; the same gap stands between any two of them. A list without groups is one section
 * without a heading.
 */

/** The gap between two tiles, two lines, and a heading and its first line, in pixels. */
export const TILE_GRID_GAP = 12;

/** The least width of a tile, in pixels, where the caller sets none. */
export const TILE_GRID_MIN_WIDTH = 160;

/** A tile's height before one is measured: a 160px tile's, with a second line. */
export const TILE_GRID_ESTIMATED_HEIGHT = 170;

/** A heading's height before one is measured. */
export const TILE_GRID_ESTIMATED_HEADING = 32;

/** How many lines a windowed grid draws beyond each edge of its view. */
export const TILE_GRID_OVERSCAN = 2;

/** The tiles a windowed grid draws before anything is measured. */
export const TILE_GRID_INITIAL_TILES = VIRTUAL_INITIAL_ROWS;

/** How many tiles are drawn as shapes while the first page loads. */
export const TILE_GRID_SKELETONS = 12;

/** A run of tiles under one heading, or all of them under none. */
export interface TileSection {
    /** The group's key; `null` for the one section of a list without groups. */
    key: string | number | null;
    /** The first tile's index in the list. */
    start: number;
    /** The index after the last tile: `start < end`. */
    end: number;
}

/**
 * The sections of a list: each run of neighbours with the same key, as a data table folds its rows
 * under headers. The caller orders the list, so a group that comes back later is a second section.
 */
export function tileSections<T>(
    rows: readonly T[],
    groupKey?: (row: T) => string | number,
): TileSection[] {
    if (rows.length === 0) return [];
    if (groupKey === undefined) return [{ key: null, start: 0, end: rows.length }];
    const sections: TileSection[] = [];
    rows.forEach((row, index) => {
        const key = groupKey(row);
        const last = sections[sections.length - 1];
        if (last !== undefined && last.key === key) last.end = index + 1;
        else sections.push({ key, start: index, end: index + 1 });
    });
    return sections;
}

/**
 * How many tiles stand side by side in a grid `width` wide: what CSS's
 * `repeat(auto-fill, minmax(min, 1fr))` draws, so the keys and the window agree with the screen. At
 * least one, also before anything is measured.
 */
export function tileColumns(width: number, minWidth: number, gap: number = TILE_GRID_GAP): number {
    const least = Math.max(1, minWidth);
    return Math.max(1, Math.floor((width + gap) / (least + gap)) || 1);
}

/** The lines of the sections, from top to bottom: a section's last line can be short. */
export function tileLines(
    sections: readonly TileSection[],
    columns: number,
): { start: number; end: number }[] {
    const lines: { start: number; end: number }[] = [];
    for (const section of sections) {
        for (let start = section.start; start < section.end; start += columns) {
            lines.push({ start, end: Math.min(start + columns, section.end) });
        }
    }
    return lines;
}

/** What `tileKeyAction` reads of a keydown. */
export interface TileKey {
    key: string;
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
}

/**
 * The tile a key goes to from the tile at `index`, or `null` for a key that moves nothing. Two
 * axes, and both clamp: ArrowLeft and ArrowRight follow the reading direction and stop at the
 * line's ends; ArrowUp and ArrowDown keep the column, take the last tile of a shorter line, cross
 * from one group into the next and stop at the first and the last line; PageUp and PageDown do so by
 * `page` lines. Home and End go to the line's ends, and with Ctrl or Meta to the list's. Shift
 * changes nothing here: what it selects is the caller's. A key with Alt, or an arrow or a page key
 * with Ctrl or Meta, is the browser's.
 */
export function tileKeyAction(
    event: TileKey,
    index: number,
    lines: readonly { start: number; end: number }[],
    { page, rtl = false }: { page: number; rtl?: boolean },
): number | null {
    const at = lines.findIndex((line) => index >= line.start && index < line.end);
    if (at < 0 || event.altKey === true) return null;
    const line = lines[at]!;
    const command = event.ctrlKey === true || event.metaKey === true;
    if (event.key === 'Home') return command ? lines[0]!.start : line.start;
    if (event.key === 'End') return (command ? lines[lines.length - 1]! : line).end - 1;
    if (command) return null;
    const column = index - line.start;
    const toLine = (next: number): number => {
        const clamped = Math.max(0, Math.min(lines.length - 1, next));
        // Past the end the tile stays where it is, also when its own line is the shorter one.
        const to = lines[clamped]!;
        return Math.min(to.start + column, to.end - 1);
    };
    switch (event.key) {
        case 'ArrowRight':
        case 'ArrowLeft': {
            const step = (event.key === 'ArrowRight') === rtl ? -1 : 1;
            return Math.max(line.start, Math.min(line.end - 1, index + step));
        }
        case 'ArrowDown':
            return toLine(at + 1);
        case 'ArrowUp':
            return toLine(at - 1);
        case 'PageDown':
            return toLine(at + page);
        case 'PageUp':
            return toLine(at - page);
        default:
            return null;
    }
}

/** The measured sizes a windowed grid is laid out by. */
export interface TileMetrics {
    /** How many tiles stand side by side (`tileColumns`). */
    columns: number;
    /** A tile's height in pixels. */
    tileHeight: number;
    /** A heading's height in pixels; a section with the key `null` has none. */
    headingHeight: number;
    gap?: number;
}

/** What `tileWindow` reads: the sections, the sizes and the scroll position. */
export interface TileWindowInput extends TileMetrics {
    sections: readonly TileSection[];
    /** The scroll box's `scrollTop`. */
    scrollTop: number;
    /** The scroll box's `clientHeight`. */
    viewportHeight: number;
    /** How far below the box's scrolled content's top the first section begins. */
    offset?: number;
    /** The lines drawn beyond each edge of the view. */
    overscan?: number;
    /** Tiles that stay drawn wherever the scroll is: the stop, one whose menu is open. */
    keep?: readonly number[];
}

/** A stretch of a windowed grid: a gap of a height, or a section with what it draws. */
export type TileSegment =
    | {
          type: 'gap';
          /** The gap's height in pixels, always above 0. */
          height: number;
      }
    | {
          type: 'section';
          /** The section's place among the sections. */
          section: number;
          /** Its gaps, and its runs of tiles as indices of the list. */
          parts: VirtualSegment[];
      };

interface Placed {
    /** Where the section begins, below the first section's top. */
    top: number;
    /** Where its first line begins. */
    tiles: number;
    lines: number;
    height: number;
}

function place(sections: readonly TileSection[], sizes: TileMetrics): Placed[] {
    const gap = sizes.gap ?? TILE_GRID_GAP;
    let top = 0;
    return sections.map((section) => {
        const lines = Math.ceil((section.end - section.start) / sizes.columns);
        const heading = section.key === null ? 0 : sizes.headingHeight + gap;
        const height = heading + lines * (sizes.tileHeight + gap) - gap;
        const placed = { top, tiles: top + heading, lines, height };
        top += height + gap;
        return placed;
    });
}

/**
 * What a windowed grid draws for a scroll position: every line that meets the view, two more on
 * each side, and the line of every kept tile. A section with a drawn line, or whose heading meets
 * the view, is drawn with its heading, which names it, however far above the view that stands; the
 * others are gaps. A gap stands for whole lines or whole sections, without the grid's gap on either
 * side of it, so the drawn parts and the gaps in the same grid are as tall as the whole list.
 */
export function tileWindow(input: TileWindowInput): TileSegment[] {
    const gap = input.gap ?? TILE_GRID_GAP;
    const { sections, columns, tileHeight } = input;
    if (sections.length === 0) return [];
    const placed = place(sections, input);
    const step = tileHeight + gap;
    const last = placed[placed.length - 1]!;
    const viewport = Math.max(0, input.viewportHeight);
    const offset = input.offset ?? 0;
    const furthest = Math.max(0, offset + last.top + last.height - viewport);
    const top = Math.min(Math.max(0, input.scrollTop), furthest) - offset;
    const extra = (input.overscan ?? TILE_GRID_OVERSCAN) * step;
    const from = top - extra;
    const to = top + viewport + extra;
    const kept = (input.keep ?? []).filter((index) => Number.isInteger(index));

    const segments: TileSegment[] = [];
    let hidden = 0;
    const flush = (): void => {
        if (hidden > 0) segments.push({ type: 'gap', height: hidden - gap });
        hidden = 0;
    };
    sections.forEach((section, at) => {
        const { top: begins, tiles, lines, height } = placed[at]!;
        const first = Math.min(lines, Math.max(0, Math.floor((from - tiles + gap) / step)));
        const after = Math.max(first, Math.min(lines, Math.ceil((to - tiles) / step)));
        const runs: [number, number][] = after > first ? [[first, after]] : [];
        for (const index of kept) {
            if (index < section.start || index >= section.end) continue;
            const line = Math.floor((index - section.start) / columns);
            runs.push([line, line + 1]);
        }
        const headed = section.key !== null && begins < to && tiles > from;
        if (runs.length === 0 && !headed) {
            hidden += height + gap;
            return;
        }
        flush();
        runs.sort((a, b) => a[0] - b[0]);
        const parts: VirtualSegment[] = [];
        const skip = (count: number): void => {
            if (count > 0) parts.push({ type: 'gap', height: count * step - gap });
        };
        let drawn = 0;
        for (const [start, end] of runs) {
            if (end <= drawn) continue;
            const begin = Math.max(start, drawn);
            skip(begin - drawn);
            const previous = parts[parts.length - 1];
            const tilesFrom = section.start + begin * columns;
            const tilesTo = Math.min(section.end, section.start + end * columns);
            if (previous?.type === 'rows') previous.end = tilesTo;
            else parts.push({ type: 'rows', start: tilesFrom, end: tilesTo });
            drawn = end;
        }
        skip(lines - drawn);
        segments.push({ type: 'section', section: at, parts });
    });
    flush();
    return segments;
}

/** The scroll position that brings the tile at `index` into view, moving no further than needed. */
export function tileScrollTop(
    index: number,
    input: TileMetrics & {
        sections: readonly TileSection[];
        scrollTop: number;
        viewportHeight: number;
        offset?: number;
    },
): number {
    const at = input.sections.findIndex(({ start, end }) => index >= start && index < end);
    if (at < 0) return input.scrollTop;
    const section = input.sections[at]!;
    const line = Math.floor((index - section.start) / input.columns);
    const step = input.tileHeight + (input.gap ?? TILE_GRID_GAP);
    return scrollTopFor({
        index: 0,
        rowHeight: input.tileHeight,
        scrollTop: input.scrollTop,
        viewportHeight: input.viewportHeight,
        offset: (input.offset ?? 0) + place(input.sections, input)[at]!.tiles + line * step,
        stickyHeight: 0,
    });
}

/** How many lines PageUp and PageDown move by: the ones that fit in the view, at least one. */
export function tilePageLines(viewportHeight: number, tileHeight: number, gap = TILE_GRID_GAP) {
    return pageRows(viewportHeight + gap, 0, tileHeight + gap);
}

/** What a grid of tiles remembers between two presses, for the next range. */
export interface TileRange {
    /** The tile a range starts at. */
    anchor: SelectionKey;
    /** The selection the range is added to. */
    base: readonly SelectionKey[];
    /** The selection the last press made: another one now means the memory is out of date. */
    made: readonly SelectionKey[];
}

function sameKeys(a: readonly SelectionKey[], b: readonly SelectionKey[]): boolean {
    return a.length === b.length && a.every((key, index) => key === b[index]);
}

/** One tile chosen or let go; the next range starts at it. */
export function toggleTile(
    selected: readonly SelectionKey[],
    key: SelectionKey,
): { selected: SelectionKey[]; range: TileRange } {
    const made = withRowSelected(selected, key, !selected.includes(key));
    return { selected: made, range: { anchor: key, base: made, made } };
}

/**
 * The range from the anchor to `to`, added to what was chosen before it began: the message list's
 * rule (`messageRangeSelection`), so a range that shrinks lets its tiles go again. Without a memory,
 * or when the selection has changed by another hand since, a new range starts at `from`. A tile
 * `allowed` refuses can be an end of the range and is passed over in it.
 */
export function extendTiles(
    selected: readonly SelectionKey[],
    loaded: readonly SelectionKey[],
    range: TileRange | null,
    from: SelectionKey,
    to: SelectionKey,
    allowed: (key: SelectionKey) => boolean = () => true,
): { selected: SelectionKey[]; range: TileRange } {
    const kept = range !== null && sameKeys(range.made, selected) ? range : null;
    const anchor = kept?.anchor ?? from;
    const base = kept?.base ?? selected;
    const before = new Set(base);
    const made = messageRangeSelection(base, loaded, anchor, to).filter(
        (key) => before.has(key) || allowed(key),
    );
    return { selected: made, range: { anchor, base, made } };
}
