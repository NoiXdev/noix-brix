<script setup lang="ts">
import type { LabelProps } from 'reka-ui';
import { useAttrs, type HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { Primitive } from 'reka-ui';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The text that names a form control, drawn as a `<label>`.
 *
 * @slot default - - The label's text.
 */

// The attributes are bound by hand: the label's own listener goes behind a consumer's, not beside.
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        LabelProps & { class?: HTMLAttributes['class'] } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        as: 'label',
    },
);

const delegatedProps = reactiveOmit(props, 'class');
const attrs = useAttrs();

/**
 * Pressing a label a second time in quick succession selects its text; this keeps that from
 * happening. It stands down when a consumer's `mousedown` handler already prevented the default,
 * which is the one veto brix draws itself (the engine's own label has the same guard, and it ran
 * before a consumer's).
 */
function onMousedown(event: MouseEvent): void {
    if (!event.defaultPrevented && event.detail > 1) event.preventDefault();
}

const bound = () => consumerFirst(attrs, { onMousedown: onMousedown as (event: Event) => void });
</script>

<template>
    <Primitive
        data-slot="label"
        v-bind="{ ...delegatedProps, ...bound() }"
        :class="
            cn(
                'gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed',
                props.class,
            )
        "
    >
        <slot />
    </Primitive>
</template>
