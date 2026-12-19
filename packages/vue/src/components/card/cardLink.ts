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
 * underline at the font's thickness under the pointer and under keyboard focus, beside the
 * card's ring. The cover is part of the link, so pointing anywhere on the card underlines the
 * title, but not over the lifted action, which is not the link.
 */
export const CARD_LINK =
    'text-inherit no-underline outline-none after:absolute after:inset-0 hover:underline focus-visible:underline underline-offset-4 decoration-from-font';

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
 * It mixes against `--card`, so a card given a background of its own gets a footer that does
 * not match it, as the card's hover ground already does.
 */
export const CARD_FOOTER_LINKED = 'bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))]';

/**
 * Whether a card asked for an arrow after its title's words, private to the family. Every card
 * provides it, so a title inside a nested card reads its own card's choice.
 */
export const cardLinkArrowKey: InjectionKey<Ref<boolean>> = Symbol('brix.card-link-arrow');

/**
 * The arrow after a linked card's title: sized and spaced from the title's own type, set a little
 * below the baseline, and mirrored in a right-to-left page so that it points to the inline end.
 */
export const CARD_LINK_ARROW =
    'ms-[0.3em] inline-block size-[0.875em] align-[-0.1em] rtl:-scale-x-100';

/**
 * The text between the title's words and its arrow: a word joiner, so the glyph never wraps
 * alone. It is drawn inside the arrow's `aria-hidden` wrapper, so the link's name stays the
 * title's words.
 */
export const CARD_LINK_JOINER = '\u2060';

/**
 * The arrow's hidden wrapper, round the joiner and the glyph: it does not wrap. The joiner alone
 * does not hold the glyph: measured in Chromium on the playground's card page, a title box
 * narrower than its last word and the arrow dropped the arrow alone onto a line of its own ("Stat
 * tile" at 50-65px, "Containers" at 30-85px), because the engine allows a wrap beside an atomic
 * inline despite the joiner. With the wrapper not wrapping, the only boundary left is the last
 * letter and the joiner, which is text and which the joiner holds: the arrow stayed on the word's
 * line at every width from 30 to 140px. Safari and Firefox were not measured.
 */
export const CARD_LINK_ARROW_WRAP = 'whitespace-nowrap';
