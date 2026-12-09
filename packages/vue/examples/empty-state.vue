<script setup lang="ts">
import { Card, CardContent, EmptyState } from '@noix-dev/brix-vue';

function resetFilters(): void {
    // clear the page's filters
}
</script>

<template>
    <Card>
        <CardContent>
            <EmptyState
                variant="no-results"
                title="No jobs match"
                description='Nothing matches "derailleur" with the status Ready.'
                @reset="resetFilters"
            />
        </CardContent>
    </Card>
</template>
