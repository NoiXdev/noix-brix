<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { reactiveOmit } from '@vueuse/core';
import { SelectGroup } from 'reka-ui';
import { cn } from '../../lib/cn';
import type { SelectGroupProps } from './props';

/**
 * A run of options under one `SelectLabel`, which names it.
 *
 * @slot default - - A `SelectLabel`, then the options it names.
 */

const props = defineProps<SelectGroupProps & /* @vue-ignore */ ElementPassThrough>();

const delegatedProps = reactiveOmit(props, 'class');
</script>

<template>
    <SelectGroup
        data-slot="select-group"
        v-bind="delegatedProps"
        :class="cn('scroll-my-1 p-1', props.class)"
    >
        <slot />
    </SelectGroup>
</template>
