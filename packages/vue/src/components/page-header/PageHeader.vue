<script setup lang="ts">
import type { LinkTarget } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, useSlots, watchEffect } from 'vue';
import { cn } from '../../lib/cn';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { useLinkDoor } from '../../lib/routerLink';
import type { ElementPassThrough } from '../../lib/passThrough';
import { hasContent } from '../../lib/slotContent';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * The head of a record or settings page: a back link, the page's heading with badges beside it, a
 * description line, the page's actions, and its tabs under it.
 *
 * **The heading** is a real `h1` (`titleAs` for another level), 19px on a phone and 22px from
 * `sm`, in the heading font at weight 700 in `--foreground`: a page's name is not drawn in the
 * brand colour, because it sits beside badges and would compete with the info tone. A long
 * unbroken title (a file name, a reference) wraps anywhere, and the title is isolated in a `bdi`,
 * so a name in another direction does not reorder the line. The `badges` slot is in the heading's line but
 * outside the heading element, so the page's name is the title alone. The `title` slot replaces
 * `title` where the name needs markup.
 *
 * **The description** is a sentence under the heading, `description`, in the muted ink and
 * capped at 70 characters. The `description` slot takes any content there instead (a line of
 * facts, a link, a badge row), drawn in a plain block, `data-slot="page-description"`, without
 * the sentence's ink and width cap; a slot that renders nothing falls back to the prop.
 *
 * **The back link** goes to `backTo` with the words `backLabel` ("Jobs"), which it needs: a link
 * with no words has no name. It is drawn through the application's link door (`createLinkDoor`),
 * else its registered `RouterLink` where there is one, otherwise a plain anchor, the door every
 * link family here uses; `backTo` may be a route object, and one no link can be drawn for draws
 * no back link. The `back` slot replaces it
 * with a link of your own. Without either there is no back link.
 *
 * **The actions** go under the identity on a phone (the identity takes the whole row below
 * `sm`) and wrap under it on a narrow screen, in DOM order, so put the primary one first. **The
 * tabs** slot renders under the head: pass the shipped `Tabs` with `kind="links"` and the active
 * value, so each tab is a link to its own page and no tab panel is left inside the header.
 * Actions that follow the active tab need nothing of the header: the page holds the tab's value,
 * gives it to the tabs and draws the actions from it.
 *
 * **Page density.** The root of the head is `data-slot="page-head"`, holding the identity
 * (`data-slot="page-identity"`) and the actions in a `div` with no `data-slot`, so the page rules
 * in `density.css` take the header inside a `data-brix-page-shape` marker unchanged. The heading
 * takes the same sizes at any `titleAs`, and the tabs' inline padding follows the head's. With no
 * back link the heading's line is the identity's first child and takes the rule meant for the back
 * link's 11px: a `Badge` sizes itself, plain text in `badges` shrinks. It draws no layer.
 *
 * **The leading slot** puts a visual before the title block: an avatar, an initials disc, a logo or
 * an icon. It is drawn outside the heading element, beside the heading's line and the description
 * (below the back link, which stays on top of the identity), vertically centred against them, with
 * the heading line's own 10px gap. In dense page density the row takes its own line under the back link. On a narrow screen it keeps its size and the text beside it
 * wraps; the actions still wrap under the identity. The slot's content is yours to name:
 * decorative content carries `aria-hidden` (or an empty `alt`), a meaningful image carries its own
 * name. The heading's accessible name stays the title alone. Without the slot the markup is
 * unchanged.
 *
 * The attributes you pass and `class` land on the outer wrapper, which holds the head and the tabs.
 *
 * @slot title - - The heading's content, in place of `title`.
 * @slot description - - Content under the heading, in place of `description`.
 * @slot leading - - A visual before the title block, outside the heading element.
 * @slot back - - A back link of your own, in place of the one `backTo` draws.
 * @slot badges - - Badges beside the heading, outside the heading element.
 * @slot actions - - The page's actions.
 * @slot tabs - - The page's tabs, under the head.
 */
const props = withDefaults(
    defineProps<
        {
            /** The page's name. The `title` slot replaces it. */
            title?: string;
            /** The heading's element. */
            titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
            /** A line under the heading. The `description` slot replaces it. */
            description?: string;
            /** The back link's destination, a path or a route object, through the link door. */
            backTo?: LinkTarget;
            /** The back link's words. Needed with `backTo`. */
            backLabel?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
    >(),
    {
        title: undefined,
        titleAs: 'h1',
        description: undefined,
        backTo: undefined,
        backLabel: undefined,
    },
);

const slots = useSlots();
const hasLeading = () => hasContent(slots.leading);
const hasDescriptionSlot = () => hasContent(slots.description);
const door = useLinkDoor();
const back = computed(() => {
    if (props.backTo === undefined) return undefined;
    // An empty `backTo` was always drawn as an anchor with an empty `href`; the door draws nothing
    // for it, so that case is kept as it was.
    if (props.backTo === '') return { is: 'a' as const, bind: { href: '' }, on: {} };
    return door(props.backTo) ?? undefined;
});

watchEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (!props.title && !slots.title) {
        console.warn(
            'Warning: `PageHeader` was given no `title`.\n\n' +
                'An empty heading names nothing. Give it `title` or the `title` slot.',
        );
    }
    if (props.backTo !== undefined && !slots.back && !props.backLabel) {
        console.warn(
            'Warning: `PageHeader` was given `backTo` without `backLabel`.\n\n' +
                'A back link with no words has no name. Give it `backLabel`.',
        );
    }
});

const ROOT = 'flex flex-col';
const HEAD = 'flex flex-wrap items-start gap-x-4 gap-y-3 p-3.5 sm:px-[18px] sm:py-4';
const IDENTITY = 'min-w-0 grow shrink basis-full sm:basis-[280px]';
const BACK =
    'text-muted-foreground hover:text-foreground mb-1.5 inline-flex items-center gap-1 rounded text-[12.5px] no-underline hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const BACK_CARET = 'size-3.5';
const LEADING_ROW = 'flex items-center gap-x-2.5';
const LEADING = 'shrink-0';
const TITLE_BLOCK = 'min-w-0 grow';
const HEADING_LINE = 'flex flex-wrap items-center gap-x-2.5 gap-y-1.5';
const HEADING =
    'text-foreground font-heading text-[19px] leading-tight font-bold [overflow-wrap:anywhere] sm:text-[22px] [[data-brix-page-density=compact]_[data-brix-page-shape]_&]:mt-px [[data-brix-page-density=compact]_[data-brix-page-shape]_&]:text-base [[data-brix-page-density=dense]_[data-brix-page-shape]_&]:mt-0 [[data-brix-page-density=dense]_[data-brix-page-shape]_&]:text-[0.9375rem]';
const DESCRIPTION = 'text-muted-foreground mt-1 max-w-[70ch] text-[13.5px]';
const DESCRIPTION_BLOCK = 'mt-1';
const ACTIONS = 'flex flex-wrap items-center gap-2';
const TABS =
    'px-3.5 sm:px-[18px] [[data-brix-page-density=compact]_[data-brix-page-shape]_&]:px-3.5 [[data-brix-page-density=dense]_[data-brix-page-shape]_&]:px-3';
</script>

<template>
    <div data-slot="page-header" :class="cn(ROOT, props.class)">
        <div data-slot="page-head" :class="HEAD">
            <div data-slot="page-identity" :class="IDENTITY">
                <slot name="back"
                    ><component
                        :is="back.is"
                        v-if="back"
                        v-bind="{ ...back.bind, ...back.on }"
                        data-slot="page-header-back"
                        :class="BACK"
                        ><CaretGlyph direction="left" :class="BACK_CARET" />{{
                            backLabel
                        }}</component
                    ></slot
                >
                <div v-if="hasLeading()" data-slot="page-header-leading-row" :class="LEADING_ROW">
                    <div data-slot="page-header-leading" :class="LEADING">
                        <slot name="leading" />
                    </div>
                    <div :class="TITLE_BLOCK">
                        <div :class="HEADING_LINE">
                            <component :is="titleAs" :class="HEADING"
                                ><bdi
                                    ><slot name="title">{{ title }}</slot></bdi
                                ></component
                            >
                            <slot name="badges" />
                        </div>
                        <div
                            v-if="hasDescriptionSlot()"
                            data-slot="page-description"
                            :class="DESCRIPTION_BLOCK"
                        >
                            <slot name="description" />
                        </div>
                        <p v-else-if="description" :class="DESCRIPTION">{{ description }}</p>
                    </div>
                </div>
                <template v-else>
                    <div :class="HEADING_LINE">
                        <component :is="titleAs" :class="HEADING"
                            ><bdi
                                ><slot name="title">{{ title }}</slot></bdi
                            ></component
                        >
                        <slot name="badges" />
                    </div>
                    <div
                        v-if="hasDescriptionSlot()"
                        data-slot="page-description"
                        :class="DESCRIPTION_BLOCK"
                    >
                        <slot name="description" />
                    </div>
                    <p v-else-if="description" :class="DESCRIPTION">{{ description }}</p>
                </template>
            </div>
            <div v-if="$slots.actions" :class="ACTIONS">
                <slot name="actions" />
            </div>
        </div>
        <div v-if="$slots.tabs" data-slot="page-header-tabs" :class="TABS">
            <slot name="tabs" />
        </div>
    </div>
</template>
