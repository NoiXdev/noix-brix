<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { formatLabel, SAVE_BAR_LABELS } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, onBeforeUpdate, onUpdated, ref, watch } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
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
 * - `saving` draws a spinner and "Saving…"; Discard is disabled and the submits are busy
 *   (`Button`'s `loading`: full strength, `aria-busy`, presses ignored), so the one pressed keeps
 *   the focus.
 * - `saved` draws "Saved" for `savedFor` ms (2000), then the bar leaves until the state changes
 *   again; any change of state clears that timer.
 * - `error` keeps the changes and says "Could not save: {error}", with Discard and Try again.
 *
 * **The buttons.** Discard is `type="button"` and emits `discard`. Save and Try again are
 * `type="submit"` with `name="intent"` and the value `save`, and Save is the form's first submit
 * button, so **Enter in a field presses Save**, never "Save and close". "Save and close" is drawn
 * between them as `type="button"` and asks the form to submit (`requestSubmit`) with a hidden
 * submit button of the value `save-close` as the submitter, so the form's submit event says which
 * was pressed (`event.submitter.value`) and the tab order is the drawn order. Outside a `<form>`
 * the submits do nothing. Ctrl/Cmd+S is not bound, and leaving the page with unsaved changes is
 * the application's guard.
 *
 * **Focus.** Nothing is focused when the bar appears. When the button that holds the focus leaves,
 * the bar keeps the focus where it can: after a failed save on Try again ("Save and close" is not
 * drawn on error), and otherwise (Saved draws no button) on the bar's root (`tabindex="-1"`). **It
 * never moves the focus onto an element that draws no box**: before it focuses, the root and the
 * element it picks must each have a client rect and a height above zero. While the bar draws
 * nothing its root still holds the empty status line, which keeps about one line of height, so it
 * is focused as before. A root you collapse while clean (no height and `overflow-hidden`, so the
 * status line is there before it speaks) is not focused, and nor is anything inside it. When the
 * bar cannot keep the focus it emits `focus-lost`, once and with no argument. It looks only when it
 * renders: when the leaving button leaves the focus nowhere a box can show, and when the root holds
 * the focus and has lost its box by the time the bar next renders; then the focus stays on the
 * root. The bar moves the focus nowhere else itself, so put it where your page wants it. While the
 * root draws a box the focus behaves as above and nothing is emitted.
 *
 * **What is announced.** The root (`data-slot="save-bar"`) is always rendered, and so is the
 * polite status line (`role="status"`) inside it, empty while there is nothing to say: a live
 * region announces reliably only a change inside a region that was already there. While the bar is
 * drawn the root is a `region` named "Unsaved changes" (`saveBarLabel`), and "Saved"
 * (`saveBarSaved`) while it says so, so a focus left on the root hears the state it is in; an
 * `aria-label` you pass replaces that name in every state, which a page with several cards wants.
 * All the words come from the label contract.
 *
 * **Docking.** The bar is `sticky` at the bottom, so it can cover a field the keyboard moves to at
 * the fold: give the scroll container a `scroll-padding-bottom` of the bar's height (about 56px)
 * so the browser scrolls a focused field clear of it. The bar pads its foot by
 * `env(safe-area-inset-bottom)`, which a page reaches only with `viewport-fit=cover`.
 *
 * The attributes you pass and `class` land on the root.
 */
const props = withDefaults(
    defineProps<
        {
            /** What the form is doing. */
            state: 'clean' | 'dirty' | 'saving' | 'saved' | 'error';
            /** Why saving failed, read after "Could not save:". */
            error?: string;
            /** Draws "Save and close" beside Save. */
            saveAndClose?: boolean;
            /** How long, in ms, the bar says "Saved" before it leaves. */
            savedFor?: number;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { error: undefined, saveAndClose: false, savedFor: 2000 },
);

const emit = defineEmits<{
    /** Discard was pressed. */
    discard: [];
    /**
     * The bar could not keep the focus: the root, or the element it would focus, draws no box.
     * Emitted once, with no argument; move the focus to a place of your own.
     */
    'focus-lost': [];
}>();

const root = ref<HTMLElement | null>(null);
const closeSubmitter = ref<HTMLButtonElement | null>(null);

/** "Save and close" submits the form with the hidden submitter, so Save stays the default. */
function saveAndCloseNow(): void {
    const submitter = closeSubmitter.value;
    submitter?.form?.requestSubmit(submitter);
}

/** Whether `element` draws a box: a client rect and a height above zero. */
function drawsBox(element: HTMLElement): boolean {
    return element.getClientRects().length > 0 && element.getBoundingClientRect().height > 0;
}

// When the focused button leaves, the focus stays in the bar: on Try again after a failure
// ("Save and close" is not drawn then), otherwise on the bar's root (Saved draws no button). It
// never goes onto an element that draws no box; the bar says `focus-lost` instead, once.
let hadFocus = false;
let reported = false;
onBeforeUpdate(() => {
    hadFocus = root.value?.contains(document.activeElement) ?? false;
});
onUpdated(() => {
    const element = root.value;
    if (!hadFocus || !element) {
        reported = false;
        return;
    }
    const active = document.activeElement;
    if (active !== element && element.contains(active)) {
        reported = false;
        return;
    }
    if (active === element) {
        // The root holds the focus: it stays while the root has a box, and is reported once if not.
        if (drawsBox(element)) reported = false;
        else if (!reported) {
            reported = true;
            emit('focus-lost');
        }
        return;
    }
    const retry =
        props.state === 'error'
            ? element.querySelector<HTMLButtonElement>('button[type="submit"][value="save"]')
            : null;
    const target = retry ?? element;
    // The root is checked as well as the target: a root with no height clips what is inside it.
    if (drawsBox(element) && drawsBox(target)) {
        reported = false;
        target.focus({ preventScroll: true });
        return;
    }
    // The focus is on the page now and the bar no longer holds it: nothing is left to latch.
    reported = false;
    emit('focus-lost');
});

const labels = useFamilyLabels(SAVE_BAR_LABELS);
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
        // Not on a server: it never unmounts there, so the timer would outlive the render. The
        // client arms it in its own setup, as it always did, so its timing does not move.
        if (state === 'saved' && typeof document !== 'undefined') {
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
    'border-border bg-card sticky bottom-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-b-xl border-t px-[18px] pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] outline-none shadow-[0_-6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';
const STATUS = 'text-muted-foreground inline-flex items-center gap-1.5 text-[12.5px]';
const STATUS_ERROR = 'text-destructive';
const DOT = 'bg-warning size-[7px] shrink-0 rounded-full';
const TICK = 'text-success size-3.5';
const ALERT = 'size-3.5 shrink-0';
const BUTTONS = 'ms-auto flex flex-wrap justify-end gap-2';
</script>

<template>
    <div
        ref="root"
        data-slot="save-bar"
        tabindex="-1"
        :role="shown ? 'region' : undefined"
        :aria-label="
            shown ? (state === 'saved' ? labels.saveBarSaved : labels.saveBarLabel) : undefined
        "
        :class="cn(shown && BAR, props.class) || undefined"
    >
        <span
            data-slot="save-bar-status"
            role="status"
            :class="cn(STATUS, failed && shown && STATUS_ERROR)"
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
                type="button"
                variant="outline"
                size="sm"
                :loading="busy"
                @click="saveAndCloseNow"
                >{{ labels.saveBarSaveClose }}</Button
            >
            <Button type="submit" name="intent" value="save" size="sm" :loading="busy">{{
                failed ? labels.saveBarRetry : labels.saveBarSave
            }}</Button>
            <button
                v-if="saveAndClose && !failed"
                ref="closeSubmitter"
                type="submit"
                name="intent"
                value="save-close"
                hidden
                tabindex="-1"
                aria-hidden="true"
            />
        </span>
    </div>
</template>
