<script setup lang="ts">
import { computed, provide, useAttrs } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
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
 * @slot default - - The card's parts: a header, content and a footer.
 */

const props = withDefaults(
    defineProps<
        {
            class?: HTMLAttributes['class'];
            /** `sm` tightens the card's spacing and pulls its title down to a smaller size. */
            size?: 'default' | 'sm';
            /** Makes the card a region named by its title. */
            region?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        size: 'default',
        region: false,
    },
);

const attrs = useAttrs();
const named = createCardRegion(computed(() => props.region));
// Every card provides it, so a title inside a nested card never claims the outer one's name.
provide(cardRegionKey, named);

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
        :role="region && (ownName() || named.claimed.value) ? 'region' : undefined"
        :aria-labelledby="
            region && !ownName() && named.claimed.value ? named.claimed.value : undefined
        "
        :class="
            cn(
                'ring-foreground/10 bg-card text-card-foreground gap-4 overflow-hidden rounded-xl py-4 text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl group/card flex flex-col',
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
