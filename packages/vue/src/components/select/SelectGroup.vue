<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { SelectGroupProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { SelectGroup } from 'reka-ui';
import { cn } from '../../lib/cn';

/**
 * A run of options under one `SelectLabel`, which names it.
 *
 * @slot default - - A `SelectLabel`, then the options it names.
 */

const props = defineProps<
    SelectGroupProps & { class?: HTMLAttributes['class'] } & /* @vue-ignore */ ElementPassThrough
>();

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
