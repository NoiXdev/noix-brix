<script setup lang="ts">
import {
    enhanceProse,
    type MergeField,
    PROSE_LABELS,
    type ProseEnhancement,
} from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { onBeforeUnmount, onMounted, ref, useAttrs, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { PROSE_ADDITIONS, PROSE_ROOT, PROSE_SHARED_RULES, PROSE_STOP } from './proseClasses';

/**
 * A container that draws content the application did not write as components (rendered
 * Markdown, a changelog, a description stored as HTML) the way the rich editor draws it.
 * **It does not sanitise.** Stored HTML goes in through `v-html` on `Prose` itself, never on an
 * element inside it, and is drawn as given: HTML from anywhere a person can write to must be
 * cleaned by the application before it reaches `v-html`. Vue's `essential` lint preset flags
 * `v-html` on a component (`vue/no-v-text-v-html-on-component`): allow `Prose` in that rule. A
 * table written as a child goes in a `ProseTable`, which is its scroll box; a bare child table is
 * drawn as a plain table.
 *
 * The content is the default slot, or stored HTML through `v-html` on the component, which falls
 * through to the container like every other attribute; one or the other, not both. The container
 * adds no role and no landmark: headings, lists and tables are read as the content says.
 *
 * The rules are the rich editor's own (`contentRules.ts`: headings 1 to 3, paragraphs, lists, the
 * quote, inline code, links in `--primary`, the rule, a mention chip, a picture), with the three
 * that name a side written logically, so a right-to-left document needs nothing. Added for what
 * the editor cannot write: a fourth heading level, a code block on the code surface and a table
 * with a `--muted` head row. Both scroll inline inside their own box, so a wide table or a long
 * line never widens the page, and a long word wraps.
 *
 * After mount and after every change of the content (core's `enhanceProse`):
 *
 * - **No node Vue placed is moved.** Only stored HTML, which Vue does not track node by node, has
 *   each table put in a scroll box, a `div` of its own: the one change to its structure. The door
 *   is read from what was passed (`v-html` on `Prose`), never guessed from the DOM. A child
 *   table's box is a `ProseTable`, written by the consumer; a bare child table is left as it is.
 * - **`headingOffset`** (default 0, clamped to 0..5) writes `aria-level` and `data-level` on
 *   every heading, its level plus the offset, capped at 6, and the heading is drawn at that
 *   level: a README's `h1` under a page with its own is announced and drawn as a level 2. The
 *   elements are not replaced.
 * - **A box or a code block that overflows is a focus stop**, named by the table's caption or the
 *   label contract (`proseTable` "Table", `proseCode` "Code"), with the focus recipe's ring, so
 *   a keyboard can scroll it with the arrows. One that fits is no stop. A `ProseTable` makes its
 *   own box a stop.
 * - **`mergeFields`** (opt-in) draws each `{{token}}` of stored HTML, outside code, as the rich
 *   editor's merge field chip: a list draws the field's label and marks a token it does not hold,
 *   `true` draws the token itself. Only HTML through `v-html` is touched, as with tables; slot
 *   content keeps its text. Live: a renamed label or a newly listed token is drawn again.
 *
 * Links keep the browser's behaviour; routing them is the application's. Under a page shape the
 * rhythm follows page density (`density.css`). Nothing is done on a server: the content is
 * rendered as given and read once the container is mounted.
 */
const props = withDefaults(
    defineProps<
        {
            /** Added to every heading's level, for what it is announced and drawn as. 0 to 5. */
            headingOffset?: number;
            /**
             * Draws `{{token}}` in stored HTML as a merge field's chip: `true` draws the token, a
             * list draws each field's label and marks a token the list does not hold. Opt-in; only
             * HTML through `v-html` is touched, as with tables. Live.
             */
            mergeFields?: boolean | readonly MergeField[];
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { headingOffset: 0, mergeFields: undefined, class: undefined },
);

defineSlots<{
    /** The content to draw. */
    default?(): unknown;
}>();

const labels = useFamilyLabels(PROSE_LABELS);
const attrs = useAttrs();
const root = ref<HTMLElement>();
let enhancement: ProseEnhancement | undefined;

// The HTML door is `v-html` on this component, which reaches it as the `innerHTML` attribute: only
// then is the content a string that Vue does not track node by node, and only then may a table be
// put in a box. Read from what the consumer wrote, never guessed from the DOM, and asked by core
// through a getter at the moment it is about to touch the content: Vue has written the new
// attributes before it patches the DOM, so stored HTML that arrives after mount is read as HTML.
const isHtml = () => attrs.innerHTML !== undefined;
const options = () => ({
    headingOffset: props.headingOffset,
    tableLabel: labels.value.proseTable,
    codeLabel: labels.value.proseCode,
    wrapTables: isHtml,
    mergeFields: props.mergeFields,
    mergeFieldWords: { name: labels.value.mergeFieldName, unknown: labels.value.mergeFieldUnknown },
});

onMounted(() => {
    if (root.value) enhancement = enhanceProse(root.value, options());
});
watch(
    // The list serialised, so a literal rebuilt on every render does not run this again.
    () =>
        JSON.stringify([
            props.headingOffset,
            labels.value.proseTable,
            labels.value.proseCode,
            props.mergeFields ?? null,
            labels.value.mergeFieldName,
            labels.value.mergeFieldUnknown,
        ]),
    () => enhancement?.update(options()),
);
onBeforeUnmount(() => {
    enhancement?.destroy();
    enhancement = undefined;
});
</script>

<template>
    <div
        ref="root"
        data-slot="prose"
        :class="cn(PROSE_SHARED_RULES, PROSE_ROOT, PROSE_ADDITIONS, PROSE_STOP, props.class)"
    >
        <slot />
    </div>
</template>
