import { cva } from 'class-variance-authority';

/**
 * The search trigger's class strings (issue #275). Restated in both packages: a difference between
 * the two copies is a bug.
 *
 * The compact form is the same button as a square: `compact` draws it at every width, and
 * `compactBelow` under a breakpoint, in CSS alone, so a server's first paint is right. Tailwind
 * compiles whole class names only, so every breakpoint has its strings written out.
 *
 * The square's utilities stand behind the attribute the button carries (`data-compact`,
 * `data-compact-below`), which lifts them one attribute over a plain utility: a caller's class
 * sizes the full form and leaves the square a square, whatever order the rules come in. Its side
 * reads `--brix-result-window-square`, 2rem unless the touch size sets it (`control-size.css`), and
 * is its size and its least size at once, with no padding and `flex-none`, so it neither grows nor
 * gives way.
 */
export const RESULT_WINDOW_TRIGGER =
    'bg-background border-border text-muted-foreground inline-flex h-8 w-60 items-center gap-2 rounded-lg border ps-2.5 pe-1.5 text-[13px] hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-ring focus-visible:ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

/** Whether one class name sets a width, at any breakpoint or state (`w-32`, `max-sm:w-8`). */
const SETS_WIDTH = /(?:^|:)!?(?:w|size|max-w)-/;

/**
 * The full form's floor: its own 240px gives way down to 160px. A trigger whose caller chose a
 * width takes none, because a least width outranks every width and would widen a `w-32`.
 */
export function resultWindowTriggerFloor(given: string): string {
    return given.split(/\s+/).some((name) => SETS_WIDTH.test(name)) ? '' : 'min-w-40';
}

/** The square at every width, behind `data-compact`. */
export const RESULT_WINDOW_TRIGGER_COMPACT =
    'data-compact:size-[var(--brix-result-window-square,2rem)] data-compact:min-w-[var(--brix-result-window-square,2rem)] data-compact:min-h-[var(--brix-result-window-square,2rem)] data-compact:flex-none data-compact:justify-center data-compact:p-0';

/** The square under a breakpoint, behind `data-compact-below`. */
export const resultWindowTriggerBelow = cva('', {
    variants: {
        compactBelow: {
            sm: 'max-sm:data-compact-below:size-[var(--brix-result-window-square,2rem)] max-sm:data-compact-below:min-w-[var(--brix-result-window-square,2rem)] max-sm:data-compact-below:min-h-[var(--brix-result-window-square,2rem)] max-sm:data-compact-below:flex-none max-sm:data-compact-below:justify-center max-sm:data-compact-below:p-0',
            md: 'max-md:data-compact-below:size-[var(--brix-result-window-square,2rem)] max-md:data-compact-below:min-w-[var(--brix-result-window-square,2rem)] max-md:data-compact-below:min-h-[var(--brix-result-window-square,2rem)] max-md:data-compact-below:flex-none max-md:data-compact-below:justify-center max-md:data-compact-below:p-0',
            lg: 'max-lg:data-compact-below:size-[var(--brix-result-window-square,2rem)] max-lg:data-compact-below:min-w-[var(--brix-result-window-square,2rem)] max-lg:data-compact-below:min-h-[var(--brix-result-window-square,2rem)] max-lg:data-compact-below:flex-none max-lg:data-compact-below:justify-center max-lg:data-compact-below:p-0',
            xl: 'max-xl:data-compact-below:size-[var(--brix-result-window-square,2rem)] max-xl:data-compact-below:min-w-[var(--brix-result-window-square,2rem)] max-xl:data-compact-below:min-h-[var(--brix-result-window-square,2rem)] max-xl:data-compact-below:flex-none max-xl:data-compact-below:justify-center max-xl:data-compact-below:p-0',
            '2xl': 'max-2xl:data-compact-below:size-[var(--brix-result-window-square,2rem)] max-2xl:data-compact-below:min-w-[var(--brix-result-window-square,2rem)] max-2xl:data-compact-below:min-h-[var(--brix-result-window-square,2rem)] max-2xl:data-compact-below:flex-none max-2xl:data-compact-below:justify-center max-2xl:data-compact-below:p-0',
        },
    },
});

/** The label hidden from sight only, under a breakpoint: it stays the button's text and name. */
export const resultWindowTriggerLabelBelow = cva('', {
    variants: {
        compactBelow: {
            sm: 'max-sm:sr-only',
            md: 'max-md:sr-only',
            lg: 'max-lg:sr-only',
            xl: 'max-xl:sr-only',
            '2xl': 'max-2xl:sr-only',
        },
    },
});

/**
 * A keycap of the full form: dropped where the main pointer is a finger (coarse, and without
 * hover), as at the touch size (`control-size.css`), because a shortcut nobody can press only
 * takes room.
 */
export const RESULT_WINDOW_TRIGGER_CAP = '[@media(hover:none)_and_(pointer:coarse)]:hidden';

/** A keycap under a breakpoint, where the square drops it. */
export const resultWindowTriggerCapBelow = cva('', {
    variants: {
        compactBelow: {
            sm: 'max-sm:hidden',
            md: 'max-md:hidden',
            lg: 'max-lg:hidden',
            xl: 'max-xl:hidden',
            '2xl': 'max-2xl:hidden',
        },
    },
});

/** The compact form's tooltip: the name, then the keycaps, which go as the button's own do. */
export const RESULT_WINDOW_TRIGGER_TIP = 'inline-flex items-center gap-2';
export const RESULT_WINDOW_TRIGGER_TIP_KEYS =
    'inline-flex shrink-0 items-center gap-[3px] [@media(hover:none)_and_(pointer:coarse)]:hidden';
