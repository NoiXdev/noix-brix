<script setup lang="ts">
import { TableCell, TableRow } from '../table';

// A reload of a table that already shows rows: the stale rows stay (the caller dims them) and
// a 2px bar runs right under the header. Belongs in the table header, after the header row.
//
// The sweep is `animate-table-progress`, declared with its keyframes in `styles.css`.
defineProps<{ colspan: number; label: string }>();
</script>

<template>
    <TableRow class="border-0 hover:bg-transparent">
        <TableCell :colspan="colspan" class="!p-0">
            <div
                data-testid="data-table-progress"
                role="progressbar"
                :aria-label="label"
                class="bg-primary/20 relative h-0.5 w-full overflow-hidden"
            >
                <span
                    class="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-60"
                />
            </div>
        </TableCell>
    </TableRow>
</template>
