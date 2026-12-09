<script setup lang="ts">
import { Sparkline, StatTile } from '@noix-dev/brix-vue';

const closed = [3, 5, 4, 7, 6, 9, 8, 5, 6, 10, 9, 12, 11, 14];
</script>

<template>
    <StatTile
        label="Open jobs"
        :value="23"
        :trend="{ direction: 'up', label: '+4', tone: 'success' }"
        detail="since last week"
    >
        <template #chart>
            <Sparkline decorative :values="closed" />
        </template>
    </StatTile>
    <StatTile
        label="Waiting for parts"
        :value="7"
        :state="{ label: 'Low', tone: 'warning' }"
        to="/jobs/waiting"
    />
</template>
