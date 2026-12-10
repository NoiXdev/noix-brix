<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { cn } from '../../lib/cn';
import { useUiLabels } from '../../labels';
import Button from '../button/Button.vue';
import { CheckIcon, CircleAlertIcon } from '../icon';
import Spinner from '../spinner/Spinner.vue';

/**
 * The bar at the foot of a form that says its changes are not saved and offers to save them. Put
 * it last in a `SettingsCard`'s `footer`, inside the `<form>`: it is `sticky` to the viewport's
 * bottom edge (layer 10) while the card runs past it, and rounds the card's lower corners.
 *
 * **`state`** says what the form is doing, and the application owns it:
 *
 * - `clean` draws nothing.
 * - `dirty` draws "Unsaved changes", Discard and Save (and "Save and close" with `saveAndClose`).
 * - `saving` draws a spinner and "Saving…", every button disabled.
 * - `saved` draws "Saved" for `savedFor` ms (2000), then the bar leaves until the state changes
 *   again; any change of state clears that timer.
 * - `error` keeps the changes and says "Could not save: {error}", with Discard and Try again.
 *
 * **The buttons.** Discard is `type="button"` and emits `discard`. Save, Save and close and Try
 * again are `type="submit"` with `name="intent"` and the values `save` and `save-close`, so the
 * form's submit event says which was pressed (`event.submitter.value`); Try again is a Save.
 * Ctrl/Cmd+S is not bound, and leaving the page with unsaved changes is the application's guard.
 *
 * **What is announced.** The root (`data-slot="save-bar"`) is always rendered, and so is the
 * polite status line (`role="status"`) inside it, empty while there is nothing to say: a live
 * region announces reliably only a change inside a region that was already there. While the bar is
 * drawn the root is a `region` named "Unsaved changes" (`saveBarLabel`). All the words come from
 * the label contract.
 *
 * The attributes you pass and `class` land on the root.
 */
const props = withDefaults(
    defineProps<{
        /** What the form is doing. */
        state: 'clean' | 'dirty' | 'saving' | 'saved' | 'error';
        /** Why saving failed, read after "Could not save:". */
        error?: string;
        /** Draws "Save and close" beside Save. */
        saveAndClose?: boolean;
        /** How long, in ms, the bar says "Saved" before it leaves. */
        savedFor?: number;
        class?: HTMLAttributes['class'];
    }>(),
    { error: undefined, saveAndClose: false, savedFor: 2000 },
);

const emit = defineEmits<{
    /** Discard was pressed. */
    discard: [];
}>();

const labels = useUiLabels();
const expired = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

function clearTimer(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
}

watch(
    () => props.state,
    (state) => {
        clearTimer();
        expired.value = false;
        if (state === 'saved') {
            timer = setTimeout(() => {
                timer = undefined;
                expired.value = true;
            }, props.savedFor);
        }
    },
    { immediate: true },
);
onBeforeUnmount(clearTimer);

const shown = computed(
    () => props.state !== 'clean' && !(props.state === 'saved' && expired.value),
);
const busy = computed(() => props.state === 'saving');
const failed = computed(() => props.state === 'error');

const status = computed(() => {
    if (!shown.value) return '';
    switch (props.state) {
        case 'dirty':
            return labels.value.saveBarLabel;
        case 'saving':
            return labels.value.saveBarSaving;
        case 'saved':
            return labels.value.saveBarSaved;
        default:
            // Without a reason the line keeps the words before the reason and drops the rest.
            return props.error
                ? formatLabel(labels.value.saveBarError, { error: props.error })
                : formatLabel(labels.value.saveBarError, { error: '' }).replace(/[\s:]+$/, '');
    }
});

const BAR =
    'border-border bg-card sticky bottom-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-b-xl border-t px-[18px] py-2.5 shadow-[0_-6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';
const STATUS = 'text-muted-foreground inline-flex items-center gap-1.5 text-[12.5px]';
const STATUS_ERROR = 'text-destructive';
const DOT = 'bg-warning size-[7px] shrink-0 rounded-full';
const TICK = 'text-success size-3.5';
const ALERT = 'size-3.5 shrink-0';
const BUTTONS = 'ms-auto flex gap-2';
</script>

<template>
    <div
        data-slot="save-bar"
        :role="shown ? 'region' : undefined"
        :aria-label="shown ? labels.saveBarLabel : undefined"
        :class="cn(shown && BAR, props.class) || undefined"
    >
        <span role="status" :class="cn(STATUS, failed && shown && STATUS_ERROR)"
            ><template v-if="shown"
                ><span v-if="state === 'dirty'" :class="DOT" aria-hidden="true" /><Spinner
                    v-else-if="busy"
                    size="sm" /><CheckIcon
                    v-else-if="state === 'saved'"
                    :class="TICK" /><CircleAlertIcon v-else :class="ALERT" /></template
            >{{ status }}</span
        >
        <span v-if="shown && state !== 'saved'" :class="BUTTONS">
            <Button
                type="button"
                variant="ghost"
                size="sm"
                :disabled="busy"
                @click="emit('discard')"
                >{{ labels.saveBarDiscard }}</Button
            >
            <Button
                v-if="saveAndClose && !failed"
                type="submit"
                name="intent"
                value="save-close"
                variant="outline"
                size="sm"
                :disabled="busy"
                >{{ labels.saveBarSaveClose }}</Button
            >
            <Button type="submit" name="intent" value="save" size="sm" :disabled="busy">{{
                failed ? labels.saveBarRetry : labels.saveBarSave
            }}</Button>
        </span>
    </div>
</template>
