<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { SelectValue } from 'reka-ui';
import type { SelectValueProps } from './props';

/**
 * What the trigger shows: the chosen option's label, or `placeholder` while nothing is chosen.
 * The engine's label is the option's text copied once, as the option registers, so in a
 * composition of your own whose option labels can change, the trigger keeps the old words; pass
 * the chosen option's current label in the default slot, as `SelectField` does.
 *
 * @slot default - - Replaces the chosen option's label with your own content.
 */

const props = defineProps<SelectValueProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <SelectValue data-slot="select-value" v-bind="props">
        <slot />
    </SelectValue>
</template>
