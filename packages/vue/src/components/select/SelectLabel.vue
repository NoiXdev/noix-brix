<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { SelectLabel } from 'reka-ui';
import { cn } from '../../lib/cn';
import type { SelectLabelProps } from './props';

/**
 * The name of the `SelectGroup` it sits in.
 *
 * @slot default - - The label's text.
 */

const props = defineProps<SelectLabelProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <SelectLabel
        data-slot="select-label"
        :class="cn('text-muted-foreground px-1.5 py-1 text-xs', props.class)"
    >
        <slot />
    </SelectLabel>
</template>
