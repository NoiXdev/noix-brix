<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { useAttrs, useSlots } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import Card from '../card/Card.vue';

/**
 * A card of settings: a heading (`h2` by default, `titleAs` for another level), a description
 * line, its `SettingsRow`s, and a footer, which is where a `SaveBar` goes.
 *
 * It is the shipped `Card` with its gap and its block padding taken off, so the rows draw their
 * own rules edge to edge. It is `overflow-visible`, where a card clips: a `SaveBar` in the footer
 * sticks to the viewport's bottom edge while the card runs past it, and a clipping card would hold
 * it in place. The bar rounds its own lower corners for that reason.
 *
 * A `badge` slot puts a short status beside the title: the shipped `Badge` with a semantic tone is
 * what it is for. It is drawn after the heading, outside it, so the heading's name stays the title.
 * `badgeLayout="beside"` (the default) keeps it on the title's line and drops it under a title that
 * wraps, at the start; `inline` lets it follow the title's last word. A slot that renders nothing
 * draws the card as it is without one.
 *
 * An `action` slot puts a control at the end of the title's line, after the heading and the badge:
 * an `outline` `sm` `Button` is what it is drawn with. It is outside the heading, so the heading's
 * name stays the title. On a narrow card (its title line under 18rem, a container query on that
 * line) it takes a line of its own under the title, at the start. With `badgeLayout="inline"` the
 * flowing title and its badge are the line's first item and the action its second. A slot that
 * renders nothing draws the card as it is without one.
 *
 * The title line with an action is a size container (its query needs one), and that contains it as
 * a box: an absolutely or fixed positioned descendant, an overlay drawn in place among them
 * included, is placed against the line rather than the page, and the line is a stacking context.
 * Its width is not taken from its content, so in a card that shrinks to fit (a flex item with no
 * width of its own, say) the line adds no width and the title can collapse: give such a card a
 * width.
 *
 * The attributes you pass and `class` land on the card, except `to` and `href`: a settings card
 * holds controls and draws no `CardTitle`, so it is never a link.
 *
 * @slot default - - The rows.
 * @slot badge - - A short status beside the title: a `Badge` with a semantic tone.
 * @slot action - - A control at the end of the title's line: an `outline` `sm` `Button`.
 * @slot footer - - Under the rows: a `SaveBar`.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The card's heading. */
            title: string;
            /** The heading's element. */
            titleAs?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
            /** A line under the heading. */
            description?: string;
            /**
             * Where a badge goes: `beside` keeps it on the title's line and drops it under a title
             * that wraps; `inline` lets it follow the title's last word. Only read while a badge is
             * given.
             */
            badgeLayout?: 'beside' | 'inline';
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
    >(),
    { titleAs: 'h2', description: undefined, badgeLayout: 'beside' },
);

const CARD = 'gap-0 py-0 overflow-visible';
const TITLE = 'px-[18px] pt-3.5 text-[15px] font-semibold';
const DESCRIPTION = 'text-muted-foreground px-[18px] pt-0.5 text-[12.5px]';
const ROWS = 'mt-2';
const TITLE_LINE = 'flex flex-wrap items-center gap-x-2 gap-y-1 px-[18px] pt-3.5';
const TITLE_BESIDE = 'min-w-0 text-[15px] font-semibold [overflow-wrap:anywhere]';
const BADGE_BESIDE = 'shrink-0';
const TITLE_LINE_INLINE = 'px-[18px] pt-3.5';
const TITLE_INLINE = 'inline text-[15px] font-semibold [overflow-wrap:anywhere]';
const BADGE_INLINE = 'ms-2 align-[2px]';
/** The title line with an action: a container, so a narrow card wraps the action to the start. */
const TITLE_LINE_ACTION =
    'flex flex-wrap items-center gap-x-2 gap-y-1 px-[18px] pt-3.5 @container/settings-card-title';
/** With an action, the inline layout's flowing title and its badge: the line's first item. */
const TITLE_FLOW = 'min-w-0 flex-[1_1_12ch]';
/**
 * The action: at the line's end. A flex item with `ms-auto` that wraps lands at the end of its
 * new line, so a narrow title line gives it the whole line and no auto margin, at the start.
 */
const ACTION =
    'flex flex-none items-center gap-1.5 ms-auto @max-2xs/settings-card-title:ms-0 @max-2xs/settings-card-title:basis-full';

const attrs = useAttrs();
/** The attributes the card takes: all but a link's, which a settings card never draws. */
function cardAttrs(): Record<string, unknown> {
    return Object.fromEntries(
        Object.entries(attrs).filter(([name]) => name !== 'to' && name !== 'href'),
    );
}

const slots = useSlots();
// Read on every render, never cached: a slot is not reactive, and its content can change.
const withAction = () => hasContent(slots.action);
const withBadge = () => hasContent(slots.badge);
</script>

<template>
    <Card v-bind="cardAttrs()" :class="cn(CARD, props.class)">
        <div v-if="withAction()" data-slot="settings-card-title-line" :class="TITLE_LINE_ACTION">
            <div v-if="withBadge() && badgeLayout === 'inline'" :class="TITLE_FLOW">
                <component :is="titleAs" data-slot="settings-card-title" :class="TITLE_INLINE">{{
                    title
                }}</component>
                <span data-slot="settings-card-badge" :class="BADGE_INLINE"
                    ><slot name="badge"
                /></span>
            </div>
            <template v-else>
                <component :is="titleAs" data-slot="settings-card-title" :class="TITLE_BESIDE">{{
                    title
                }}</component>
                <span v-if="withBadge()" data-slot="settings-card-badge" :class="BADGE_BESIDE"
                    ><slot name="badge"
                /></span>
            </template>
            <div data-slot="settings-card-action" :class="ACTION"><slot name="action" /></div>
        </div>
        <div
            v-else-if="withBadge()"
            data-slot="settings-card-title-line"
            :class="badgeLayout === 'inline' ? TITLE_LINE_INLINE : TITLE_LINE"
        >
            <component
                :is="titleAs"
                data-slot="settings-card-title"
                :class="badgeLayout === 'inline' ? TITLE_INLINE : TITLE_BESIDE"
                >{{ title }}</component
            >
            <span
                data-slot="settings-card-badge"
                :class="badgeLayout === 'inline' ? BADGE_INLINE : BADGE_BESIDE"
                ><slot name="badge"
            /></span>
        </div>
        <component :is="titleAs" v-else data-slot="settings-card-title" :class="TITLE">{{
            title
        }}</component>
        <p v-if="description" :class="DESCRIPTION">{{ description }}</p>
        <div :class="ROWS"><slot /></div>
        <slot name="footer" />
    </Card>
</template>
