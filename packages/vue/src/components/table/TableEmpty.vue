<script setup lang="ts">
import { TABLE_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { reactiveOmit } from '@vueuse/core';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import TableCell from './TableCell.vue';
import TableRow from './TableRow.vue';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The one row a table draws when it has no rows, and the one it draws while the rows are
 * still on their way. Those are two different things to say to a reader — "nothing here" and
 * "wait" — and a table that shows the first while it is still doing the second is telling
 * them something untrue. So `loading` replaces the caller's message with the contract's
 * `tableLoading`, whatever the caller put in the slot.
 *
 * The block inside is `role="status"` in both states and stays the same element between them.
 * The loading line is a visual cue: the table is marked `aria-busy` (see `Table`), and a busy
 * region holds its updates until it clears, so what the specification calls for is one
 * announcement when loading ends, not a two-step narration. That is reasoned from the ARIA
 * specification and has NOT been verified with a screen reader.
 *
 * @slot default - - The message shown when there are no rows; replaced while `loading`.
 */
const props = withDefaults(
    defineProps<
        {
            class?: HTMLAttributes['class'];
            /** The number of columns the table draws, which the row spans. */
            colspan?: number;
            /**
             * The rows are on their way: the row says so with the contract's `tableLoading` in place
             * of the message.
             */
            loading?: boolean;
            /**
             * Overrides the contract's `tableLoading` for one call site, and only while `loading`.
             * Omitted, the contract's sentence is what is shown.
             */
            loadingText?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        colspan: 1,
        loading: false,
        loadingText: undefined,
    },
);

const labels = useFamilyLabels(TABLE_LABELS);
const delegatedProps = reactiveOmit(props, 'class', 'loading', 'loadingText');
</script>

<template>
    <TableRow>
        <TableCell
            :class="cn('text-foreground p-4 align-middle text-sm whitespace-nowrap', props.class)"
            v-bind="delegatedProps"
        >
            <div
                data-slot="table-empty"
                :data-state="props.loading ? 'loading' : 'empty'"
                role="status"
                :class="
                    cn(
                        'flex items-center justify-center gap-2 py-10',
                        props.loading && 'text-muted-foreground',
                    )
                "
            >
                <template v-if="props.loading">
                    <span
                        aria-hidden="true"
                        class="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
                    />
                    {{ props.loadingText ?? labels.tableLoading }}
                </template>
                <slot v-else />
            </div>
        </TableCell>
    </TableRow>
</template>
