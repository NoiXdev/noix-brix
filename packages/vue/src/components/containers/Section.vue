<script setup lang="ts">
/**
 * The container a page is made of: a bordered, rounded surface with a header (title, optional
 * description, optional action) over a content region the application fills.
 *
 * Parts: `SectionHeader`, `SectionTitle`, `SectionDescription`, `SectionAction`,
 * `SectionContent`. `SectionHeader` is not in the plan's file list; it is added because without
 * a wrapper nothing could own the header's grid (title, description and action would be loose
 * children of the root), exactly as `CardHeader` owns it for `Card`.
 *
 * Two authorities, each fixing something different:
 *
 * - The approved design record (`docs/design/wave-3-layout.html`, "The containers") fixes WHAT a
 *   `Section` is and how its parts are arranged: a card-surface (`var(--card)` /
 *   `var(--card-foreground)`), a header with a divider under it, an accent bar on the header's
 *   left edge, the action at the header's right, and a content region the Section draws nothing
 *   in. It is a schematic at reduced scale (12.5px headings, 11.5px sub-lines, 13px padding,
 *   10px radius), so none of its figures is used here.
 * - `Card` fixes HOW BIG: `rounded-xl`, `text-sm`, `gap-4`, `p-4`/`px-4` on the parts, the
 *   title's `font-heading text-base leading-snug font-medium`, the description's
 *   `text-muted-foreground text-sm`. `Section` carries `bg-card text-card-foreground`, which the
 *   record and `Card` agree on.
 *
 * The header's grid is a deliberate copy of `CardHeader`'s: `has-data-[slot=…]` switches reserve
 * the action column and the second row only when an action or description is present. Sharing
 * `CardHeader` would couple two families through a private part, so the class string is
 * repeated, with the container renamed (`section-header`) so the two never answer one query.
 *
 * `accent` is an open string, never a union. A fixed list would bake one theme's vocabulary
 * into a package whose premise is interchangeable themes. The component only puts the name on a
 * `data-brix-accent` attribute of its root and reads no colour itself. The value is trimmed, and an
 * empty or whitespace-only name counts as no accent, so a bound value that arrives as blanks
 * does not turn a bar on.
 *
 * WHAT AN ACCENT REBINDS IS FAR MORE THAN A BAR. A theme's accent set (`[data-brix-accent='…']` in
 * `kingfisher.css`) rebinds the brand tokens for the whole subtree: `--primary`, `--ring`,
 * `--primary-on-wash`, `--accent-base`, `--accent-tint` and `--accent-head-ink` (the last is
 * dormant: no utility reads it yet). `Button` fills `bg-primary` and everything in the
 * package focuses with `ring-ring`, so every primary button and every focus ring inside an
 * accented section takes the accent's colour, not only the bar. This is the first component in
 * the package to set `data-brix-accent`, so it introduces that capability. (`teal` matches the theme's own brand for `--primary`,
 * `--ring` and `--accent-base`, so no button or ring changes under it, while the tint does
 * move: `#e7efef` against `#eef2f2`.)
 *
 * The bar is drawn with `--accent-base` and exists only when `accent` is set and non-empty. It is
 * bound to the header's DIRECT parent AND requires that parent to be a section root
 * (`[data-slot=section][data-brix-accent]`), so an unaccented section nested inside an accented one
 * draws none, and a header placed directly under an application's own `data-brix-accent` wrapper
 * draws none. The cost to a caller: `SectionHeader` must be a direct child of `Section`, or the
 * accent bar does not draw. `--accent-base` has a theme-level binding (`var(--brand)`) in all
 * three themes, so an accented section draws a brand-coloured bar under every theme. What only
 * kingfisher ships is accent SETS, which rebind per name: an accent name changes the colours
 * only under kingfisher, while under graphite and noix every name draws the same brand-coloured
 * bar (`packages/tokens/src/wiring.css` documents the role). That is the honest outcome of the
 * mechanism, not a defect to work around. The accent rules the spec writes under the navigation
 * family (`NavSection`) are applied here by this plan's reading, not by quotation.
 *
 * The root pads `py-4` like Card, except that the top padding is dropped when a direct-child
 * `section-header` is present, because the header's own `p-4` supplies it. A section without a
 * header therefore keeps its `pt-4` and the content does not sit against the top border.
 *
 * `data-slot="section"` is deliberate. `form-section`, `page-head`, `page-identity`,
 * `status-band`, `record-fields` and `collab-block` stay the application's markup (wave 2), and a
 * container claiming one would change the density axis of every consuming page.
 *
 * A NAMED REGION. `region` makes the section a landmark a screen reader lists under its title's
 * words: the root takes `role="region"` and `aria-labelledby` naming the first `SectionTitle`
 * inside it (the title's own `id` when it has one, a generated one otherwise). A region with no
 * name is not a landmark, so while no title is mounted the section writes nothing new, and a
 * title that mounts later turns it on. Your own `aria-label` or `aria-labelledby` on the section
 * wins: it then writes `role="region"` and no name of its own. A nested section is its own root,
 * so a title inside it never names the outer one, and a `CardTitle` never names a section. Use
 * `region` for the few sections a page is navigated by, and give the title a real heading level
 * (`as`). The accent is unchanged by it.
 *
 * A server render carries neither `role` nor `aria-labelledby`: the title claims the name once it
 * is mounted, so the section becomes a region on the client, one tick after mount, with nothing for
 * hydration to disagree with. The generated id is the package's own and is drawn only then; a
 * section calls no `useId`, so the ids generated elsewhere in the application stay where they were.
 *
 * @slot default - - The section's parts: a `SectionHeader` as a direct child, then a
 * `SectionContent`.
 */
import { computed, provide, useAttrs } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { createSectionRegion, sectionRegionKey } from './sectionRegion';
import type { ElementPassThrough } from '../../lib/passThrough';

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
        /**
         * A colour accent by name, set as `data-brix-accent`: it draws a bar on the header and rebinds
         * the theme's brand colours inside the section.
         */
        accent?: string;
        /** Makes the section a region named by its title. */
        region?: boolean;
    } & /* @vue-ignore */ ElementPassThrough
>();

const attrs = useAttrs();
const named = createSectionRegion(computed(() => props.region));
// Every section provides it, so a title inside a nested section never claims the outer name.
provide(sectionRegionKey, named);

/** Whether the consumer named the section itself. */
function ownName(): boolean {
    const label = attrs['aria-label'] ?? attrs.ariaLabel;
    const labelled = attrs['aria-labelledby'] ?? attrs.ariaLabelledby;
    return [label, labelled].some((value) => typeof value === 'string' && value.trim() !== '');
}
</script>

<template>
    <div
        data-slot="section"
        :data-brix-accent="props.accent?.trim() || undefined"
        :role="props.region && (ownName() || named.claimed.value) ? 'region' : undefined"
        :aria-labelledby="
            props.region && !ownName() && named.claimed.value ? named.claimed.value : undefined
        "
        :class="
            cn(
                'border-border bg-card text-card-foreground flex flex-col gap-4 overflow-hidden rounded-xl border py-4 text-sm has-[>[data-slot=section-header]]:pt-0',
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
