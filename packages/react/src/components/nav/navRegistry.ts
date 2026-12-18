import { createContext } from 'react';
import type { LinkNavigate } from '../../lib/linkPress';

/** What an item tells its enclosing group about itself. */
export interface NavEntry {
    label: string;
    current: boolean;
}

export interface NavGroupApi {
    /**
     * An item announces itself; the returned function withdraws it. An item whose label or
     * current state changes withdraws what it said and announces again, where the Vue item hands
     * the group a ref the group reads.
     */
    register(entry: Readonly<NavEntry>): () => void;
}

/**
 * Provided by a navigation group so the items inside it can announce their label and whether
 * they are the current page. A shut group reads those to name the page it holds.
 *
 * The family's contexts are module-level and not kept on `globalThis`, unlike the label
 * context: an application never provides them, so two copies of the package cannot be asked to
 * meet here. The Vue keys are module-local `Symbol()`s for the same reason.
 */
export const NAV_GROUP = createContext<NavGroupApi | null>(null);

/** 0 inside a section, 1 inside its first group, and so on. Unbounded. */
export const NAV_DEPTH = createContext(0);

/** The rail state, provided by NavSidebar so a row can drop its label. */
export const NAV_COLLAPSED = createContext(false);

/**
 * Whether the column is a drawer, provided by `NavSidebar` so its contents can tell the drawer from
 * the column and the rail: the tree navigation takes no drop in a drawer. Absent reads as false.
 */
export const NAV_DRAWER = createContext(false);

/**
 * What a row hands a primary press on its link to, so an application can route it (see
 * `NavSidebar`'s `onNavigate`). React-only, and an override of the application's link door for a
 * string `to`.
 */
export type NavNavigate = LinkNavigate;

/** The column's `onNavigate`, delivered to every row it draws. */
export const NAV_NAVIGATE = createContext<NavNavigate | undefined>(undefined);

/**
 * What a row calls after its own handlers and `onNavigate` when a press on its link follows it
 * in place (`followsInPlace`, not prevented), provided by `NavSidebar` only while it is an open
 * drawer that closes on navigation.
 */
export const NAV_FOLLOWED = createContext<(() => void) | undefined>(undefined);

/** What a row's count adds to the column's `waiting` total. */
export interface NavCountsApi {
    /**
     * A row announces its count; the returned function withdraws it. A row whose count changes
     * withdraws what it said and announces again.
     */
    register(count: number): () => void;
}

/**
 * Provided by `NavSidebar` so the markup door's rows can tell it what waits behind them, which
 * it reports through `onWaitingChange`. The object door sums its nodes with core's
 * `navCountTotal`.
 */
export const NAV_COUNTS = createContext<NavCountsApi | null>(null);

/** The column's `countCap`: above it a row's count reads `cap+`. */
export const NAV_COUNT_CAP = createContext<number | undefined>(undefined);
