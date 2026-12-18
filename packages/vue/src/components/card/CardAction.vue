<script setup lang="ts">
import { computed, inject } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { CARD_ACTION_LINKED, cardLinkKey } from './cardLink';

/**
 * A control placed at the end of a card's header, beside the title. In a linked card it is
 * positioned, so a control in it is painted above the link's cover and stays pressable, as long as
 * it follows the `CardTitle` in source order; written before the title it lies under the cover.
 *
 * @slot default - - The control, such as a button or a menu.
 */

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
const link = inject(cardLinkKey, null);
const linked = computed(() => !!link?.value);
</script>

<template>
    <div
        data-slot="card-action"
        :class="
            cn(
                'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
                linked && CARD_ACTION_LINKED,
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
