import { describe, expect, it } from 'vitest';
import * as readout from '../../lib/chartReadout';

/**
 * The readout's and the legend's strings live in `lib/chartReadout.ts`, which `parity:check` does
 * not compare (stage 25, X-5 A), so each package pins every one of them here, by its exact text.
 * The same suite in the other package pins the same text.
 */
const PINNED: Record<string, string> = {
    READOUT:
        'pointer-events-none absolute z-10 grid min-w-[170px] gap-1 rounded-lg bg-popover px-2.5 py-2 text-xs leading-[1.35] text-popover-foreground shadow-[0_4px_12px_color-mix(in_oklab,var(--foreground)_14%,transparent)] ring-1 ring-foreground/10',
    READOUT_HEADING: 'mb-0.5 font-bold',
    READOUT_ROW: 'grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-2',
    READOUT_VALUE: 'font-semibold tabular-nums',
    READOUT_RANGE: 'text-muted-foreground col-start-2 col-span-2 -mt-[3px] tabular-nums',
    READOUT_SWATCH: 'ms-0.5 block size-2.5 rounded-[2px]',
    READOUT_TOTAL: 'mt-0.5 border-t border-border pt-1.5 font-bold',
    READOUT_TOTAL_VALUE: 'font-bold tabular-nums',
    LEGEND_BUTTON:
        'inline-flex items-center gap-[7px] rounded-md px-2 py-[3px] text-[12.5px] text-foreground hover:bg-muted aria-[pressed=false]:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    CHART_MARK_FOCUS: 'pointer-events-none fill-none stroke-ring [stroke-width:2]',
};

describe('the shared readout and legend strings', () => {
    it('holds every string the module exports, and nothing else', () => {
        expect(Object.keys(readout).sort()).toEqual(Object.keys(PINNED).sort());
    });

    it.each(Object.entries(PINNED))('pins %s', (name, text) => {
        expect((readout as Record<string, string>)[name]).toBe(text);
    });
});
