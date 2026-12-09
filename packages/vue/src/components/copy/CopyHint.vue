<script setup lang="ts">
import { computed } from 'vue';
import { Keycap } from '../keycap';
import { COPY_HINT } from './copyClasses';

/**
 * The line under a field or a snippet that says which keys to press when the clipboard refused.
 * The wording is a label with `{keys}` in it; the text around that is drawn as written and the
 * keys are drawn as caps. Private to the copy family.
 */
const props = defineProps<{
    /** The label, with `{keys}` where the shortcut goes. */
    template: string;
    /** The keys of the shortcut, in order. */
    keys: string[];
}>();

const parts = computed(() => {
    const at = props.template.indexOf('{keys}');
    return at < 0
        ? { before: props.template, after: null }
        : {
              before: props.template.slice(0, at),
              after: props.template.slice(at + '{keys}'.length),
          };
});
</script>

<template>
    <p data-slot="copy-hint" :class="COPY_HINT">
        <span>{{ parts.before }}</span>
        <template v-if="parts.after !== null">
            <Keycap :keys="props.keys" /><span>{{ parts.after }}</span>
        </template>
    </p>
</template>
