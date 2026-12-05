<script setup lang="ts">
import { TableEmpty } from '../table';

// The first load of a table that has no rows yet: the table primitive's own loading state, in
// place of the empty text, so an empty result never flashes before the data arrives. The
// primitive draws the spinner and says what the contract says; `label` is the one call site's
// own wording, and left out it is the contract's.
defineProps<{ colspan: number; label?: string }>();
</script>

<template>
    <TableEmpty data-testid="data-table-loading" loading :colspan="colspan" :loading-text="label" />
</template>
