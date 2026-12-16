<script setup lang="ts" generic="T extends string | number = string | number">
import { useAttrs, type HTMLAttributes } from 'vue';
import { useVModel } from '@vueuse/core';
import { cn } from '../../lib/cn';
import { useTextFieldModel } from '../../lib/textFieldModel';
import type { FieldPassThrough } from '../../lib/passThrough';

/** A multi-line text field that grows with its content. */

// The attributes are bound by hand: the field's own listeners go behind a consumer's, not beside.
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
        /** The text the field starts with when no `v-model` is bound. */
        defaultValue?: string | number;
        /**
         * The field's text. `T` is its type, taken from the bound value: a `string`, a `number`
         * (the `.number` modifier), or either.
         */
        modelValue?: T;
    } & /* @vue-ignore */ FieldPassThrough
>();

const emits = defineEmits<{
    /** Called with the field's text after every change. */
    (e: 'update:modelValue', payload: T): void;
}>();

// `props` is read as its model alone: Vue's boolean-prop typing cannot resolve an open `T`. The
// default is the start of a field no model is bound to, typed apart from the model so that it
// never narrows `T`; the text the field emits afterwards is the textarea's own.
const modelValue = useVModel(props as { modelValue?: T }, 'modelValue', emits, {
    passive: true,
    defaultValue: props.defaultValue as T | undefined,
});
const attrs = useAttrs();
const { bound, vFieldValue } = useTextFieldModel(modelValue, attrs);
</script>

<template>
    <!-- The resting dark fill is the one `Input` has, but it applies only while the field has
         no limit state (`data-limit-state`, set by `LimitedTextarea`): a `dark:` background
         would otherwise out-rank the state's plain `bg-warning/10` and erase the wash.

         `data-slot="textarea"` is forward-looking: it is the one field slot
         `packages/tokens/src/density.css` does not name, because a textarea's height comes
         from its content (`field-sizing-content`) rather than from a row height the density
         axes set. The hook is here so a later rule — padding, or the font size the compact
         and dense axes give the fields beside it — has something to address. -->
    <textarea
        v-field-value="modelValue"
        data-slot="textarea"
        :class="
            cn(
                'border-muted-foreground dark:not-data-[limit-state]:bg-input/30 focus-visible:border-ring focus-visible:ring-ring aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 rounded-lg border bg-transparent px-2.5 py-2 text-base transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:ring-3 md:text-sm flex field-sizing-content min-h-16 w-full outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
                props.class,
            )
        "
        v-bind="bound()"
    />
</template>
