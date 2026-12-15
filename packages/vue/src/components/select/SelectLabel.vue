<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { SelectLabelProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { SelectLabel } from 'reka-ui';
import { cn } from '../../lib/cn';

/**
 * The name of the `SelectGroup` it sits in.
 *
 * @slot default - - The label's text.
 */

const props = defineProps<
    SelectLabelProps & { class?: HTMLAttributes['class'] } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <SelectLabel
        data-slot="select-label"
        :class="cn('text-muted-foreground px-1.5 py-1 text-xs', props.class)"
    >
        <slot />
    </SelectLabel>
</template>
