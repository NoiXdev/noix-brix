import { inject, type InjectionKey } from 'vue';
import type { SortableItem } from './sortableItem';

/** What a list that joins a group tells it, read live through getters. */
export interface SortableGroupEntry {
    /** The list's `listId`. */
    id: string;
    /** Its `label`: the list's name in every announcement. */
    label(): string;
    /** Its items as the caller has them now. */
    items(): readonly SortableItem[];
    /** Its `ul`, whose rows and handles are its own. */
    list(): HTMLElement | null;
    /** The ground it sits on. */
    surface(): 'card' | 'popover';
}

/** Where a pointer drag's line is drawn in a list: under the row it lands after, or over one. */
export interface SortableGroupLine {
    id: string;
    edge: 'before' | 'after';
}

/**
 * What a `SortableGroup` gives the lists in it: the one carry they share, the rows each draws,
 * and the handle calls a grouped list routes to it. Private: not exported from the package.
 */
export interface SortableGroupContext {
    /** Joins a list; returns the function that leaves. */
    register(entry: SortableGroupEntry): () => void;
    /** The rows a list draws: its items, without the carried one while it is shown elsewhere. */
    shownFor(list: string, items: readonly SortableItem[]): readonly SortableItem[];
    /** The id of the item carried now, by the keys or a pointer; `null` at rest or pending. */
    carriedId(): string | null;
    /** Whether the keys carry `id` and the list shows it lifted. */
    liftedIn(list: string, id: string): boolean;
    /** Whether a pointer drags `id` out of this list, which leaves it as a ghost. */
    ghostIn(list: string, id: string): boolean;
    /** Whether the carry is over this list: the target bar on its start edge. */
    targeted(list: string): boolean;
    /** Where this list draws a pointer drag's drop line. */
    dropLineFor(list: string, items: readonly SortableItem[]): SortableGroupLine | null;
    /** Whether this list, empty, draws the dashed slot a pointer drag would land in. */
    slotFor(list: string): boolean;
    /** The refusal line under this list, or `null`. */
    refusalFor(list: string): string | null;
    /** Whether a pointer drags in the group: the copy is placed against its root. */
    pointerDragging(): boolean;
    /** A list's items changed: the group checks whether the carried item is still in one. */
    itemsChanged(): void;
    keydown(event: KeyboardEvent, list: string, item: SortableItem, index: number): void;
    click(event: MouseEvent, list: string, item: SortableItem, index: number): void;
    blur(id: string): void;
    press(event: PointerEvent, list: string, id: string): void;
    moveBy(list: string, item: SortableItem, which: 'up' | 'down'): void;
    /** The id of the group's hidden instructions, which every grouped handle names. */
    instructionsId: string;
}

/**
 * The key a group provides itself under. Taken from the global registry, as the label key is
 * (CLAUDE.md, invariant 7): two copies of the package then still meet.
 */
export const SORTABLE_GROUP_KEY = Symbol.for(
    'noix.brix.sortable-group',
) as InjectionKey<SortableGroupContext>;

/** The nearest group around a list, or `null`. */
export function useSortableGroup(): SortableGroupContext | null {
    return inject(SORTABLE_GROUP_KEY, null);
}
