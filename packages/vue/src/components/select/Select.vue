<script setup lang="ts">
import type { SelectRootEmits } from 'reka-ui';
import { SelectRoot, useForwardPropsEmits } from 'reka-ui';
import type { SelectProps } from './props';

/**
 * The root of a select: it holds the chosen value and the open state, and renders no element of
 * its own. Compose a `SelectTrigger` and a `SelectContent` inside it.
 *
 * @slot default - - The trigger and the list, with the chosen value and whether the list is open.
 */

const props = defineProps<SelectProps>();
const emits = defineEmits<SelectRootEmits>();

const forwarded = useForwardPropsEmits(props, emits);
</script>

<template>
    <!-- No `data-slot` here: reka's `SelectRoot` is a provider and renders no element of
         its own, so an attribute on it is discarded. The hooks the density rules and the
         suites address live on `SelectTrigger`, `SelectContent` and `SelectItem`. -->
    <SelectRoot v-slot="slotProps" v-bind="forwarded">
        <slot v-bind="slotProps" />
    </SelectRoot>
</template>
