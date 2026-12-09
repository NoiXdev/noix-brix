<script setup lang="ts">
import { copyShortcutKeys, selectElementText } from '@noix-dev/brix-core';
import { computed, nextTick, ref, useAttrs, watch } from 'vue';
import { cn } from '../../lib/cn';
import { useUiLabels } from '../../labels';
import { Button } from '../button';
import { EyeIcon, EyeOffIcon, TriangleAlertIcon } from '../icon';
import { Tooltip } from '../tooltip';
import CopyButton from './CopyButton.vue';
import CopyHint from './CopyHint.vue';
import {
    COPY_FIELD_BOX,
    COPY_FIELD_BOX_ONCE,
    COPY_FIELD_BUTTON,
    COPY_FIELD_ONCE,
    COPY_FIELD_STRIP,
    COPY_FIELD_STRIP_ICON,
    COPY_FIELD_VALUE,
    COPY_SR_ONLY,
} from './copyClasses';

defineOptions({ inheritAttrs: false });

/**
 * A read-only field that shows one value in monospace, with a copy button attached. The value is
 * on one line with an ellipsis where it does not fit; the whole value is what is copied.
 *
 * `masked` shows 24 bullets instead of the value, always 24 so the length does not leak, and the
 * real value is not in the document until it is revealed (the toggle before the copy button, a
 * `revealed` model, not timed out). Copying works without revealing. When the clipboard refuses,
 * a shown value is selected and a hint names the keys to press; a masked, hidden one selects
 * nothing and the hint says to show it first.
 *
 * `once` joins a warning strip to the field's top edge for a value that can never be read again:
 * the `warning` slot replaces the strip's text. The frame has no `overflow-hidden`, because that
 * would clip the buttons' focus rings.
 *
 * @slot warning - - The shown-once strip's text, in place of the default two sentences.
 */
const props = withDefaults(
    defineProps<{
        /** The value shown and copied. */
        value: string;
        /** The copy button's name. */
        label?: string;
        /** Shows bullets in place of the value until it is revealed. */
        masked?: boolean;
        /** Draws the shown-once warning strip. */
        once?: boolean;
    }>(),
    { label: undefined, masked: false, once: false },
);

/** Whether a masked value is shown, as `v-model:revealed`. */
const revealed = defineModel<boolean>('revealed', { default: false });

const emit = defineEmits<{
    /** The value is on the clipboard: what was copied. */
    (e: 'copied', value: string): void;
    /** The value could not be copied. */
    (e: 'copy-failed'): void;
}>();

const attrs = useAttrs();
const rootAttrs = computed(() => {
    const rest = { ...attrs };
    delete rest.class;
    return rest;
});
const labels = useUiLabels();
const valueEl = ref<HTMLElement | null>(null);
const hidden = computed(() => props.masked && !revealed.value);
const MASK = '•'.repeat(24);

/** What the hint line says: the keys, or to show the value first. */
const hint = ref<'press' | 'reveal' | null>(null);
const keys = ref<string[]>([]);

function onCopied(value: string): void {
    hint.value = null;
    emit('copied', value);
}

async function select(): Promise<void> {
    await nextTick();
    if (valueEl.value) selectElementText(valueEl.value);
}

function onFailed(): void {
    keys.value = copyShortcutKeys();
    if (hidden.value) {
        hint.value = 'reveal';
    } else {
        hint.value = 'press';
        void select();
    }
    emit('copy-failed');
}

// The hint belongs to the value it was shown for.
watch(
    () => props.value,
    () => (hint.value = null),
);
// A value shown after the hint asked for it is selected, and the hint changes to the keys.
watch(revealed, (now) => {
    if (now && hint.value === 'reveal') {
        hint.value = 'press';
        void select();
    }
});
</script>

<template>
    <div
        data-slot="copy-field"
        :class="cn(props.once && COPY_FIELD_ONCE, attrs.class as string | undefined)"
        v-bind="rootAttrs"
    >
        <div v-if="props.once" data-slot="copy-field-warning" :class="COPY_FIELD_STRIP">
            <TriangleAlertIcon :class="COPY_FIELD_STRIP_ICON" />
            <span
                ><slot name="warning"
                    ><b>{{ labels.copyOnceTitle }}</b> {{ labels.copyOnceText }}</slot
                ></span
            >
        </div>
        <div
            data-slot="copy-field-box"
            :class="cn(COPY_FIELD_BOX, props.once && COPY_FIELD_BOX_ONCE)"
        >
            <code ref="valueEl" data-slot="copy-field-value" :class="COPY_FIELD_VALUE">
                <template v-if="hidden"
                    ><span aria-hidden="true">{{ MASK }}</span
                    ><span :class="COPY_SR_ONLY">{{ labels.copyMasked }}</span></template
                >
                <template v-else>{{ props.value }}</template>
            </code>
            <Tooltip v-if="props.masked" as="label">
                <template #trigger>
                    <Button
                        data-slot="copy-field-reveal"
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        :aria-pressed="revealed"
                        :class="COPY_FIELD_BUTTON"
                        @click="revealed = !revealed"
                    >
                        <EyeOffIcon v-if="revealed" />
                        <EyeIcon v-else />
                    </Button>
                </template>
                <template #content>{{ labels.copyReveal }}</template>
            </Tooltip>
            <CopyButton
                :value="props.value"
                :label="props.label"
                size="sm"
                :class="COPY_FIELD_BUTTON"
                @copied="onCopied"
                @copy-failed="onFailed"
            />
        </div>
        <CopyHint
            v-if="hint"
            :template="hint === 'reveal' ? labels.copyRevealFirst : labels.copyPressKeys"
            :keys="keys"
        />
    </div>
</template>
