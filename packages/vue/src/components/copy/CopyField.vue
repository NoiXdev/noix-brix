<script setup lang="ts">
import {
    COPY_LABELS,
    copyShortcutKeys,
    selectElementText,
    selectsWholeText,
} from '@noix-dev/brix-core';
import { computed, nextTick, ref, toRef, useAttrs, watch } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Button } from '../button';
import { EyeIcon, EyeOffIcon, TriangleAlertIcon } from '../icon';
import { Tooltip } from '../tooltip';
import CopyButton from './CopyButton.vue';
import CopyHint from './CopyHint.vue';
import {
    COPY_FIELD_BOX,
    COPY_FIELD_BOX_ONCE,
    COPY_FIELD_BOX_ONCE_WRAP,
    COPY_FIELD_BOX_WRAP,
    COPY_FIELD_BUTTON,
    COPY_FIELD_ONCE,
    COPY_FIELD_STRIP,
    COPY_FIELD_STRIP_ICON,
    COPY_FIELD_VALUE,
    COPY_FIELD_VALUE_WRAP,
    COPY_SR_ONLY,
} from './copyClasses';
import type { ElementPassThrough } from '../../lib/passThrough';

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
 * `display` is drawn in place of the value, such as a key in groups of four (`groupText`); the
 * value is still what the button copies and what `copied` carries. A copy by hand of the whole
 * displayed text puts the plain value on the clipboard as well; a copy of part of it copies what
 * the browser copies, because a part of a displayed string cannot be mapped back to the value.
 *
 * `once` joins a warning strip to the field's top edge for a value that can never be read again:
 * the `warning` slot replaces the strip's text. The frame has no `overflow-hidden`, because that
 * would clip the buttons' focus rings.
 *
 * `wrap` lets the value, or `display`, wrap onto as many lines as it needs, broken anywhere a run
 * without spaces would overflow, instead of being cut: the box grows from its one-line height
 * (36px at the normal size, 50px at the touch size) and the buttons stay at its top end. A
 * one-line value sits where it sits without `wrap`. A masked value keeps one line while it is
 * hidden and wraps once it is revealed. A copy by hand of the whole wrapped display still puts
 * the plain value on the clipboard. While it wraps, the box and the value carry `data-wrap`,
 * which the touch size reads to keep a one-line value where it is.
 *
 * @slot warning - - The shown-once strip's text, in place of the default two sentences.
 */
const props = withDefaults(
    defineProps<
        {
            /** The value shown and copied. */
            value: string;
            /**
             * The text drawn in place of `value`, which stays what is copied and what `copied`
             * carries. Not given, `value` is drawn; any string, the empty one too, is drawn as given.
             */
            display?: string;
            /** The copy button's name. */
            label?: string;
            /** Shows bullets in place of the value until it is revealed. */
            masked?: boolean;
            /** Draws the shown-once warning strip. */
            once?: boolean;
            /** Lets the value wrap onto more lines instead of being cut with an ellipsis. */
            wrap?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { label: undefined, display: undefined, masked: false, once: false, wrap: false },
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
// A function and not a computed: spreading the attributes reads no key while there are none, so
// a computed would not see the first one arrive. The render calls it again on every update.
function rootAttrs(): Record<string, unknown> {
    const rest = { ...attrs };
    delete rest.class;
    return rest;
}
const labels = useFamilyLabels(COPY_LABELS);
const valueEl = ref<HTMLElement | null>(null);
const hidden = computed(() => props.masked && !revealed.value);
const MASK = '•'.repeat(24);
const shownText = computed(() => props.display ?? props.value);
/** A hidden masked value keeps one line, so the box wraps only what is shown. */
const wrapping = toRef(() => props.wrap && !hidden.value);

/**
 * A copy by hand of the whole displayed text carries the plain value: only while a display that
 * differs from the value is shown and has text, and the selection is one range that is not
 * collapsed, touches the value and whose text, trimmed, is all of the value's text, trimmed. That
 * takes a range ending just past the value, as a triple-click leaves it. A part of the value, or
 * the value with other text beside it, is left to the browser.
 */
function onCopyByHand(event: ClipboardEvent): void {
    const el = valueEl.value;
    if (!el || props.display === undefined || props.display === props.value || hidden.value) return;
    if (!event.clipboardData) return;
    if (!selectsWholeText(el, el.ownerDocument.defaultView?.getSelection() ?? null)) return;
    event.clipboardData.setData('text/plain', props.value);
    event.preventDefault();
}

/**
 * What a failed copy asked for, and the value it was for: a hint belongs to that value. The
 * reveal hint reads as the keys once the value is shown, and as the reveal hint again when it is
 * hidden.
 */
const asked = ref<{ kind: 'press' | 'reveal'; value: string } | null>(null);
const keys = ref<string[]>([]);
const hint = computed(() =>
    asked.value && asked.value.value === props.value
        ? asked.value.kind === 'reveal' && !hidden.value
            ? 'press'
            : asked.value.kind
        : null,
);
/** The words of the hint for what is on screen now, which the failure announces as well. */
const failedLabel = computed(() =>
    hidden.value ? labels.value.copyRevealFirst : labels.value.copyPressKeys,
);

function onCopied(value: string): void {
    asked.value = null;
    emit('copied', value);
}

async function select(): Promise<void> {
    await nextTick();
    if (valueEl.value) selectElementText(valueEl.value);
}

function onFailed(): void {
    keys.value = copyShortcutKeys();
    if (hidden.value) {
        asked.value = { kind: 'reveal', value: props.value };
    } else {
        asked.value = { kind: 'press', value: props.value };
        void select();
    }
    emit('copy-failed');
}

// A value shown after the hint asked for it is selected.
watch(revealed, (now) => {
    if (now && asked.value?.kind === 'reveal' && asked.value.value === props.value) void select();
});
</script>

<template>
    <div
        v-bind="rootAttrs()"
        data-slot="copy-field"
        :class="cn(props.once && COPY_FIELD_ONCE, attrs.class as string | undefined)"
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
            :data-wrap="wrapping ? '' : undefined"
            :class="
                cn(
                    wrapping ? COPY_FIELD_BOX_WRAP : COPY_FIELD_BOX,
                    props.once && COPY_FIELD_BOX_ONCE,
                    props.once && wrapping && COPY_FIELD_BOX_ONCE_WRAP,
                )
            "
        >
            <code
                ref="valueEl"
                data-slot="copy-field-value"
                :data-wrap="wrapping ? '' : undefined"
                :class="wrapping ? COPY_FIELD_VALUE_WRAP : COPY_FIELD_VALUE"
                @copy="onCopyByHand"
            >
                <template v-if="hidden"
                    ><span aria-hidden="true">{{ MASK }}</span
                    ><span :class="COPY_SR_ONLY">{{ labels.copyMasked }}</span></template
                >
                <template v-else>{{ shownText }}</template>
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
                :failed-label="failedLabel"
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
