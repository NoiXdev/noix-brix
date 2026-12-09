import type { SyntheticEvent } from 'react';
import type { ButtonVariants } from './index';

// What `loading` adds to a button, beside the recipe, and nothing else: the recipe itself is
// untouched, so a button that is not busy is exactly what it was.

type Size = NonNullable<ButtonVariants['size']>;

const SQUARES: readonly Size[] = ['icon', 'icon-xs', 'icon-sm', 'icon-lg'];

// The size a button draws an unsized glyph at (the recipe's `[&_svg:not([class*=size-])]` rule
// for each size, the base's `size-4` where a size sets none). The busy spinner takes that box, so
// it stands where a leading glyph stood and the button keeps its exact width: the glyph is hidden
// and the spinner carries the same `inline-start` mark the padding rule reads. The arc is drawn
// 1px inside the box (`p-px`), which is the approved page's 14px in a default button; the other
// sizes follow the same rule: 10px at `xs` and `icon-xs`, 12px at `sm`, 16px at `xl`, 14px at
// every other size. An unmarked label gains the box and the gap, less what the start padding gives
// back: 20px at the default size and `lg` (16 + 6 - 2), 14px at `xs` (12 + 4 - 2), 14px at `sm`
// (14 + 4 - 4) and 28px at `xl` (18 + 10).
const SPINNER_SIZE: Record<Size, string> = {
    default: 'size-4 p-px',
    xs: 'size-3 p-px',
    sm: 'size-3.5 p-px',
    lg: 'size-4 p-px',
    xl: 'size-[18px] p-px',
    icon: 'size-4 p-px',
    'icon-xs': 'size-3 p-px',
    'icon-sm': 'size-4 p-px',
    'icon-lg': 'size-4 p-px',
};

/** The spinner's size class inside a busy button of `size`. */
export function busySpinnerClass(size: ButtonVariants['size']): string {
    return SPINNER_SIZE[size ?? 'default'];
}

/**
 * The classes a busy button of `size` adds. A text size hides a marked leading glyph, whose box
 * the spinner takes; a square (the four `icon` sizes) takes every other child out of the drawing
 * and out of the flow, visually hidden rather than removed, so a name it carries is still read,
 * and the spinner stands alone in the middle of the unchanged square. With `asChild` no spinner is
 * drawn into the child, so nothing of it is hidden: only the cursor changes.
 */
export function busyButtonClass(size: ButtonVariants['size'], asChild = false): string {
    if (asChild) return 'aria-busy:cursor-progress';
    return SQUARES.includes(size ?? 'default')
        ? 'aria-busy:cursor-progress aria-busy:[&>:not([data-slot=spinner])]:sr-only'
        : 'aria-busy:cursor-progress aria-busy:[&>[data-icon=inline-start]:not([data-slot=spinner])]:hidden';
}

/** Whether a busy button of `size` is a square, whose every drawn child the spinner replaces. */
export function isBusySquare(size: ButtonVariants['size']): boolean {
    return SQUARES.includes(size ?? 'default');
}

// The keys a press is made of, and the two a trigger opens on. Tab, Shift+Tab and Escape pass.
const REFUSED_KEYS = ['Enter', ' ', 'ArrowDown', 'ArrowUp'];

/** Refuses a click or a middle click: its default (a submit, a link) and every handler after. */
export function refusePress(event: SyntheticEvent): void {
    event.preventDefault();
    event.stopPropagation();
}

/**
 * Refuses Enter, Space, ArrowDown and ArrowUp and says whether it did. Enter and Space lose their
 * default as well, the click a browser makes of them; an arrow keeps its own, which the button
 * never started.
 */
export function refuseKey(event: SyntheticEvent & { key: string }): boolean {
    if (!REFUSED_KEYS.includes(event.key)) return false;
    if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
    event.stopPropagation();
    return true;
}

/**
 * Refuses the pointer going down, which a menu or a select trigger opens on, and keeps its
 * default: a press still moves the focus onto the button.
 */
export function refusePointer(event: SyntheticEvent): void {
    event.stopPropagation();
}
