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
