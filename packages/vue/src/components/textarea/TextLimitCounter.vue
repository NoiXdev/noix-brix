<script setup lang="ts">
import { TEXTAREA_LABELS, createNumberFormat, formatLabel } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { cn } from '../../lib/cn';
import { textLimitState } from './textLimit';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The count under a limited field, and what it says at the limit and over it.
 *
 * What a screen reader hears is deliberately not what the page shows. The visible message
 * follows the count: over the limit it names the excess and changes with every keystroke.
 * That is right to look at and wrong to announce, so the message itself is not a live
 * region. A second, visually hidden one speaks only when the state CROSSES a threshold —
 * reaching the limit, going over it — says what the visible message says at that moment,
 * and is emptied again after a few seconds so that nobody browsing the page later finds a
 * stale excess there. A field that mounts already at its limit announces nothing.
 */
const props = withDefaults(
    defineProps<
        {
            /** How many characters the field holds now. */
            count: number;
            /** How many characters the field may hold; `null` draws nothing. */
            limit: number | null;
            /** Overrides the label contract's `textLimitReached`. */
            reachedText?: string;
            /** Overrides the label contract's `textLimitOver`; receives the excess. */
            overText?: (excess: number) => string;
            // Not `'en-US'` on purpose: this is the family that exists to prove the label contract
            // works, and a consumer who supplies the German catalogue should not get German words
            // beside American digit grouping.

            /**
             * The locale the numbers are grouped in. Left out, the provided language
             * (`createUiLanguage`), else `Intl.NumberFormat` takes the runtime's own locale, so the
             * digits follow the reader's language. A tag `Intl` refuses (`en_US`) falls back to the
             * runtime's own too. A caller who wants a fixed grouping names it here.
             */
            locale?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        reachedText: undefined,
        overText: undefined,
    },
);

const labels = useFamilyLabels(TEXTAREA_LABELS);
const state = computed(() => textLimitState(props.count, props.limit));
const language = useUiLanguage();
const format = (n: number) => createNumberFormat(props.locale ?? language.value).format(n);

const message = computed(() => {
    if (state.value === 'reached') {
        return props.reachedText ?? labels.value.textLimitReached;
    }
    if (state.value === 'over' && props.limit !== null) {
        const excess = props.count - props.limit;
        return props.overText
            ? props.overText(excess)
            : formatLabel(labels.value.textLimitOver, { excess: format(excess) });
    }
    return '';
});

/** How long a spoken message stays in the live region before it is emptied. */
const ANNOUNCEMENT_MS = 4000;
const announcement = ref('');
let clearTimer: ReturnType<typeof setTimeout> | undefined;

watch(state, (next) => {
    clearTimeout(clearTimer);
    if (next === 'reached' || next === 'over') {
        announcement.value = message.value;
        clearTimer = setTimeout(() => {
            announcement.value = '';
        }, ANNOUNCEMENT_MS);
    } else {
        announcement.value = '';
    }
});

onBeforeUnmount(() => clearTimeout(clearTimer));
</script>

<template>
    <div
        v-if="limit !== null"
        data-testid="text-limit-counter"
        :data-state="state"
        class="mt-1 flex justify-between gap-2 text-xs text-muted-foreground"
    >
        <span
            data-testid="text-limit-message"
            :class="
                cn(
                    state === 'reached' && 'text-warning-on-wash',
                    state === 'over' && 'text-destructive-on-wash',
                )
            "
            >{{ message }}</span
        >
        <span class="sr-only" aria-live="polite" aria-atomic="true">{{ announcement }}</span>
        <span
            :class="
                cn(
                    'ml-auto shrink-0 whitespace-nowrap tabular-nums',
                    state === 'reached' && 'font-semibold text-warning-on-wash',
                    state === 'over' && 'font-semibold text-destructive-on-wash',
                )
            "
            >{{ format(count) }} / {{ format(limit) }}</span
        >
    </div>
</template>
