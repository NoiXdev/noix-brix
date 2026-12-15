<script setup lang="ts">
import { COPY_LABELS, copyShortcutKeys, selectElementText } from '@noix-dev/brix-core';
import { nextTick, onBeforeUnmount, onMounted, ref, useAttrs, watch } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import CopyButton from './CopyButton.vue';
import CopyHint from './CopyHint.vue';
import { CODE_SNIPPET, CODE_SNIPPET_BUTTON, CODE_SNIPPET_CODE } from './copyClasses';
import type { ElementPassThrough } from '../../lib/passThrough';

defineOptions({ inheritAttrs: false });

/**
 * A block of code to read and copy, on the code surface (`--code-foreground` on `--code-surface`,
 * the editor's roles; the surface does not follow the mode). It draws the text as it is, with no
 * syntax colouring and no wrapping: a long line scrolls, and the code is a tab stop so that it
 * can be scrolled from the keyboard, with the ordinary focus ring (on the page, where the code
 * ink would vanish in a light mode).
 *
 * The copy button sits at the top right, in the root and outside the scroller, so it never
 * scrolls away or clips. When the clipboard refuses, the code is selected and a hint names the
 * keys to press.
 */
const props = defineProps<
    {
        /** The code, as it is drawn and copied. */
        code: string;
        /** The copy button's name. */
        label?: string;
    } & /* @vue-ignore */ ElementPassThrough
>();

const emit = defineEmits<{
    /** The code is on the clipboard: what was copied. */
    (e: 'copied', value: string): void;
    /** The code could not be copied. */
    (e: 'copy-failed'): void;
}>();

const attrs = useAttrs();
// A function and not a computed: spreading the attributes reads no key while there are none, so
// a computed would not see the first one arrive. The render calls it again on every update.
function rootAttrs(): Record<string, unknown> {
    const rest = { ...attrs };
    delete rest.class;
    return rest;
}
const labels = useFamilyLabels(COPY_LABELS);
const codeEl = ref<HTMLElement | null>(null);
const failed = ref(false);
const keys = ref<string[]>([]);

function onCopied(value: string): void {
    failed.value = false;
    emit('copied', value);
}

function onFailed(): void {
    keys.value = copyShortcutKeys();
    failed.value = true;
    if (codeEl.value) selectElementText(codeEl.value);
    emit('copy-failed');
}

/** Whether the code is wider or taller than its box: only then does it need the keyboard. */
const scrolls = ref(false);
let observer: ResizeObserver | undefined;
function measure(): void {
    const el = codeEl.value;
    scrolls.value = !!el && (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight);
}
onMounted(() => {
    measure();
    if (typeof ResizeObserver === 'undefined' || !codeEl.value) return;
    observer = new ResizeObserver(measure);
    observer.observe(codeEl.value);
});
onBeforeUnmount(() => observer?.disconnect());
watch(
    () => props.code,
    () => void nextTick(measure),
);

watch(
    () => props.code,
    () => (failed.value = false),
);
</script>

<template>
    <div
        v-bind="rootAttrs()"
        data-slot="code-snippet"
        :class="cn(CODE_SNIPPET, attrs.class as string | undefined)"
    >
        <pre
            ref="codeEl"
            data-slot="code-snippet-code"
            :tabindex="scrolls ? 0 : undefined"
            :role="scrolls ? 'region' : undefined"
            :aria-label="scrolls ? labels.codeSnippet : undefined"
            :class="CODE_SNIPPET_CODE"
            >{{ props.code }}</pre>
        <CopyButton
            :value="props.code"
            :label="props.label ?? labels.copyCode"
            :failed-label="labels.copyPressKeys"
            surface="code"
            size="sm"
            :class="CODE_SNIPPET_BUTTON"
            @copied="onCopied"
            @copy-failed="onFailed"
        />
        <CopyHint v-if="failed" :template="labels.copyPressKeys" :keys="keys" />
    </div>
</template>
