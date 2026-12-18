import type { InjectionKey, Ref } from 'vue';
import type { DrawnLink } from '../../lib/routerLink';

/**
 * The link a card hands its title and action, private to the family, or `null` for a card that is
 * not a link. Every card provides it, so a title inside an unlinked nested card draws no link.
 */
export const cardLinkKey: InjectionKey<Ref<DrawnLink | null>> = Symbol('brix.card-link');

/** The classes a linked card's root takes: the interactive stat tile's hover ground and focus ring. */
export const CARD_LINKED =
    'relative hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] has-[[data-slot=card-link]:focus-visible]:ring-2 has-[[data-slot=card-link]:focus-visible]:ring-ring has-[[data-slot=card-link]:focus-visible]:ring-offset-2 has-[[data-slot=card-link]:focus-visible]:ring-offset-background';

/** The link inside a title: no look of its own, and a pseudo-element that covers the card. */
export const CARD_LINK = 'text-inherit no-underline outline-none after:absolute after:inset-0';

/**
 * A card's action in a linked card: positioned, so it is painted above the link's cover. It is
 * lifted only when it follows the title in source order: positioned parts with no layer paint in
 * tree order, so an action written before the title lies under the cover however the grid places
 * it. No layer is given (ADR 0018).
 */
export const CARD_ACTION_LINKED = 'relative';
