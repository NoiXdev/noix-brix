<script setup lang="ts">
import { computed, inject } from 'vue';
import { copyRuns } from '../lib/copy';

/**
 * One group of states, side by side. The heading says which states, the note says what to
 * look at, and the content sits on the page background rather than in a card so the
 * components are judged against the surface they are most often used on.
 *
 * The note may name classes and props in `backticks`; they are rendered as `<code>`.
 */
const props = withDefaults(defineProps<{ title: string; note?: string; level?: 'h2' | 'h3' }>(), {
    note: '',
    level: undefined,
});

/**
 * Under a page that has its own `h2` sections (`FamilyPage`) a block is a level lower; on a
 * page that has none it is the `h2`. The page says which by providing `demoBlockLevel`.
 */
const inherited = inject<'h2' | 'h3'>('demoBlockLevel', 'h2');
const heading = computed(() => props.level ?? inherited);

const noteRuns = computed(() => copyRuns(props.note));
</script>

<template>
    <section class="grid min-w-0 gap-3">
        <div class="grid gap-0.5">
            <component
                :is="heading"
                class="font-heading text-sm font-semibold tracking-wide uppercase"
                >{{ title }}</component
            >
            <p v-if="note" class="text-muted-foreground max-w-3xl text-xs">
                <template v-for="(run, index) in noteRuns" :key="index"
                    ><code
                        v-if="run.code"
                        class="bg-muted text-foreground rounded px-1 py-0.5 font-mono text-[0.95em]"
                        >{{ run.text }}</code
                    ><template v-else>{{ run.text }}</template></template
                >
            </p>
        </div>
        <div class="border-border min-w-0 rounded-xl border border-dashed p-4">
            <slot />
        </div>
    </section>
</template>
