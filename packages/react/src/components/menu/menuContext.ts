import {
    createContext,
    createElement,
    isValidElement,
    useContext,
    useLayoutEffect,
    type ReactElement,
    type ReactNode,
} from 'react';

/**
 * The family's own wiring, beside the engine's. Two references the Vue engine keeps and this one
 * does not are kept here instead:
 *
 * - **A trigger's id names its panel.** The engine writes its own id on a trigger and points the
 *   panel's `aria-labelledby` at it, but a consumer `id` on the trigger replaces the first and
 *   not the second, which leaves the panel named by an id nothing carries. The Vue engine takes
 *   the consumer's id for both. So a trigger with an id of its own claims it here, and the panel
 *   writes it.
 * - **A group is named by the label inside it.** The engine draws a group (`role="group"`) and a
 *   label (a plain `div`) and joins nothing; the Vue engine gives the label an id from its group
 *   and points the group's `aria-labelledby` at it, and takes a consumer `id` on the label for
 *   both. The group provides the id here and the label claims its own.
 *
 * Internal: nothing here is exported from the family or the barrel.
 */
export interface IdClaim {
    /** The id a consumer gave the part that is referenced, if it gave one. */
    claimed: string | undefined;
    /** Stable for the provider's life, so a claimant's effect does not re-run on every claim. */
    claim: (id: string | undefined) => void;
}

/** The root's trigger, read by `MenuContent`. */
export const RootTriggerId = createContext<IdClaim | null>(null);

/** A sub-menu's trigger, read by `MenuSubContent`. */
export const SubTriggerId = createContext<IdClaim | null>(null);

/**
 * A group's label: the generated id the label takes when it has none of its own, and a claim. The
 * label always claims the id it carries, so a group without one is named by nothing.
 */
export const GroupLabelId = createContext<(IdClaim & { generated: string }) | null>(null);

/**
 * The element the menu's own panel is drawn in (`document.body`, a portal target, or the place
 * the menu is declared), which `MenuContent` provides to the sub-panels inside it. A sub-panel is
 * portalled there, beside the menu's panel and never inside it, so ArrowLeft closes one level
 * only. `null` until the panel is on the page.
 */
export const SubPanelHost = createContext<HTMLElement | null>(null);

/**
 * The name of a menu whose panel is a dialog, which `UserMenu` provides around its root when it
 * holds a control that is not a row (its `content` prop). `MenuContent` then draws the panel as
 * `role="dialog"` named by it, without `aria-orientation`, and the family puts the rows in a
 * `role="menu"` of their own inside it; `MenuTrigger` says `aria-haspopup="dialog"`. The engine's
 * keyboard (the arrows, Home, End, type-ahead, Escape) stays on the panel and reaches the rows as
 * before. `undefined` keeps today's menu panel. A consumer cannot set it: the panel's `role` and
 * the trigger's `aria-haspopup` are otherwise the engine's.
 */
export const PanelDialog = createContext<string | undefined>(undefined);

/** The chosen value of the radio group around a row, which the row's function child is told. */
export const RadioGroupValue = createContext<string | undefined>(undefined);

/** Claims `id` on `claim` while it is set, and gives it back when it goes. */
export function useClaim(claim: IdClaim['claim'] | undefined, id: string | undefined): void {
    useLayoutEffect(() => {
        if (claim === undefined || id === undefined) return;
        claim(id);
        return () => claim(undefined);
    }, [claim, id]);
}

/** The group a label sits in, or `null` outside one. */
export const useGroupLabelId = () => useContext(GroupLabelId);

/**
 * `consumer` without the names the engine writes as state (which it would otherwise let the
 * consumer's value replace) and without any key whose value is `undefined` (which, spread over
 * the engine's part, would erase the engine's value for that name).
 */
export function withoutState(consumer: object, names: readonly string[]): Record<string, unknown> {
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of names) delete rest[name];
    for (const [key, value] of Object.entries(rest)) if (value === undefined) delete rest[key];
    return rest;
}

/**
 * With `asChild`, the child rebuilt without the names the engine writes as state and without any
 * undefined-valued prop, for the same two reasons as `withoutState`: the engine's `Slot` merges
 * the child's props over its own, so the child's word would win. Without `asChild`, or with a
 * child that is not an element, the children unchanged. A new element rather than a clone,
 * because a clone cannot take a prop away; the key and the ref (a prop in React 19) are kept. A
 * child with no key is given none: a `key: null` would become the key "null".
 */
export function withoutChildState(
    asChild: unknown,
    children: ReactNode,
    names: readonly string[],
): ReactNode {
    if (!asChild || !isValidElement(children)) return children;
    const element = children as ReactElement<Record<string, unknown>>;
    return createElement(element.type, withKey(withoutState(element.props, names), element.key));
}

/** `props` with the element's `key` when it has one, and without a `key` when it has none. */
export function withKey(
    props: Record<string, unknown>,
    key: string | null,
): Record<string, unknown> {
    return key === null ? props : { ...props, key };
}

/** A consumer id worth claiming: a non-empty string. */
export const ownId = (id: unknown): string | undefined =>
    typeof id === 'string' && id !== '' ? id : undefined;

/** What the engine writes on every row (the roving focus and the collection included). */
export const ROW_STATE = [
    'role',
    'aria-disabled',
    'data-disabled',
    'data-highlighted',
    'data-orientation',
    'data-radix-collection-item',
    'tabIndex',
] as const;

/** What the engine writes on a panel, root or sub. */
export const PANEL_STATE = [
    'role',
    'id',
    'aria-labelledby',
    'aria-orientation',
    'data-state',
    'data-side',
    'data-align',
    'data-orientation',
    'data-radix-menu-content',
    'tabIndex',
    'dir',
] as const;

/**
 * The panel classes read the engine's available height under the name the Vue engine publishes.
 * This engine declares the same figure under its own prefix on the panel itself, so the panel
 * aliases the first onto the second (ADR 0023).
 */
export const PANEL_ALIASES = {
    '--reka-dropdown-menu-content-available-height':
        'var(--radix-dropdown-menu-content-available-height)',
};
