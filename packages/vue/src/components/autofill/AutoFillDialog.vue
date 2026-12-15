<script setup lang="ts">
import { foldSearch } from '@noix-dev/brix-core';
import { type ComponentPublicInstance, computed, mergeProps, ref, useAttrs, watch } from 'vue';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { Dialog } from '../dialog';
import { withoutDiscard } from '../dialog/discardAttrs';
import { Input } from '../input';
import type { AutoFillDialogHandle } from './handle';
import type { DialogPassThrough } from '../../lib/passThrough';

/**
 * The one dialog behind every "take over" button: a searchable list of entries the person
 * picks from.
 *
 * It holds the search and the ticks and knows nothing about where the entries come from or what
 * becomes of them. A single dialog hands back the clicked label and asks to close; a multiple one
 * hands back the ticked labels on confirm and leaves the closing to the caller, so a refusal can
 * keep it open with the rest still ticked.
 *
 * Every string comes in as a prop, so an app that translates passes its own. The default slot
 * replaces the list and the buttons (an edit view in the same dialog); `header-action` sits beside
 * the hint, `extra` between the search and the list, and `entry` (scoped: `label`, `value`) beside
 * each ticked entry of a multiple dialog.
 *
 * A DOUBLE PRESS. A press of an entry (single mode), of confirm or of Cancel that reports shuts out
 * the next one for 500 ms (`CONFIRM_GUARD_MS`), or until the dialog closes or is opened again,
 * whichever comes first. Two presses in one tick are one report because `busy` is the caller's and
 * cannot lock the buttons between them (Vue draws on the next flush), and a real double click is
 * one report whatever the parent draws in between: a redraw does not end the window. Cancel is held
 * too, since two presses asked to close twice (probed). A press that reports nothing (confirm with
 * nothing ticked, or while `busy`) opens no window. After the window a press reports again, so the
 * buttons are never dead; anything that has to hold longer is the caller's `busy`.
 *
 * @slot default - - Replaces the list and the buttons (an edit view in the same dialog).
 * @slot header-action - - Beside the hint.
 * @slot extra - - Between the search and the list, in a multiple dialog.
 * @slot entry { label: string; value: string } - Beside each ticked entry of a multiple dialog,
 * outside its label.
 */
const props = defineProps<
    {
        /** Whether the dialog is open. */
        open: boolean;
        /** The dialog's title. */
        title: string;
        /** A line of help under the title, read out as the dialog's description. */
        hint?: string;
        /** The entries to pick from, each a stable `value` and the `label` shown and handed back. */
        entries: { value: string; label: string }[];
        /**
         * Ticks several entries and hands them back on confirm; without it a press on an entry picks it
         * and asks to close.
         */
        multiple?: boolean;
        /** Labels that are taken already; compared trimmed and case-insensitively. */
        disabledLabels?: string[];
        /** How many more may be ticked; unset is no limit. */
        limitLeft?: number;
        /**
         * The caller is saving: Confirm, Cancel and the entries are disabled in both modes, and a
         * request to close is refused.
         */
        busy?: boolean;
        /** The caller's own reason the ticked set cannot be taken over yet (a rating still to give). */
        confirmDisabled?: boolean;
        /** A message shown under the list, announced as an alert. */
        error?: string | null;
        /** The search field's placeholder and accessible name. */
        searchPlaceholder: string;
        /** The text of the Cancel button. */
        cancelLabel: string;
        /** The text of the confirm button, given the number of ticked entries. */
        confirmLabel: (count: number) => string;
        /** The tag shown beside an entry that is taken already. */
        alreadyLabel: string;
        /** Shown in place of the list when no entry matches the search. */
        emptyLabel: string;
        /** The close button's accessible name; unset keeps the Dialog's own default. */
        closeLabel?: string;
    } & /* @vue-ignore */ Omit<DialogPassThrough, 'title' | 'onCloseAutoFocus'>
>();
const emit = defineEmits<{
    /**
     * Every request to open or close: a pick, Cancel, the X, Escape and a press outside ask for
     * `false`.
     */
    (e: 'update:open', value: boolean): void;
    /** A single dialog: the clicked entry's label. Followed by `update:open` with `false`. */
    (e: 'pick', label: string): void;
    /** A multiple dialog: the ticked labels in the list's order. The caller closes it. */
    (e: 'confirm', labels: string[]): void;
    /** Forwarded from the Dialog: the caller returns the focus to the button it opened from. */
    (e: 'closeAutoFocus', event: Event): void;
}>();

const search = ref('');
/** The values the person ticked. What counts is `chosen`: a tick on a taken entry does not. */
const ticked = ref<string[]>([]);
const searchField = ref<ComponentPublicInstance | null>(null);

/**
 * A label as an identity: trimmed, in any case. Not folded, because `Muller` beside `Müller` is a
 * different value a person may mean, so a taken label disables only its own spelling.
 */
function normalize(text: string): string {
    return text.trim().toLowerCase();
}

/** A label or a term as the search compares it: trimmed, in any case, with or without accents. */
function searchKey(text: string): string {
    return foldSearch(text.trim());
}

const taken = computed(() => new Set((props.disabledLabels ?? []).map(normalize)));
function isTaken(label: string): boolean {
    return taken.value.has(normalize(label));
}

const shown = computed(() => {
    const needle = searchKey(search.value);
    return props.entries.filter((e) => needle === '' || searchKey(e.label).includes(needle));
});

/** In the list's order, without entries that are gone or have been taken meanwhile. */
const chosen = computed(() =>
    props.entries
        .filter((e) => ticked.value.includes(e.value) && !isTaken(e.label))
        .map((e) => e.value),
);
const full = computed(
    () => props.limitLeft !== undefined && chosen.value.length >= props.limitLeft,
);

function isOff(entry: { value: string; label: string }): boolean {
    if (isTaken(entry.label)) {
        return true;
    }
    return props.multiple === true && full.value && !chosen.value.includes(entry.value);
}

function toggle(value: string, on: boolean): void {
    ticked.value = on ? [...chosen.value, value] : chosen.value.filter((v) => v !== value);
}

/** A close (X, Escape, outside click) is refused while a save runs: its failure report must land. */
function requestOpen(value: boolean): void {
    if (!value && props.busy) {
        return;
    }
    emit('update:open', value);
}

const guard = createConfirmGuard();

function cancel(): void {
    if (guard.take()) {
        emit('update:open', false);
    }
}

function pick(label: string): void {
    if (!guard.take()) {
        return;
    }
    emit('pick', label);
    emit('update:open', false);
}

function confirm(): void {
    if (chosen.value.length === 0 || props.busy || props.confirmDisabled || !guard.take()) {
        return;
    }
    emit(
        'confirm',
        props.entries.filter((e) => chosen.value.includes(e.value)).map((e) => e.label),
    );
}

/** Ticks exactly these labels: the caller narrows a retry down to what was not taken over. */
function setTicked(labels: string[]): void {
    const wanted = new Set(labels.map(normalize));
    ticked.value = props.entries.filter((e) => wanted.has(normalize(e.label))).map((e) => e.value);
}
// Typed by `AutoFillDialogHandle`, which the React port restates. `parity:check` holds the two
// packages to the same exported name and does not compare its members, so they can drift.
defineExpose<AutoFillDialogHandle>({ setTicked });

watch(
    () => props.open,
    (isOpen) => {
        guard.release();
        if (isOpen) {
            search.value = '';
            ticked.value = [];
        }
    },
    { immediate: true },
);

/** Typing is what one does here first: the search gets the focus, not the close X. */
function focusSearch(event: Event): void {
    const field = searchField.value?.$el as HTMLElement | undefined;
    if (field) {
        event.preventDefault();
        field.focus();
    }
}
// The plain dialog's discard question is not this family's: `withoutDiscard` keeps
// `confirm-discard` and a `discard` listener off the inner `Dialog`, and every other attribute
// reaches it as it did when it fell through.
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
// The family's own listeners are merged ahead of the consumer's attributes, so a consumer's
// listener for the same event runs after the family's own, as it did when it fell through.
const dialogBindings = (): Record<string, unknown> =>
    mergeProps(
        {
            'onUpdate:open': requestOpen,
            onOpenAutoFocus: focusSearch,
            onCloseAutoFocus: (e: Event) => emit('closeAutoFocus', e),
        },
        withoutDiscard(attrs),
    );
</script>

<template>
    <Dialog
        :open="props.open"
        :title="props.title"
        :description="props.hint"
        :close-label="props.closeLabel"
        size="md"
        v-bind="dialogBindings()"
    >
        <div class="flex flex-col gap-2.5">
            <div v-if="props.hint || $slots['header-action']" class="flex items-start gap-3">
                <!-- The Dialog reads the hint out as its description: the visible one stays silent. -->
                <p
                    v-if="props.hint"
                    data-testid="autofill-hint"
                    aria-hidden="true"
                    class="text-xs text-muted-foreground"
                >
                    {{ props.hint }}
                </p>
                <div v-if="$slots['header-action']" class="ml-auto shrink-0">
                    <slot name="header-action" />
                </div>
            </div>

            <slot v-if="$slots.default" />
            <template v-else>
                <Input
                    ref="searchField"
                    v-model="search"
                    data-testid="autofill-search"
                    :placeholder="props.searchPlaceholder"
                    :aria-label="props.searchPlaceholder"
                    autocomplete="off"
                />
                <slot v-if="props.multiple" name="extra" />

                <div class="flex max-h-[45vh] flex-col gap-0.5 overflow-y-auto">
                    <p
                        v-if="shown.length === 0"
                        data-testid="autofill-empty"
                        class="px-2 py-1.5 text-xs text-muted-foreground"
                    >
                        {{ props.emptyLabel }}
                    </p>
                    <template v-for="e in shown" :key="e.value">
                        <!-- The entry slot sits outside the label: a click on its control
                             (a rating) must not toggle the tick. -->
                        <div
                            v-if="props.multiple"
                            class="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] hover:bg-muted"
                            :class="isOff(e) && 'text-muted-foreground'"
                        >
                            <label class="flex flex-1 items-center gap-2">
                                <Checkbox
                                    :data-testid="`autofill-entry-${e.value}`"
                                    :model-value="chosen.includes(e.value)"
                                    :disabled="isOff(e) || props.busy"
                                    @update:model-value="(on: boolean) => toggle(e.value, on)"
                                />
                                <span>{{ e.label }}</span>
                                <span v-if="isTaken(e.label)" class="text-[11px]">{{
                                    props.alreadyLabel
                                }}</span>
                            </label>
                            <slot
                                v-if="chosen.includes(e.value)"
                                name="entry"
                                :label="e.label"
                                :value="e.value"
                            />
                        </div>
                        <button
                            v-else
                            type="button"
                            :data-testid="`autofill-entry-${e.value}`"
                            :disabled="isTaken(e.label) || props.busy"
                            class="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                            @click="pick(e.label)"
                        >
                            <span>{{ e.label }}</span>
                            <span v-if="isTaken(e.label)" class="text-[11px]">{{
                                props.alreadyLabel
                            }}</span>
                        </button>
                    </template>
                </div>

                <p
                    v-if="props.error"
                    role="alert"
                    data-testid="autofill-error"
                    class="text-xs text-destructive"
                >
                    {{ props.error }}
                </p>
            </template>
        </div>

        <template v-if="props.multiple && !$slots.default" #footer>
            <Button
                type="button"
                variant="outline"
                data-testid="autofill-cancel"
                :disabled="props.busy"
                @click="cancel"
            >
                {{ props.cancelLabel }}
            </Button>
            <Button
                type="button"
                data-testid="autofill-confirm"
                :disabled="chosen.length === 0 || props.busy || props.confirmDisabled"
                @click="confirm"
            >
                {{ props.confirmLabel(chosen.length) }}
            </Button>
        </template>
    </Dialog>
</template>
