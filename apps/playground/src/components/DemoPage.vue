<script setup lang="ts">
import { computed } from 'vue';
import { copyRuns } from '../lib/copy';

/**
 * The frame every page of the playground shares: one heading, one lead, then the blocks.
 * The lead may name classes and props in `backticks`; they are rendered as `<code>`.
 */
const props = defineProps<{ title: string; lead: string }>();

const leadRuns = computed(() => copyRuns(props.lead));
</script>

<template>
    <div class="grid gap-6">
        <div class="grid gap-1">
            <h1 class="font-heading text-2xl font-bold tracking-tight">{{ title }}</h1>
            <p class="text-muted-foreground max-w-3xl text-sm">
                <template v-for="(run, index) in leadRuns" :key="index"
                    ><code
                        v-if="run.code"
                        class="bg-muted text-foreground rounded px-1 py-0.5 font-mono text-[0.95em]"
                        >{{ run.text }}</code
                    ><template v-else>{{ run.text }}</template></template
                >
            </p>
        </div>
        <slot />
    </div>
</template>
