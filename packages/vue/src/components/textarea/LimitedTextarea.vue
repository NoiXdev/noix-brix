<script setup lang="ts" generic="T extends string | number = string | number">
import { computed, useAttrs, useId } from 'vue';
import { cn } from '../../lib/cn';
import Textarea from './Textarea.vue';
import TextLimitCounter from './TextLimitCounter.vue';
import { textLength, textLimitFieldClass, textLimitState } from './textLimit';
import type { FieldPassThrough } from '../../lib/passThrough';

/**
 * A `Textarea` with a limit it shows but does not enforce: the value stays whole past the
 * limit, so a pasted text is never silently cut, and the field says how far over it is.
 * Attributes land on the textarea; the counter is wired to it as its description, so the
 * limit is read when the field is focused rather than only when it is crossed.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        /**
         * The field's text. `T` is its type, taken from the bound value: a `string`, a `number`
         * (the `.number` modifier), or either.
         */
        modelValue?: T;
        /**
         * How many characters the text may have, counted after trimming; `null` for no limit and no
         * counter.
         */
        limit: number | null;
        /** Overrides the label contract's `textLimitReached`. */
        reachedText?: string;
        /** Overrides the label contract's `textLimitOver`; receives the excess. */
        overText?: (excess: number) => string;
        /**
         * The locale the count is grouped in. Left out, the provided language (`createUiLanguage`),
         * else the runtime's own locale.
         */
        locale?: string;
    } & /* @vue-ignore */ FieldPassThrough
>();

const emit = defineEmits<{
    /** Called with the field's text after every change, whole even past the limit. */
    (e: 'update:modelValue', payload: T): void;
}>();

const attrs = useAttrs();
const counterId = useId();

// Trimmed, as the server trims before it measures.
const count = computed(() => textLength(String(props.modelValue ?? '').trim()));
const state = computed(() => textLimitState(count.value, props.limit));
// Merged into `class` so the host's own classes still win.
const fieldClass = computed(() => cn(textLimitFieldClass(state.value), attrs.class as string));
// The host's description first, the counter after it; there is no counter without a limit.
const describedBy = computed(
    () =>
        [attrs['aria-describedby'], props.limit === null ? undefined : counterId]
            .filter(Boolean)
            .join(' ') || undefined,
);
// An explicit host value wins, `false` included. Over the limit the value cannot be saved,
// and unlike an announcement the attribute is still there when someone tabs back.
const ariaInvalid = computed(
    () => attrs['aria-invalid'] ?? (state.value === 'over' ? 'true' : undefined),
);
// Tells the base field its resting fill does not apply: the state's wash replaces it.
const limitState = computed(() =>
    state.value === 'reached' || state.value === 'over' ? state.value : undefined,
);
</script>

<template>
    <div class="min-w-0">
        <!-- min-w-0: the textarea sizes to its content, so one long word would widen a grid parent. -->
        <Textarea
            v-bind="{
                ...attrs,
                class: undefined,
                'aria-describedby': describedBy,
                'aria-invalid': ariaInvalid,
                'data-limit-state': limitState,
            }"
            :class="fieldClass"
            :model-value="modelValue"
            @update:model-value="(v) => emit('update:modelValue', v)"
        />
        <TextLimitCounter
            :id="counterId"
            :count="count"
            :limit="limit"
            :reached-text="reachedText"
            :over-text="overText"
            :locale="locale"
        />
    </div>
</template>
