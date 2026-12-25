<script setup lang="ts">
import {
    ADDRESS_FIELD_LABELS,
    addressPart,
    addressParts,
    isEmptyAddress,
    joinAddress,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { AddressFieldPart, PostalAddress } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, ref, useId, watch } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { PenLineIcon } from '../icon';
import { Input } from '../input';
import { Label } from '../label';
import { Textarea } from '../textarea';

/**
 * A postal address as one field. READING IS THE NORMAL STATE: the address is drawn as lines in
 * a summary box with one button, and the parts are edited in brix's own `Dialog`, which brings
 * the focus trap, the dismiss behaviour and the close button. Six inputs sitting open in a form
 * are six inputs of noise for a value that changes once a year.
 *
 * THE MODEL is a `PostalAddress` (five strings) or `null`. Saving emits one value: every part a
 * string, trimmed, `''` for a part that was cleared, or `null` when nothing is left in any of
 * them. It is the field's own shape and
 * only that: a design system cannot know a consumer's request body, so a host that writes
 * `house_number` maps it itself, once, where it builds the request.
 *
 * THE SUMMARY. `summary` is the address as the consumer already rendered it, one line per line
 * of text, for a server that formats addresses and wants the field and its other renderings to
 * agree. When it is given it is what is read, even where it disagrees with the parts, because
 * the consumer is the one who knows. It is not trusted past an edit: once a person saves, it
 * describes the old address, so the field reads the parts again until the consumer hands in a
 * new `summary`. Without a summary (or with one that is only whitespace) the parts are joined
 * locally: street and number, postcode and city, country, a missing part leaving no gap.
 *
 * A VALUE THE FIELD WOULD NOT ITSELF HAVE PRODUCED is read as far as it goes and left alone
 * until a person acts. Parts missing or not strings read as empty; an address with nothing in
 * it reads as no address, and so does `null`. Nothing is rewritten on mount. Saving an address
 * that came out the same as it went in emits nothing, so opening the dialog and pressing Save
 * does not make a form dirty or turn a partial stored value into a whole one; once a part
 * changes, the whole value is emitted. Clearing every part emits `null`, so a stored address
 * can be removed. A `summary` with no parts behind it is shown and offers Edit, the dialog
 * opening on empty parts.
 *
 * AN EXTRA LINE. `withAddition` adds a sixth part, `addition`, for a care-of name or where to find
 * the door: a two-row `Textarea` across the dialog's grid after the street and number, whose
 * lines follow the street line in the summary, and which `fieldErrors` may name. Enter in it
 * starts a new line and does not save. With it, a save emits six keys (`addition` `''` when
 * empty); without it, today's five, and an `addition` a stored value carries is dropped on save
 * as any other extra key is.
 *
 * A DEFAULT COUNTRY. `defaultCountry` fills an empty country when the dialog opens. A draft that
 * differs from the stored value only by that prefilled country is unchanged and emits nothing,
 * and an address with nothing in it but that country (both trimmed) is no address: it reads as
 * empty, offers Add, and saves as `null`. Nothing is rewritten on mount.
 * With `withAddition`, an address holding only its addition beside that country is summarised as
 * the addition alone, as a formatter renders it; no formatter hook is offered.
 *
 * THE GLYPH on the edit button is the `edit-icon` slot (ADR 0013).
 *
 * THE COUNTRY is a text input on purpose. A country list is locale-dependent consumer data running
 * to a couple of hundred entries, which a design system should neither own nor ship in everyone's
 * bundle; a consumer who wants a picker builds it from their own list.
 *
 * ERRORS. `fieldErrors` is keyed by part and each message sits beside its own input in the
 * dialog. Saving closes the dialog before a host can validate, so by the time a rejection comes
 * back the red input is behind a dialog nobody has reason to reopen: while the dialog is closed
 * the rejected parts are summarised under the field, by the label the input carries, and `error`
 * (the address as a whole) stands with them. While the dialog is open the parts are beside their
 * inputs and `error` is shown in the dialog, so each message is said once.
 *
 * THE FIELD OWNS NO ERROR STATE, so after a save the closed field keeps showing the previous value's
 * `fieldErrors` and `error` until the consumer clears them (and cancelling the dialog brings
 * them back, correctly): clear both when you receive a new value.
 *
 * A DOUBLE PRESS on Save, or two Enter presses in one tick, hands the value back once: a Save that
 * hands a value back shuts out the next one for 500 ms (`CONFIRM_GUARD_MS`), or until the dialog
 * is opened again, whichever comes first. The dialog is closed on the next flush, so the second
 * press of a tick still meets a Save. A Save that hands nothing back (the value came out as it
 * went in) opens no window. After the window a press reports again.
 *
 * `disabled` opens nothing; a dialog that is open when it turns on closes without handing
 * anything back. The wording is the labels contract's (`addressField*`, with `cancel` for the
 * dialog's other button), and `labels` overrides it member by member. `labels` has no `cancel`: the dialog's Cancel is the
 * contract's own `cancel`, so it changes only through a provided contract, not through this prop.
 *
 * Attributes land on the outer element. The inputs are `Input` and carry the `input` slot; the
 * parts sit in `FormField`, so a page's density settings reach them as they reach every field.
 *
 * @slot edit-icon - - The glyph on the edit button, in place of the package's pen.
 */
defineOptions({ inheritAttrs: true });

interface AddressFieldLabels {
    addressFieldTitle: string;
    addressFieldEmpty: string;
    addressFieldEdit: string;
    addressFieldAdd: string;
    addressFieldStreet: string;
    addressFieldHouseNumber: string;
    addressFieldPostalCode: string;
    addressFieldCity: string;
    addressFieldCountry: string;
    addressFieldSave: string;
    addressFieldAddition: string;
}

const props = withDefaults(
    defineProps<
        {
            /** The address, or `null` for none. */
            modelValue?: PostalAddress | null;
            /** The address as the consumer rendered it, one line per line of text. It wins while given. */
            summary?: string | null;
            /**
             * Disables the edit button; a dialog that is open when this turns on closes without saving.
             */
            disabled?: boolean;
            /** The refusal of the address as a whole. */
            error?: string;
            /** The refusal of single parts, each shown beside its own input. */
            fieldErrors?: Partial<Record<AddressFieldPart, string>>;
            /**
             * Adds the extra line (`addition`): a textarea in the dialog, its lines in the summary, a
             * sixth key in what is saved. Off by default.
             */
            withAddition?: boolean;
            /**
             * The country an empty country starts on when the dialog opens. An address holding only
             * this country is read and saved as no address.
             */
            defaultCountry?: string;
            /** The field's heading and its dialog's title; the contract's `addressFieldTitle` when not given. */
            label?: string;
            /** Overrides the contract's wording member by member; the rest keep the contract's. */
            labels?: Partial<AddressFieldLabels>;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        modelValue: null,
        summary: undefined,
        disabled: false,
        error: undefined,
        fieldErrors: undefined,
        withAddition: false,
        defaultCountry: undefined,
        label: undefined,
        labels: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /**
     * The one report: the saved address, every part a trimmed string and `''` for one that was
     * cleared, or `null` when nothing is left in any part.
     */
    (e: 'update:modelValue', value: PostalAddress | null): void;
}>();

const contract = useFamilyLabels(ADDRESS_FIELD_LABELS);

const text = computed<AddressFieldLabels>(() => ({
    addressFieldTitle: contract.value.addressFieldTitle,
    addressFieldEmpty: contract.value.addressFieldEmpty,
    addressFieldEdit: contract.value.addressFieldEdit,
    addressFieldAdd: contract.value.addressFieldAdd,
    addressFieldStreet: contract.value.addressFieldStreet,
    addressFieldHouseNumber: contract.value.addressFieldHouseNumber,
    addressFieldPostalCode: contract.value.addressFieldPostalCode,
    addressFieldCity: contract.value.addressFieldCity,
    addressFieldCountry: contract.value.addressFieldCountry,
    addressFieldSave: contract.value.addressFieldSave,
    addressFieldAddition: contract.value.addressFieldAddition,
    // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
    ...Object.fromEntries(Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined)),
}));

const heading = computed(() => props.label ?? text.value.addressFieldTitle);
const headingId = useId();

/**
 * One row per part: its label, the grid span the approved layout gives it, and where it lives in
 * the contract. Six columns, so a row sets its own proportions: a street name is long and a
 * house number short, a postcode is five digits and a town name is not. The first draft had the
 * postcode in the wide cell and the town in the narrow one, which is backwards, and the owner
 * swapped them: 4 + 2, then 2 + 4, then the country across. `AddressField.test.ts` asserts the
 * span each part carries, since a proportion nobody asserts is one that regresses.
 */
const GRID: Record<AddressFieldPart, { span: string; label: keyof AddressFieldLabels }> = {
    street: { span: 'col-span-4', label: 'addressFieldStreet' },
    houseNumber: { span: 'col-span-2', label: 'addressFieldHouseNumber' },
    addition: { span: 'col-span-full', label: 'addressFieldAddition' },
    postalCode: { span: 'col-span-2', label: 'addressFieldPostalCode' },
    city: { span: 'col-span-4', label: 'addressFieldCity' },
    country: { span: 'col-span-full', label: 'addressFieldCountry' },
};

/** The parts this field edits: the five, and the extra line with `withAddition`. */
const parts = computed(() => addressParts({ addition: props.withAddition }));
const options = computed(() => ({ addition: props.withAddition }));
const fallbackCountry = computed(() => props.defaultCountry?.trim() ?? '');

/**
 * Whether an address is no address: nothing in any part this field edits, a country equal to
 * `defaultCountry` not counting as something.
 */
function isEmpty(value: Partial<PostalAddress> | null | undefined): boolean {
    const country = addressPart(value, 'country');
    const counted =
        fallbackCountry.value !== '' && country === fallbackCountry.value
            ? { ...value, country: '' }
            : value;
    return isEmptyAddress(counted, options.value);
}

// --- Reading. ---

/**
 * The summary of a stored address. An address that holds only its addition, beside a country equal
 * to `defaultCountry`, reads as the addition alone: the country is the default's, not the
 * person's, and a formatter renders such an address without it.
 */
function summaryLines(value: Partial<PostalAddress> | null | undefined): string[] {
    const onlyAddition = props.withAddition && isEmpty({ ...value, addition: '' });
    return joinAddress(onlyAddition ? { ...value, country: '' } : value, options.value);
}

/** True once a person has saved an address and the consumer has not yet sent a summary for it. */
const summaryOutdated = ref(false);
watch(
    () => props.summary,
    () => {
        summaryOutdated.value = false;
    },
);

const lines = computed<string[]>(() => {
    const given = summaryOutdated.value ? '' : (props.summary ?? '');
    const fromSummary = given
        .split('\n')
        // The trim also takes the carriage return off a CRLF break.
        .map((line) => line.trim())
        .filter((line) => line !== '');
    if (fromSummary.length > 0) {
        return fromSummary;
    }
    return isEmpty(props.modelValue) ? [] : summaryLines(props.modelValue);
});
const hasAddress = computed(() => lines.value.length > 0);

const buttonText = computed(() =>
    hasAddress.value ? text.value.addressFieldEdit : text.value.addressFieldAdd,
);

// --- Errors. ---

const partErrors = computed(() =>
    parts.value
        .map((name) => ({
            name,
            label: text.value[GRID[name].label],
            message: props.fieldErrors?.[name],
        }))
        .filter((entry): entry is typeof entry & { message: string } => !!entry.message),
);

// --- The dialog. ---

const open = ref(false);
const draft = ref<Record<AddressFieldPart, string>>(blankDraft());
const editButton = ref<InstanceType<typeof Button> | null>(null);

function blankDraft(): Record<AddressFieldPart, string> {
    return { street: '', houseNumber: '', addition: '', postalCode: '', city: '', country: '' };
}

function seed(): Record<AddressFieldPart, string> {
    const seeded = blankDraft();
    for (const name of parts.value) {
        const raw: unknown = props.modelValue?.[name];
        seeded[name] = typeof raw === 'string' ? raw : '';
    }
    if (seeded.country.trim() === '' && props.defaultCountry !== undefined) {
        seeded.country = props.defaultCountry;
    }
    return seeded;
}

/**
 * The window a Save that handed a value back opens. A timestamp, not state: the dialog closes on
 * the next flush, so a second press in the same tick must read it at once.
 */
const guard = createConfirmGuard();

function openDialog(): void {
    if (props.disabled) {
        return;
    }
    draft.value = seed();
    guard.release();
    open.value = true;
}

watch(
    () => props.disabled,
    (disabled) => {
        if (disabled) {
            open.value = false;
        }
    },
);

/** A stored part as the dialog would have shown it: an empty country reads as the default. */
function storedPart(name: AddressFieldPart): string {
    const stored = addressPart(props.modelValue, name);
    return name === 'country' && stored === '' ? fallbackCountry.value : stored;
}

function save(): void {
    // Only the parts this field edits, so the five keys stay five without `withAddition`.
    const next = Object.fromEntries(
        parts.value.map((name) => [name, draft.value[name].trim()]),
    ) as unknown as PostalAddress;
    const unchanged = isEmpty(next)
        ? isEmpty(props.modelValue)
        : parts.value.every((name) => storedPart(name) === addressPart(next, name));
    if (unchanged) {
        open.value = false;
        return;
    }
    if (!guard.take()) {
        return;
    }
    open.value = false;
    summaryOutdated.value = true;
    emit('update:modelValue', isEmpty(next) ? null : next);
}

function onEnter(event: KeyboardEvent): void {
    // Enter that confirms an input-method choice is not a request to save.
    if (!event.isComposing) {
        event.preventDefault();
        save();
    }
}

/**
 * The dialog has no trigger of its own for reka to return the focus to, so it would fall to
 * the page; it goes back to the button that opened it. (Reka itself cancels its own return when
 * it has no trigger, so there is nothing to prevent here.)
 */
function returnFocus(): void {
    (editButton.value?.$el as HTMLElement | undefined)?.focus();
}
</script>

<template>
    <div :class="cn('grid gap-1.5', props.class)">
        <Label :id="headingId" as="span">{{ heading }}</Label>
        <!-- The lines are a group named by the heading, so a screen reader announces them as the
             address and not as loose text. -->
        <div
            role="group"
            :aria-labelledby="headingId"
            class="border-border bg-background flex items-start gap-3 rounded-lg border p-3"
        >
            <div class="min-w-0 text-sm leading-snug">
                <template v-if="hasAddress">
                    <p v-for="(line, index) in lines" :key="index" data-testid="address-line">
                        {{ line }}
                    </p>
                </template>
                <p v-else class="text-muted-foreground">{{ text.addressFieldEmpty }}</p>
            </div>
            <Button
                ref="editButton"
                type="button"
                variant="outline"
                size="sm"
                class="ml-auto"
                data-testid="address-edit"
                :disabled="disabled"
                :aria-label="`${buttonText}, ${heading}`"
                @click="openDialog"
            >
                <slot name="edit-icon"><PenLineIcon /></slot>
                {{ buttonText }}
            </Button>
        </div>
        <!-- One alert for the whole refusal. It leaves while the dialog is open, where the same
             messages stand beside their inputs. -->
        <div
            v-if="!open && (error || partErrors.length > 0)"
            role="alert"
            class="text-destructive grid gap-0.5 text-sm"
        >
            <p v-if="error">{{ error }}</p>
            <p v-for="entry in partErrors" :key="entry.name">
                {{ entry.label }}: {{ entry.message }}
            </p>
        </div>

        <Dialog v-model:open="open" :title="heading" size="md" @close-auto-focus="returnFocus">
            <p v-if="error" role="alert" class="text-destructive mb-3 text-sm">{{ error }}</p>
            <div class="grid grid-cols-6 gap-3">
                <FormField
                    v-for="name in parts"
                    :key="name"
                    :label="text[GRID[name].label]"
                    :error="fieldErrors?.[name]"
                    :data-part="name"
                    :class="GRID[name].span"
                >
                    <template #default="{ id, describedBy }">
                        <!-- Enter in the extra line is the textarea's own: a new line, not a save. -->
                        <Textarea
                            v-if="name === 'addition'"
                            :id="id"
                            :rows="2"
                            :model-value="draft[name]"
                            :aria-describedby="describedBy"
                            :aria-invalid="fieldErrors?.[name] ? 'true' : undefined"
                            @update:model-value="draft[name] = String($event)"
                        />
                        <Input
                            v-else
                            :id="id"
                            :model-value="draft[name]"
                            :aria-describedby="describedBy"
                            :aria-invalid="fieldErrors?.[name] ? 'true' : undefined"
                            @update:model-value="draft[name] = String($event)"
                            @keydown.enter="onEnter"
                        />
                    </template>
                </FormField>
            </div>
            <template #footer>
                <Button type="button" variant="outline" @click="open = false">
                    {{ contract.cancel }}
                </Button>
                <Button type="button" @click="save">{{ text.addressFieldSave }}</Button>
            </template>
        </Dialog>
    </div>
</template>
