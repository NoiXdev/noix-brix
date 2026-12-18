import type { InjectionKey, Ref } from 'vue';

/** What an item tells its enclosing group about itself. */
export interface NavEntry {
    label: string;
    current: boolean;
}

export interface NavGroupApi {
    /** An item announces itself; the returned function withdraws it. */
    register(entry: Readonly<Ref<Readonly<NavEntry>>>): () => void;
}

/**
 * Provided by a navigation group so the items inside it can announce their label and whether
 * they are the current page. A shut group reads those to name the page it holds.
 */
export const NAV_GROUP: InjectionKey<NavGroupApi> = Symbol('nav-group');

/** 0 inside a section, 1 inside its first group, and so on. Unbounded. */
export const NAV_DEPTH: InjectionKey<Readonly<Ref<number>>> = Symbol('nav-depth');

/** The rail state, provided by NavSidebar so a row can drop its label. */
export const NAV_COLLAPSED: InjectionKey<Readonly<Ref<boolean>>> = Symbol('nav-collapsed');

/**
 * Whether the column is a drawer, provided by `NavSidebar` so its contents can tell the drawer from
 * the column and the rail: the tree navigation takes no drop in a drawer. Absent reads as false.
 */
export const NAV_DRAWER: InjectionKey<Readonly<Ref<boolean>>> = Symbol('nav-drawer');

/**
 * What a row calls after its own handlers when a press on its link follows it in place, provided
 * by `NavSidebar` only while it is a drawer that closes on navigation; `null` otherwise, and then
 * a row binds no listener of its own.
 */
export const NAV_FOLLOWED: InjectionKey<Readonly<Ref<(() => void) | null>>> =
    Symbol('nav-followed');

/**
 * Whether a press on a row's link follows it in place: the primary button, no modifier asking for
 * elsewhere, and no `target` naming another browsing context; the conditions the React row reads
 * with `followsInPlace` and a router link reads before it navigates.
 *
 * NOT PREVENTED is the fourth, and it is read only for a plain anchor (`router` false). A router
 * link cancels the press it follows, ahead of the consumer's handlers, so there `defaultPrevented`
 * says the row WAS followed and cannot say that a consumer vetoed it; a consumer cannot veto a
 * router row anyway (`handlerOrder.test.ts`, the `nav` entry of the engine internals).
 */
export function followsInPlace(event: Event, router: boolean): boolean {
    if (!(event instanceof MouseEvent)) return false;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return false;
    }
    if (!router && event.defaultPrevented) return false;
    const target =
        event.currentTarget instanceof Element ? event.currentTarget.getAttribute('target') : null;
    return target === null || target === '' || target.toLowerCase() === '_self';
}

/** What a row's count adds to the column's `waiting` total. */
export interface NavCountsApi {
    /** A row announces its count; the returned function withdraws it. */
    register(count: Readonly<Ref<number>>): () => void;
}

/**
 * Provided by `NavSidebar` so the markup door's rows can tell it what waits behind them, which
 * it reports as `update:waiting`. The object door sums its nodes with core's `navCountTotal`.
 */
export const NAV_COUNTS: InjectionKey<NavCountsApi> = Symbol('nav-counts');

/** The column's `countCap`: above it a row's count reads `cap+`. */
export const NAV_COUNT_CAP: InjectionKey<Readonly<Ref<number | undefined>>> =
    Symbol('nav-count-cap');
