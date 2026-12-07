<script setup lang="ts">
import type { FormFieldLabelVariant } from './types';
import { computed, useId, useSlots } from 'vue';
import { Label } from '../label';

/**
 * A label and its control. The root carries `data-slot="form-field"` and the label
 * `data-slot="label"`: the page-density rules in the token package address the pair by those
 * hooks, so they are part of the contract.
 *
 * The control goes in the default slot, which receives `{ id, describedBy }`. THE CONTROL MUST
 * BIND BOTH: `:id="id"` is what the label points at, and without it the label points at
 * nothing; `:aria-describedby="describedBy"` ties the control to its description, which
 * `role="alert"` only announces once. `describedBy` names the `note` while a note is
 * rendered and the error while an error shows — note first, which is reading order — and is
 * `undefined` when there is neither. A visible hint that is never announced is a hint only
 * sighted users get, which is why the note is in there and not just the error.
 *
 * The `id` prop only fixes the value the slot receives (for an external `<label for>` or a
 * test hook); it does not put the id on anything. Without it one is generated. A hint goes in
 * `note`; a validation message goes in `error`.
 */
const props = defineProps<{
    /** The label's text; it names the control. */
    label: string;
    /** The id handed to the control; generated when not given. It is not put on anything itself. */
    id?: string;
    /** A validation message under the control, announced with it as an alert. */
    error?: string;
    /**
     * `caps` is `uppercase` through CSS only, so the DOM text and the accessible name stay as
     * written.
     */
    labelVariant?: FormFieldLabelVariant;
}>();

/**
 * Typed so the contract is discoverable from the component rather than from the prose above:
 * thirteen families are wired to `{ id, describedBy }` today and twenty-eight more will be.
 */
defineSlots<{
    /** The control. It must bind `:id="id"` and `:aria-describedby="describedBy"`. */
    default: (props: { id: string; describedBy: string | undefined }) => unknown;
    /**
     * A hint under the control, announced with it: a wrapper carries an id that joins
     * `describedBy`, so the slot's own content needs no id of its own.
     */
    note?: () => unknown;
}>();

const slots = useSlots();
const generatedId = useId();
const fieldId = computed(() => props.id ?? generatedId);
const errorId = computed(() => `${fieldId.value}-error`);
const noteId = computed(() => `${fieldId.value}-note`);
const describedBy = computed(
    () =>
        [slots.note ? noteId.value : undefined, props.error ? errorId.value : undefined]
            .filter(Boolean)
            .join(' ') || undefined,
);

const CAPS_LABEL = 'text-[10.5px] font-extrabold tracking-[0.1em] text-muted-foreground uppercase';
</script>

<template>
    <div data-slot="form-field" class="grid gap-1.5">
        <Label :for="fieldId" :class="labelVariant === 'caps' ? CAPS_LABEL : undefined">{{
            label
        }}</Label>
        <slot :id="fieldId" :described-by="describedBy" />
        <!-- The wrapper exists to carry the id `describedBy` names; the slot's content stays
             whatever the caller wrote. -->
        <div v-if="$slots.note" :id="noteId"><slot name="note" /></div>
        <p v-if="error" :id="errorId" role="alert" class="text-destructive text-sm">{{ error }}</p>
    </div>
</template>
