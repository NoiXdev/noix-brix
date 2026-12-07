<script setup lang="ts">
import type { LabelProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { Label as RekaLabel } from 'reka-ui';
import { cn } from '../../lib/cn';

/**
 * The text that names a form control, drawn as a `<label>`.
 *
 * @slot default - - The label's text.
 */

const props = defineProps<LabelProps & { class?: HTMLAttributes['class'] }>();

const delegatedProps = reactiveOmit(props, 'class');
</script>

<template>
    <RekaLabel
        data-slot="label"
        v-bind="delegatedProps"
        :class="
            cn(
                'gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed',
                props.class,
            )
        "
    >
        <slot />
    </RekaLabel>
</template>
