// The parts catalogue the "Many rows" and "Long lists" sections list: 20,000 brake pads, handed
// out a page at a time. Pure, so both playgrounds draw the same rows from the same numbers.

/** One part on a shelf of the workshop's store. */
export interface CataloguePart {
    id: string;
    name: string;
    shelf: string;
    stock: number;
}

/** How many parts the whole catalogue holds. */
export const PART_COUNT = 20000;

/** How many parts one page brings. */
export const PART_PAGE = 1000;

/** How long a page takes to arrive, in milliseconds. */
export const PART_DELAY = 600;

/** How many parts the long tables hold at once. */
export const LONG_COUNT = 2000;

/** How many parts the reserved table knows of before any has loaded past its first page. */
export const RESERVED_COUNT = 5000;

/** How many parts one page of the reserved table brings. */
export const RESERVED_PAGE = 250;

/** `count` parts, numbered from `from` (1 is the first part). */
export function makeParts(from: number, count: number): CataloguePart[] {
    return Array.from({ length: Math.max(0, count) }, (_, i) => {
        const n = from + i;
        const number = String(n).padStart(5, '0');
        return {
            id: `part-${number}`,
            name: `Brake pad #${number}`,
            shelf: `${String.fromCharCode(65 + (n % 6))}${(n % 12) + 1}`,
            stock: (n * 7) % 40,
        };
    });
}
