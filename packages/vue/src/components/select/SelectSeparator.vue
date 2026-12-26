<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { reactiveOmit } from '@vueuse/core';
import { SelectSeparator } from 'reka-ui';
import { cn } from '../../lib/cn';
import type { SelectSeparatorProps } from './props';

/** A rule between groups, hidden from readers. */

const props = defineProps<SelectSeparatorProps & /* @vue-ignore */ ElementPassThrough>();

const delegatedProps = reactiveOmit(props, 'class');
</script>

<template>
    <SelectSeparator
        data-slot="select-separator"
        v-bind="delegatedProps"
        :class="cn('bg-border -mx-1 my-1 h-px pointer-events-none', props.class)"
    />
</template>
