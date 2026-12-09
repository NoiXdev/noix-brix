import { breakpointQuery, type BreakpointName } from '@noix-dev/brix-core';
import { useMediaQuery } from './useMediaQuery';

/**
 * Whether the viewport matches a breakpoint or a media query, kept current as it changes.
 * `useBreakpoint('md')` is "at least a tablet" (`(min-width: 768px)`, mobile first like a Tailwind
 * `md:` variant), so a phone is `!useBreakpoint('md')`. The names are core's `BREAKPOINTS`; a
 * string that starts with `(` is a media query of its own, and anything else throws.
 *
 * On the server, and wherever `window.matchMedia` does not exist (jsdom included), the value is
 * `options.initial ?? false`. `initial` is the server snapshot of a `useSyncExternalStore`, so a
 * hydrating client renders it first and React reconciles to the real value itself; a client
 * render that does not hydrate reads the query at once. It follows the query's `change` event,
 * stops listening on unmount, and subscribes again when `target` changes.
 *
 * For a structure that differs between a phone and a wider screen, swap it with a conditional
 * render on this value rather than drawing two copies and hiding one with CSS (`md:hidden` beside
 * `hidden md:block`). Both hidden copies stay in the document: every text in them exists twice,
 * assistive technology may reach the wrong one, and a text-based test locator becomes ambiguous.
 */
export function useBreakpoint(
    target: BreakpointName | string,
    options: { initial?: boolean } = {},
): boolean {
    return useMediaQuery(breakpointQuery(target), options.initial ?? false);
}
