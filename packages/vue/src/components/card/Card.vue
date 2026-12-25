<script setup lang="ts">
import { safeHref, type LinkTarget } from '@noix-dev/brix-core';
import { computed, provide, useAttrs } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { plainAnchor, useLinkDoor, type DrawnLink } from '../../lib/routerLink';
import { CARD_LINKED, cardLinkArrowKey, cardLinkKey } from './cardLink';
import { cardRegionKey, createCardRegion } from './cardRegion';

/**
 * A surface that groups related content, made of a header, content and a footer.
 *
 * A NAMED REGION. `region` makes the card a landmark a screen reader lists under its title's
 * words: the root takes `role="region"` and `aria-labelledby` naming the first `CardTitle`
 * inside it (the title's own `id` when it has one, a generated one otherwise). A region with no
 * name is not a landmark, so while no title is mounted the card writes nothing new, and a title
 * that mounts later turns it on. Your own `aria-label` or `aria-labelledby` on the card wins: the
 * card then writes `role="region"` and no name of its own. A nested card is its own root, so a
 * title inside it never names the outer card. Every landmark is one more stop in a reader's list,
 * so use `region` for the few cards a page is navigated by, and give the title a real heading
 * level (`as`).
 *
 * A server render carries neither `role` nor `aria-labelledby`: the title claims the name once it
 * is mounted, so the card becomes a region on the client, one tick after mount, with nothing for
 * hydration to disagree with. The generated id is the package's own and is drawn only then; a
 * card calls no `useId`, so the ids generated elsewhere in the application stay where they were.
 *
 * A LINK. `to` draws the card as a link through the application's link door (`createLinkDoor`),
 * else the registered `RouterLink`, else a plain anchor; `href` draws a plain anchor whose address
 * passes core's `safeHref`, and a refused one draws no link. `to` wins over `href`. The first
 * `CardTitle` draws the link around its words, so the link's name is the title and the rest of the
 * card is read as text beside it; the link covers the card, so a press anywhere on it follows the
 * link. Give the title a heading level, and put nothing pressable in it: everything inside the
 * title is drawn inside the link. A `CardAction` that follows the title in source order is lifted
 * above the cover; a control in the description, the content or the footer needs `relative` of its
 * own to stay pressable. Text in a linked card cannot be selected with the pointer. A linked card
 * takes the interactive stat tile's hover ground and its focus ring, shown on the card while its
 * link has keyboard focus, and its title is underlined under the pointer and under keyboard
 * focus. `arrow` draws an arrow after the title's words, inside the link, sized from the title and
 * mirrored in a right-to-left page; leave it off where the title carries a glyph of its own. Do
 * not put a linked card inside a linked card. A consumer's listener on the card runs after the
 * link has acted (the DOM's order: the link is inside the card), so a `preventDefault()` there
 * stops nothing. A card with a link and no title draws no link at all.
 *
 * A FLUSH CARD. `flush` is for a card whose body is a table or a list that runs to the card's
 * edges: it drops the root's block padding and the gap between the parts. The parts keep their own
 * room: the header takes its block padding back (16px, 12px on a small card), the content takes
 * room below it and above it when it comes first, the footer is unchanged, and a child that is
 * none of the three, a `DataTable` with `flush` or a list, gets nothing and reaches the edges,
 * clipped to the card's corners. Under the header a flush table's own top rule is the only line,
 * so give the header no `border-b`, or two rules are drawn. A card that is not flush, nested in a
 * flush one, draws the outer card's flush room in its header and content on top of its own,
 * because they read the flag through the group, as a nested card reads the outer card's size. A
 * flush card inside a small card takes the small header and content padding.
 *
 * @slot default - - The card's parts: a header, content and a footer.
 */

const props = withDefaults(
    defineProps<
        {
            class?: HTMLAttributes['class'];
            /** `sm` tightens the card's spacing and pulls its title down to a smaller size. */
            size?: 'default' | 'sm';
            /**
             * Drops the card's block padding and the gap between its parts, for a table or a list that
             * runs to the card's edges. The parts keep their own room.
             */
            flush?: boolean;
            /** Makes the card a region named by its title. */
            region?: boolean;
            /** Makes the card a link to this destination, a path or a route object, drawn in its title. */
            to?: LinkTarget;
            /** Makes the card a plain link to this address, drawn in its title; `to` wins over it. */
            href?: string;
            /**
             * Draws an arrow after the title's words, inside the link. Read only while the card is a
             * link; ignored otherwise. Write the title's words on the `CardTitle` tag's line, so no
             * space is left before the arrow.
             */
            arrow?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        size: 'default',
        flush: false,
        region: false,
        to: undefined,
        href: undefined,
        arrow: false,
    },
);

const attrs = useAttrs();
const named = createCardRegion(computed(() => props.region));
// Every card provides it, so a title inside a nested card never claims the outer one's name.
provide(cardRegionKey, named);

/** An address as a plain anchor, or `null` when there is none or core's rule refuses it. */
function plainLink(href: string | undefined): DrawnLink | null {
    const safe = safeHref(href, 'link');
    return safe === null ? null : plainAnchor(safe);
}
const door = useLinkDoor();
const link = computed<DrawnLink | null>(() =>
    props.to !== undefined ? door(props.to) : plainLink(props.href),
);
// Every card provides it, `null` or not, so a nested unlinked card's title draws no outer link.
provide(cardLinkKey, link);
// Every card provides it too, so a nested card's title reads its own card's choice.
const arrow = computed(() => props.arrow);
provide(cardLinkArrowKey, arrow);

/** Whether the consumer named the card itself. */
function ownName(): boolean {
    const label = attrs['aria-label'] ?? attrs.ariaLabel;
    const labelled = attrs['aria-labelledby'] ?? attrs.ariaLabelledby;
    return [label, labelled].some((value) => typeof value === 'string' && value.trim() !== '');
}
</script>

<template>
    <div
        data-slot="card"
        :data-size="size"
        :data-flush="flush ? '' : undefined"
        :role="region && (ownName() || named.claimed.value) ? 'region' : undefined"
        :aria-labelledby="
            region && !ownName() && named.claimed.value ? named.claimed.value : undefined
        "
        :class="
            cn(
                'ring-foreground/10 bg-card text-card-foreground gap-4 overflow-hidden rounded-xl py-4 text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl data-flush:gap-0 data-flush:py-0 data-[size=sm]:data-flush:gap-0 data-[size=sm]:data-flush:py-0 group/card flex flex-col',
                link && CARD_LINKED,
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
