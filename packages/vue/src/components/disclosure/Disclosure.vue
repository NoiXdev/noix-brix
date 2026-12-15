<script setup lang="ts">
import { computed, nextTick, ref, useAttrs, useId, useSlots, watch } from 'vue';
import { type ClassValue, cn } from '../../lib/cn';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { hasContent } from '../../lib/slotContent';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A row that opens a panel below it. The row is a `button` with `aria-expanded`, the panel is
 * drawn by this family and exists only while it is open: nothing in a shut panel is a tab stop,
 * and find-in-page does not reach it. It is not a `details` element, because the open state has
 * to be controlled. No engine is behind it.
 *
 * The caret leads the row, the navigation group's chevron (the shared `CaretGlyph`) at half
 * opacity, pointing down when open and turned a quarter back while shut; the turn is a
 * `motion-safe:` transition. `end` is for a count or a badge at the row's other end; it is drawn
 * inside the button, so it takes no control of its own (no link, no button: a press on it is a
 * press on the row). The row's words are the `summary` prop or slot (the slot wins) and are the
 * caller's own.
 *
 * `titleAs` names the element that wraps the button: a `div` by default, a heading level when the
 * disclosure titles a section, so the button is inside the heading and not the other way round.
 *
 * `v-model:open` owns the state. `open` given with no `update:open` listener is a starting value:
 * the family keeps its own copy from there and a press still toggles it (where the React family's
 * `open` without `onOpenChange` holds the panel, and the Vue `Tooltip`'s holds too).
 *
 * `aria-controls` names the panel only while it is open, as the navigation chain's triggers do.
 * When the panel closes around the focus, whatever the cause (the row, a button inside the panel,
 * the caller setting `open`), the focus goes to the row; a close while the focus is elsewhere
 * moves nothing. `disabled` disables the button and leaves an open panel open.
 *
 * Attributes and `class` go to the root. A row rule between disclosures in a list is the page's.
 *
 * @slot default - - The panel, drawn only while open.
 * @slot summary - - The row's words, in place of the `summary` prop.
 * @slot end - - A count or a badge at the end of the row.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const slots = useSlots();

const props = withDefaults(
    defineProps<
        {
            /** The row's label. The `summary` slot wins over it. */
            summary?: string;
            /** The element that wraps the button. */
            titleAs?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
            /** Disable the button. An open panel stays open. */
            disabled?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { summary: undefined, titleAs: 'div', disabled: false },
);

/** Whether the panel is open. */
const shown = defineModel<boolean>('open', { default: false });

const panelId = `disclosure-${useId()}`;
const panel = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);
const state = computed(() => (shown.value ? 'open' : 'closed'));
// Slot presence is read per render, never in a `computed`: `useSlots()` is not reactive, so a
// cached answer goes stale when a slot arrives or empties after mount.
const hasSummarySlot = () => hasContent(slots.summary);
const hasEnd = () => hasContent(slots.end);

// `pre` runs before the render that removes the panel, so it can still say where the focus is.
watch(
    shown,
    (now) => {
        if (now || !panel.value?.contains(document.activeElement)) return;
        void nextTick(() => button.value?.focus());
    },
    { flush: 'pre' },
);

/** The turn of the caret: a quarter back while the panel is shut. */
function caretTurn(isOpen: boolean): string {
    return isOpen ? '' : '-rotate-90';
}

function toggle(): void {
    shown.value = !shown.value;
}
</script>

<template>
    <div
        v-bind="{ ...attrs, class: undefined }"
        data-slot="disclosure"
        :data-state="state"
        :class="cn(attrs.class as ClassValue)"
    >
        <component :is="props.titleAs" data-slot="disclosure-heading">
            <button
                ref="button"
                type="button"
                data-slot="disclosure-trigger"
                :data-state="state"
                :aria-expanded="shown"
                :aria-controls="shown ? panelId : undefined"
                :disabled="props.disabled"
                class="text-foreground hover:bg-muted focus-visible:ring-ring focus-visible:ring-offset-background flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[13.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                @click="toggle"
            >
                <CaretGlyph
                    direction="down"
                    data-slot="disclosure-caret"
                    :stroke-width="2.5"
                    :class="
                        cn(
                            'size-[15px] shrink-0 opacity-50 motion-safe:transition-transform motion-safe:duration-150',
                            caretTurn(shown),
                        )
                    "
                />
                <span data-slot="disclosure-summary" class="min-w-0 [overflow-wrap:anywhere]">
                    <slot v-if="hasSummarySlot()" name="summary" />
                    <template v-else>{{ props.summary }}</template>
                </span>
                <span
                    v-if="hasEnd()"
                    data-slot="disclosure-end"
                    class="ms-auto inline-flex shrink-0 items-center gap-2"
                >
                    <slot name="end" />
                </span>
            </button>
        </component>
        <div
            v-if="shown"
            :id="panelId"
            ref="panel"
            data-slot="disclosure-panel"
            class="text-muted-foreground pe-2.5 ps-[33px] pb-3 pt-0.5 text-[13px]"
        >
            <slot />
        </div>
    </div>
</template>
