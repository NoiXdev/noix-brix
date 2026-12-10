<script setup lang="ts">
import { enhanceProse, type ProseEnhancement } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { PROSE_ADDITIONS, PROSE_ROOT, PROSE_SHARED_RULES, PROSE_STOP } from './proseClasses';

/**
 * A container that draws content the application did not write as components (rendered
 * Markdown, a changelog, a description stored as HTML) the way the rich editor draws it.
 * **It does not sanitise.** The content is drawn as given: HTML from anywhere a person can write
 * to must be cleaned by the application before it reaches `v-html`.
 *
 * The content is the default slot, or stored HTML through `v-html` on the component, which falls
 * through to the container like every other attribute. The container adds no role and no
 * landmark: headings, lists and tables are read as the content says.
 *
 * The rules are the rich editor's own (`../rich-editor/contentRules.ts`: headings 1 to 3,
 * paragraphs, lists, the quote, inline code, links in `--primary`, the rule, a mention chip, a
 * picture), with the three that name a side written logically, so a right-to-left document needs
 * nothing. Added for what the editor cannot write: a fourth heading level, a code block on the
 * code surface and a table with a `--muted` head row. Both scroll inline inside their own box,
 * so a wide table or a long line never widens the page, and a long word wraps.
 *
 * After mount and after every change of the content (core's `enhanceProse`):
 *
 * - **Each table is put in a scroll box**, a `div` of its own: THE ONE CHANGE TO THE CONTENT'S
 *   STRUCTURE. The table and every other element stay where they are. A table the slot renders
 *   is a node Vue placed, and Vue does not expect it to move: give such a table its own box (a
 *   parent with `data-slot="prose-table"`) and it is left alone.
 * - **`headingOffset`** (default 0, clamped to 0..5) writes `aria-level` and `data-level` on
 *   every heading, its level plus the offset, capped at 6, and the heading is drawn at that
 *   level: a README's `h1` under a page with its own is announced and drawn as a level 2. The
 *   elements are not replaced.
 * - **A box or a code block that overflows is a focus stop**, named by the table's caption or the
 *   label contract (`proseTable` "Table", `proseCode` "Code"), with the focus recipe's ring, so
 *   a keyboard can scroll it with the arrows. One that fits is no stop.
 *
 * Links keep the browser's behaviour; routing them is the application's. Under a page shape the
 * rhythm follows page density (`density.css`). Nothing is done on a server: the content is
 * rendered as given and read once the container is mounted.
 */
const props = withDefaults(
    defineProps<{
        /** Added to every heading's level, for what it is announced and drawn as. 0 to 5. */
        headingOffset?: number;
        class?: HTMLAttributes['class'];
    }>(),
    { headingOffset: 0, class: undefined },
);

defineSlots<{
    /** The content to draw. */
    default?(): unknown;
}>();

const labels = useUiLabels();
const root = ref<HTMLElement>();
let enhancement: ProseEnhancement | undefined;

const options = () => ({
    headingOffset: props.headingOffset,
    tableLabel: labels.value.proseTable,
    codeLabel: labels.value.proseCode,
});

onMounted(() => {
    if (root.value) enhancement = enhanceProse(root.value, options());
});
watch(
    () => [props.headingOffset, labels.value.proseTable, labels.value.proseCode],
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
