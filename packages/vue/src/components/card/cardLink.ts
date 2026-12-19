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

/**
 * The link inside a title: the title's own ink, a pseudo-element that covers the card, and an
 * underline under the pointer and under keyboard focus, beside the card's ring. The cover is part
 * of the link, so pointing anywhere on the card underlines the title, but not over the lifted
 * action, which is not the link.
 */
export const CARD_LINK =
    'text-inherit no-underline outline-none after:absolute after:inset-0 hover:underline focus-visible:underline underline-offset-4';

/**
 * A card's action in a linked card: positioned, so it is painted above the link's cover. It is
 * lifted only when it follows the title in source order: positioned parts with no layer paint in
 * tree order, so an action written before the title lies under the cover however the grid places
 * it. No layer is given (ADR 0018).
 */
export const CARD_ACTION_LINKED = 'relative';

/**
 * A footer in a linked card: its rest composite, a 50% `--muted` wash over `--card`, drawn as one
 * opaque colour, so the card's hover ground stops at the footer's rule and the footer's secondary
 * ink stays on the ground the contract measures. Mixed in gamma sRGB, where the gate's wash
 * mixes, so the drawn and the measured colour are one. A caller's background still wins.
 */
export const CARD_FOOTER_LINKED = 'bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))]';
