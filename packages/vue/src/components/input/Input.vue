<script setup lang="ts" generic="T extends string | number = string | number">
import { useAttrs } from 'vue';
import { useVModel } from '@vueuse/core';
import { cn } from '../../lib/cn';
import { useTextFieldModel } from '../../lib/textFieldModel';
import type { FieldPassThrough } from '../../lib/passThrough';
import type { InputProps } from './props';

/** A single-line text field. */

// The attributes are bound by hand: the field's own listeners go behind a consumer's, not beside.
defineOptions({ inheritAttrs: false });

const props = defineProps<InputProps<T> & /* @vue-ignore */ FieldPassThrough>();

const emits = defineEmits<{
    /** Called with the field's text after every change. */
    (e: 'update:modelValue', payload: T): void;
}>();

// `props` is read as its model alone: Vue's boolean-prop typing cannot resolve an open `T`. The
// default is the start of a field no model is bound to, typed apart from the model so that it
// never narrows `T`; the text the field emits afterwards is the input's own.
const modelValue = useVModel(props as { modelValue?: T }, 'modelValue', emits, {
    passive: true,
    defaultValue: props.defaultValue as T | undefined,
});
const attrs = useAttrs();
const { bound, vFieldValue } = useTextFieldModel(modelValue, attrs);
</script>

<template>
    <input
        v-field-value="modelValue"
        data-slot="input"
        :data-size="props.size === 'default' ? undefined : props.size"
        :class="
            cn(
                // Focus, invalid and disabled are CLAUDE.md's control-state recipe: a
                // full-strength ring on a `--background` gap, and no halved edges. The
                // halo this field used to focus with, `ring-ring/50` with no gap, measured
                // 1.79-3.92 against the page.
                'dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
                // `sm` is `SelectTrigger`'s own `sm`: 28px, the corner capped at 10px. The
                // text is unchanged, so a phone keeps the 16px that stops it zooming on focus.
                props.size === 'sm' && 'h-7 rounded-[min(var(--radius-md),10px)] py-0.5',
                // `md:text-[15px]` matters: the compact base drops to `md:text-sm` and would win.
                // The shadow is a 4% tint of the theme's own `--brand`, not a literal
                // colour, so the field's elevation follows the mounted theme.
                props.size === 'lg' &&
                    'h-12 rounded-xl bg-background px-4 text-[15px] shadow-[0_1px_2px_color-mix(in_srgb,var(--brand)_4%,transparent)] md:text-[15px]',
                props.class,
            )
        "
        v-bind="bound()"
    />
</template>
