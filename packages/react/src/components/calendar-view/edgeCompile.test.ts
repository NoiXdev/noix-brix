import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import {
    CALENDAR_COLUMN_DAY_TWO,
    CALENDAR_COLUMN_HEADER,
    CALENDAR_DAY,
    CALENDAR_DAY_HEADER,
    CALENDAR_HEADING_HEADER,
    CALENDAR_HOURS_BODY_TALL,
    CALENDAR_HOUR_TALL,
    CALENDAR_WEEK,
    CALENDAR_WEEK_NUMBER,
    CALENDAR_WEEK_SIX,
    CALENDAR_DAY_NUMBER,
    monthWeekTracks,
    CALENDAR_WALL,
    CALENDAR_WALL_DAY,
    CALENDAR_WALL_DAYS,
    CALENDAR_WALL_HEADING,
    calendarWallStack,
    CALENDAR_WALL_ITEM,
    CALENDAR_WALL_TODAY,
    CALENDAR_BAR_TENTATIVE,
    CALENDAR_DOT_TENTATIVE,
    CALENDAR_EDGE,
    CALENDAR_TENTATIVE,
    tentativeDotInk,
} from './calendarClasses';

/*
 * A class Tailwind never compiles fails silently (invariant 8). The start edge reads its colour
 * through an arbitrary value, a second one behind `dark:` for a colour tone's dark mark, so each
 * colour utility is compiled with the tokens package's own dark variant and held to a rule that
 * names its property.
 */
const require = createRequire(import.meta.url);
const wiring = readFileSync(require.resolve('@noix-dev/brix-tokens/wiring.css'), 'utf8');
const DARK = /^@custom-variant dark .*;$/m.exec(wiring)?.[0];

describe('the start edge utilities', () => {
    it('compiles the edge colour for each mode', async () => {
        expect(DARK).toBeDefined();
        const compiler = await compile(`${DARK}\n@tailwind utilities;`, { base: '/' });
        const tokens = CALENDAR_EDGE.split(' ').filter((token) => token.includes('--brix-tone'));
        expect(tokens).toEqual([
            'border-s-(color:--brix-tone-edge)',
            'dark:border-s-(color:--brix-tone-edge-dark)',
        ]);
        for (const token of tokens) {
            const css = compiler.build([token]);
            const property = /--brix-tone-[a-z-]+/.exec(token)![0];
            expect(css, token).toContain(`var(${property})`);
            if (token.startsWith('dark:')) expect(css, token).toContain(':is(.dark *)');
            else expect(css, token).not.toContain('.dark');
        }
    });

    it('compiles the tentative look for each mode', async () => {
        // A compiler's `build` keeps every class it was given, so each token takes its own.
        const fresh = () => compile(`${DARK}\n@tailwind utilities;`, { base: '/' });
        const tone = [CALENDAR_TENTATIVE, CALENDAR_BAR_TENTATIVE, tentativeDotInk('colour')]
            .join(' ')
            .split(' ')
            .filter((token) => token.includes('--brix-tone'));
        expect(tone).toHaveLength(6);
        for (const token of tone) {
            const css = (await fresh()).build([token]);
            const property = /--brix-tone-[a-z-]+/.exec(token)![0];
            expect(css, token).toContain(`var(${property})`);
            if (token.startsWith('dark:')) expect(css, token).toContain(':is(.dark *)');
            else expect(css, token).not.toContain('.dark');
        }
        // The start side's solid style, and the hollow dot's ring in its own ink.
        expect((await fresh()).build(['[border-inline-start-style:solid]'])).toContain(
            'border-inline-start-style: solid',
        );
        for (const token of CALENDAR_DOT_TENTATIVE.split(' '))
            expect((await fresh()).build([token]), token).toContain('{');
    });
});

describe('the growing day head utilities', () => {
    it('compiles the week row tracks, the subgrid cells and the wrapping headers', async () => {
        // jsdom lays nothing out, so this is what proves the subgrid is drawn at all.
        const fresh = () => compile(`${DARK}\n@tailwind utilities;`, { base: '/' });
        const expected: [string, string][] = [
            [
                CALENDAR_WEEK.split(' ')[0]!,
                'grid-template-rows: minmax(28px,auto) repeat(3,20px) minmax(4px,1fr)',
            ],
            [
                CALENDAR_WEEK_SIX,
                'grid-template-rows: minmax(28px,auto) repeat(6,20px) minmax(4px,1fr)',
            ],
            ['row-span-full', 'grid-row: 1 / -1'],
            ['grid-rows-subgrid', 'grid-template-rows: subgrid'],
            [CALENDAR_COLUMN_DAY_TWO, 'height: var(--brix-calendar-head)'],
            ['wrap-anywhere', 'overflow-wrap: anywhere'],
            ['whitespace-normal', 'white-space: normal'],
        ];
        for (const [token, rule] of expected)
            expect((await fresh()).build([token]), token).toContain(rule);
        expect(CALENDAR_DAY.split(' ')).toEqual(
            expect.arrayContaining(['row-span-full', 'grid-rows-subgrid']),
        );
        expect(CALENDAR_WEEK_NUMBER.split(' ')).toContain('row-span-full');
        for (const header of [CALENDAR_DAY_HEADER, CALENDAR_COLUMN_HEADER, CALENDAR_HEADING_HEADER])
            expect(header.split(' ')).toContain('wrap-anywhere');
    });
});

describe("the month's tracks", () => {
    it("keeps the cell's 4px above and below in the edge tracks, the subgrid taking no padding", () => {
        // A subgrid lays its cells on the row's tracks and takes none of their padding, so the
        // cell has none and the 4px are the head's floor over a 24px row and the filler's floor.
        expect(CALENDAR_DAY.split(' ')).not.toContain('py-1');
        expect(CALENDAR_DAY.split(' ').filter((token) => /^p[ytb]-/.test(token))).toEqual([]);
        expect(CALENDAR_WEEK.split(' ')[0]).toBe(
            'grid-rows-[minmax(28px,auto)_repeat(3,20px)_minmax(4px,1fr)]',
        );
        expect(CALENDAR_WEEK_SIX).toBe(
            'grid-rows-[minmax(28px,auto)_repeat(6,20px)_minmax(4px,1fr)]',
        );
        expect(monthWeekTracks(5)).toBe(
            'minmax(28px, auto) repeat(5, var(--brix-calendar-lane, 20px)) minmax(4px, 1fr)',
        );
        // The number and the header stand 4px down the head, as they stood in the cell's padding.
        expect(CALENDAR_DAY_NUMBER.split(' ')).toContain('mt-1');
        expect(CALENDAR_DAY_HEADER.split(' ')).toContain('mt-1');
        // 108px: the head's 28, three 20px lanes and a filler of 20, at least its 4.
        expect(28 + 3 * 20 + 20).toBe(108);
    });
});

describe('the wall utilities', () => {
    it('compiles the container, its columns, the today bar and the tone edge', async () => {
        const fresh = () => compile(`${DARK}\n@tailwind utilities;`, { base: '/' });
        const css = (await fresh()).build([
            ...CALENDAR_WALL.split(' '),
            ...CALENDAR_WALL_DAYS.split(' '),
            ...CALENDAR_WALL_DAY.split(' '),
            ...CALENDAR_WALL_TODAY.split(' '),
            ...CALENDAR_WALL_ITEM.split(' '),
        ]);
        for (const rule of [
            'container-type: inline-size',
            'grid-template-columns: repeat(var(--brix-calendar-days,7),minmax(0,1fr))',
            'height: 3px',
            'border-inline-start-color: var(--brix-tone-edge)',
            'border-inline-start-color: var(--brix-tone-edge-dark)',
            'border-inline-start-width: 4px',
        ])
            expect(css, rule).toContain(rule);
    });

    it('stacks the days under 9em of the wall a day, by its count, and never one day', async () => {
        expect(calendarWallStack(1)).toEqual({ days: '', day: '' });
        for (let count = 2; count <= 7; count++) {
            const width = `${count * 9}em`;
            const { days, day } = calendarWallStack(count);
            expect(days).toBe(`@max-[${width}]:grid-cols-1`);
            expect(day).toBe(
                `@max-[${width}]:border-s-0 @max-[${width}]:border-t @max-[${width}]:first:border-t-0`,
            );
            const css = (await compile(`${DARK}\n@tailwind utilities;`, { base: '/' })).build([
                ...days.split(' '),
                ...day.split(' '),
            ]);
            // The query's em is the wall's own font size, the query container's.
            expect(css, width).toContain(`@container (width < ${width})`);
            expect(css, width).toContain('grid-template-columns: repeat(1, minmax(0, 1fr))');
            expect(css, width).toContain('border-top-width: 1px');
        }
        // A long word wraps in its column rather than widening the day, and the badge under it.
        expect(CALENDAR_WALL_DAY.split(' ')).toContain('grid-cols-[minmax(0,1fr)]');
        expect(CALENDAR_WALL_HEADING.split(' ')).toEqual(
            expect.arrayContaining(['flex-wrap', 'min-w-0', 'wrap-anywhere']),
        );
    });
});

describe('the taller hours', () => {
    it('compiles the hour label and the hour lines from the one property', async () => {
        const compiler = await compile('@tailwind utilities;', { base: '/' });
        const css = compiler
            .build([CALENDAR_HOUR_TALL, CALENDAR_HOURS_BODY_TALL])
            .replace(/\s+/g, ' ');
        expect(css).toContain('height: var(--brix-calendar-hour)');
        expect(css).toContain(
            'background-image: repeating-linear-gradient(to bottom,transparent 0 calc(var(--brix-calendar-hour,40px) - 1px),var(--border) calc(var(--brix-calendar-hour,40px) - 1px) var(--brix-calendar-hour,40px))',
        );
    });
});
