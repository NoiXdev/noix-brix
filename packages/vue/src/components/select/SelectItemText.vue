<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { SelectItemTextProps } from 'reka-ui';
import { SelectItemText } from 'reka-ui';

/**
 * The option's label. It is drawn a second time inside the trigger while the option is chosen.
 *
 * @slot default - - The label's text.
 */

const props = defineProps<SelectItemTextProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <SelectItemText data-slot="select-item-text" v-bind="props">
        <slot />
    </SelectItemText>
</template>
