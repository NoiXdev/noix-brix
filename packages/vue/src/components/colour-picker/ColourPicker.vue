<script setup lang="ts">
import { COLOUR_PICKER_LABELS, normaliseHex, resolvePalette, spellHex } from '@noix-dev/brix-core';
import type { ColourSwatch, HexCase } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, nextTick, ref, useAttrs, useId, useTemplateRef, watch, watchEffect } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { ChevronDownIcon, ChevronUpIcon, XIcon } from '../icon';
import {
    injectFormField,
    provideNoFormField,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
import { Label } from '../label';
import { PopoverPanel } from '../popover-panel';
import type { PlainButtonPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * A colour field: a round swatch and the hex beside it, and a panel of fifty swatches, a
 * disclosure for typing a hex of one's own, and an entry for no colour at all. The model is
 * `'#RRGGBB'` and `''` for none. It replaces the native colour input, which cannot be empty:
 * it always holds a colour, so "no colour chosen" and "black" are the same value there, and a
 * form that must tell them apart has no way to. Here empty is a real value and the field says
 * so ("No colour", dashed swatch), and it is not black.
 *
 * THE PANEL is the `PopoverPanel` shell, named by its trigger. The trigger is the whole field,
 * and its own `aria-label` composes the action with the field's label ("Choose a colour,
 * Category colour"), so two pickers on one form open panels that are announced differently. It
 * is the trigger's own `aria-label`, not an `aria-labelledby` pointing at the label: the panel
 * reaches the trigger by `aria-labelledby`, and a name computed through one reference ignores
 * the second. The value the field shows is attached to the trigger as its description.
 *
 * KEYBOARD. The grid is ONE tab stop: the listbox itself takes focus when the panel opens and
 * names the active swatch with `aria-activedescendant`, and no swatch is focusable. Fifty tab
 * stops would be fifty presses to get past the field, and a roving tabindex would still put
 * focus on one of fifty buttons; the listbox owns focus, the swatches are only options.
 * Arrows move one swatch (Left and Right) or one row (Up and Down), Home and End go to the
 * ends, and Enter or Space picks the active one. Moving picks nothing.
 *
 * A COLOUR THE PALETTE DOES NOT HOLD (typed by someone, or stored by an older version) is shown
 * as chosen, through the custom row: the row is open when the panel is, and its field carries
 * the hex. No swatch is marked, because none is it. A stored colour is compared in its
 * normalised form, so `#0d4f4f` marks the same swatch as `#0D4F4F`.
 *
 * THE CUSTOM ROW commits on Enter, and only on Enter: `#abc` is a whole colour on the way to
 * `#abcdef`, so committing as typed would change the model under the fingers, and leaving the
 * field commits nothing either, because a blur is not a decision (a click on blank space in the
 * panel, or on a button in a browser that does not focus buttons, blurs it with the panel still
 * open). The draft lives as long as the panel is open and nothing that happens meanwhile touches
 * it; closing the panel any other way (Escape, a click outside) discards it, and the next
 * opening starts from the held colour. Text that is not a hex is marked invalid on Enter and
 * is not committed.
 *
 * THE ACTIVE SWATCH'S RING IS NOT GATED on `group-focus-visible:`, and the two sibling pickers
 * agree on that. MEASURED in a browser: after the panel's programmatic `list.focus()` the listbox
 * holds focus and the active cell does NOT match `:focus-visible` (a programmatic `.focus()` sets
 * none, CLAUDE.md "Measuring this system in a browser"), so the gate would draw nothing, while
 * `aria-activedescendant` still announced each swatch and no test would notice. Ungated, the ring
 * is drawn (`0 0 0 2px` of the background, then `0 0 0 4px` of `--foreground`). It shows whenever
 * a swatch is active, and one always is (`active` is a valid index from the first render), so the
 * ring stays on that swatch while focus sits on Custom, the hex field or No colour: it marks where
 * the grid's cursor is, not where focus is, and the cursor does not leave the grid.
 *
 * THE GLYPHS are slots (ADR 0013): `chevron-icon` (the field's), `expand-icon` and
 * `collapse-icon` (the custom row's disclosure, closed and open) and `clear-icon` (the "No
 * colour" entry).
 *
 * CONTRAST, MEASURED with `packages/tokens/src/contrast.ts` over the six theme and mode pairs
 * (kingfisher light and dark, graphite light and dark, noix light and dark), on the `--popover`
 * each sits on. The playground's walk reads text only, and a swatch carries none:
 *
 *   --ring on --popover (the chosen swatch's outline)  9.34 12.11 9.65 6.46 4.09 7.51
 *   --foreground on --popover (the active swatch's ring) 19.79 17.16 17.80 14.11 17.39 14.59
 *   --muted-foreground on --popover (the custom row's edge) 5.51 6.91 5.60 7.20 5.54 7.61
 *
 * The custom row's field draws `border-muted-foreground`, the resting edge of every field in the
 * catalogue; it drew `--input` until a review measured that at 1.26 1.57 1.28 1.50 1.26 1.66 over
 * the same ground, an order of magnitude under the 3:1 an edge needs. A swatch's own edge is
 * `--foreground/15`, which over the popover reads 1.40 1.55 1.37 1.53 1.36 1.52: it is decoration
 * on a filled swatch, whose colour is what tells swatches apart, and is recorded rather than
 * raised.
 *
 * YOUR OWN PALETTE. `palette` replaces the built-in fifty with the consumer's swatches, each a hex
 * and an optional `label` it is announced by (without one, by its hex). The grid keeps its ten
 * columns and its look, so a palette of another length fills rows of ten. A swatch whose value is
 * not a hex is not drawn, and of two that hold the same colour the first is. An empty palette
 * draws no grid, and opening the panel focuses the custom row's disclosure.
 *
 * A LABELLED SWATCH IN THE FIELD. When the value is a palette swatch that has a label, the field
 * shows the label first and the hex after it in the muted ink (`Teal · #14B8A6`), and the
 * trigger's name ends with the label ("Choose a colour, Frame colour, Teal"), so the panel it
 * names carries it too. The hex alone is then the trigger's description, so the label is not read
 * twice, and the dot between them is hidden from assistive technology. A value no labelled swatch
 * holds (no colour, a custom colour, a swatch without a label, the built-in fifty, which carry
 * none) is shown and named as before.
 *
 * REQUIRED. With `required` (the picker's own, or its `FormField`'s) the panel has no "No colour"
 * entry, because a required field must not offer the one choice it refuses. Nothing else in the
 * panel empties the value: the custom row refuses an empty hex as it refuses any text that is not
 * one. The caller can still set `''`, which the field shows as "No colour".
 *
 * THE STORED SPELLING. `hexCase` decides how a picked colour is written: `upper` (`#RRGGBB`, the
 * default and today's output), `lower` (`#rrggbb`), or `preserve`, where a swatch emits its value
 * exactly as the palette spells it (`abc` stays `abc`, and is announced so when it has no label)
 * and a typed hex emits as typed, with the hash added and three digits expanded. Under
 * `preserve` the field shows a stored value exactly as stored. Values are still compared in their
 * normal form, so picking the swatch a differently spelled stored value already names emits
 * nothing: a stored value is never rewritten by reading it, only by a pick.
 *
 * MIXING YOUR OWN. With `mixable` the custom row's dot is the system's own colour picker (a
 * native `input type="color"`, 20px, named by `colourPickerMix`), a tab stop before the hex field.
 * While the system picker is open it writes the hex field (its `input`); when it closes the
 * component emits once (its `change`), through the same path as a typed hex, in `hexCase`. Typing a
 * hex sets the well. The native control cannot be styled and differs from one system to the next,
 * which is why it is opt-in. It holds no alpha, as the family stores none.
 *
 * WORDING comes from the labels contract (`colourPickerChoose`, `colourPickerNone`,
 * `colourPickerCustom`, `colourPickerMix`); `labels` overrides member by member and the rest keep
 * the contract's.
 *
 * INSIDE A `FormField` the field draws the label, the hint, the required marker and the error,
 * and the picker draws none of its own: its `label`, `hint`, `error` and `required` are ignored
 * there, and a development build warns once when one of them is given. The trigger takes the
 * field's wiring (its `id`, which the field's label points at, `aria-describedby`, `aria-invalid`
 * and `aria-required`) and keeps naming itself by its own `aria-label`, now
 * "Choose a colour, " and the field's label: an `aria-labelledby` would outrank it and drop
 * the action from the panel's name.
 * The field box carries `aria-invalid` too and draws the focus ring over the error's halo, a
 * field's `disabled` disables the picker, and nothing inside the picker reads the field. A
 * consumer `id` gives way to the field's, and the field's own attributes bound on the picker
 * as well are taken once. Alone, the picker is exactly what it was, and a focused
 * invalid box still draws the halo over the ring (`docs/residuals.md`).
 *
 * Attributes (`id`, `name`, `data-testid`, `aria-*`) land on the trigger; `class` and `style` on
 * the outer element. The outer element, its label and the field box carry the `form-field`,
 * `label` and `input` slots, so a page's density settings reach this field as they reach every
 * other.
 *
 * @slot chevron-icon - - The field's arrow, in place of the package's chevron.
 * @slot expand-icon - - The custom row's disclosure while it is closed.
 * @slot collapse-icon - - The custom row's disclosure while it is open.
 * @slot clear-icon - - The glyph on the "No colour" entry, in place of the cross.
 */
defineOptions({ inheritAttrs: false });

interface ColourPickerLabels {
    colourPickerChoose: string;
    colourPickerNone: string;
    colourPickerCustom: string;
    colourPickerMix: string;
}

const props = withDefaults(
    defineProps<
        {
            /** `'#RRGGBB'`; `''` for no colour. */
            modelValue?: string;
            /**
             * The visible label. It also names the trigger, so two pickers on one form can be told
             * apart.
             */
            label?: string;
            /**
             * Marks the field as required, and takes the "No colour" entry out of the panel: a
             * required field offers no way to empty it. The caller can still set `''`.
             */
            required?: boolean;
            /** Greys the field out; the panel does not open. */
            disabled?: boolean;
            /** The error message. It marks the field invalid and is announced with it. */
            error?: string;
            /** A line under the field, announced with it. */
            hint?: string;
            /** Overrides the three words below member by member; the rest keep the contract's. */
            labels?: Partial<ColourPickerLabels>;
            /**
             * The swatches on offer, in place of the built-in fifty. Each is a hex and an optional
             * `label` it is announced by; without one it is announced by its hex.
             */
            palette?: readonly ColourSwatch[];
            /**
             * How a picked colour is written: `'upper'` (`#RRGGBB`), `'lower'` (`#rrggbb`) or
             * `'preserve'` (a swatch exactly as the palette spells it, a typed hex as typed). `'upper'` by
             * default.
             */
            hexCase?: HexCase;
            /**
             * Puts the system's colour picker in the custom row, where its dot sits, so a colour can be
             * mixed by eye. `false` by default: the native picker differs by system.
             */
            mixable?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'type'>
    >(),
    {
        modelValue: '',
        label: undefined,
        required: false,
        disabled: false,
        error: undefined,
        hint: undefined,
        labels: undefined,
        palette: undefined,
        hexCase: 'upper',
        mixable: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /**
     * The chosen colour, spelled as `hexCase` says (`'#RRGGBB'` by default), or `''` when no
     * colour is chosen.
     */
    (e: 'update:modelValue', value: string): void;
}>();

const attrs = useAttrs();
/** The surrounding `FormField`, read once and hidden from everything inside the picker. */
const field = injectFormField();
provideNoFormField();
const fieldWiring = computed(() => field?.value ?? null);
/**
 * Inside a field its label, required and disabled hold; the picker's own label and required do
 * not.
 */
const label = computed(() => (fieldWiring.value ? fieldWiring.value.label : props.label));
const required = computed(() => (fieldWiring.value ? fieldWiring.value.required : props.required));
const disabled = computed(() => props.disabled || Boolean(fieldWiring.value?.disabled));

let warnedInField = false;
watchEffect(() => {
    if (warnedInField || !fieldWiring.value || process.env.NODE_ENV === 'production') return;
    if (!props.label && !props.hint && !props.error && !props.required) return;
    warnedInField = true;
    console.warn(
        'Warning: a `ColourPicker` inside a `FormField` was given its own `label`, ' +
            '`hint`, `error` or `required`.\n\nThe field draws those; the picker ignores ' +
            'its own. Give them to the field.',
    );
});
const contract = useFamilyLabels(COLOUR_PICKER_LABELS);

const text = computed<ColourPickerLabels>(() => ({
    colourPickerChoose: contract.value.colourPickerChoose,
    colourPickerNone: contract.value.colourPickerNone,
    colourPickerCustom: contract.value.colourPickerCustom,
    colourPickerMix: contract.value.colourPickerMix,
    // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
    ...Object.fromEntries(Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined)),
}));

/**
 * The trigger's name is the panel's name (the shell names the panel after it), so on a form
 * with two of these it carries the field as well as the action. It is the trigger's own
 * `aria-label`, not an `aria-labelledby` pointing at the label: see the docblock.
 */
const triggerName = computed(() =>
    [text.value.colourPickerChoose, label.value, swatchLabel.value].filter(Boolean).join(', '),
);

const COLUMNS = 10;

const fallbackId = useId();
const fieldId = computed(
    () => fieldWiring.value?.id ?? (attrs.id as string | undefined) ?? fallbackId,
);
const hintId = `${useId()}-hint`;
const errorId = `${useId()}-error`;
const valueId = `${useId()}-value`;
const listId = useId();
const customId = useId();

/** The swatches drawn: the consumer's palette, or the built-in one, each with its normal form. */
const swatches = computed(() => resolvePalette(props.palette));
/** A hex as `hexCase` spells it; `preserve` keeps what is given, with the hash and six digits. */
const spell = (text: string) => spellHex(text, props.hexCase);

/** The model in its normalised form; null when it is empty or not a colour at all. */
const colour = computed(() => normaliseHex(props.modelValue ?? ''));
/**
 * What the field shows: the colour in `hexCase` (under `preserve`, exactly as stored), or
 * whatever is stored when that is not a hex.
 */
const shown = computed(() =>
    colour.value === null
        ? (props.modelValue ?? '')
        : props.hexCase === 'preserve'
          ? (props.modelValue ?? '')
          : (spell(colour.value) ?? colour.value),
);
const isEmpty = computed(() => shown.value.trim() === '');
const isCustom = computed(
    () => colour.value !== null && !swatches.value.some((s) => s.normal === colour.value),
);
/** A swatch's label, trimmed; undefined when it has none or only blanks. */
const labelOf = (swatch: { label?: string } | undefined) => swatch?.label?.trim() || undefined;
/** The label of the palette swatch the value is, when that swatch has one; else undefined. */
const swatchLabel = computed(() =>
    colour.value === null
        ? undefined
        : labelOf(swatches.value.find((s) => s.normal === colour.value)),
);

// --- The panel. ---

const open = ref(false);
const customOpen = ref(false);
const active = ref(0);
const list = useTemplateRef<HTMLElement>('list');
const customToggle = useTemplateRef<HTMLButtonElement>('customToggle');

/** The custom row's text for the held colour: as the field shows it, or empty. */
const heldText = () => (colour.value === null ? '' : shown.value);
const typed = ref(heldText());
const typedInvalid = ref(false);
watch(colour, () => {
    typed.value = heldText();
    typedInvalid.value = false;
});

watch(open, async (isOpen) => {
    if (!isOpen) {
        return;
    }
    customOpen.value = isCustom.value;
    typed.value = heldText();
    typedInvalid.value = false;
    const chosen = swatches.value.findIndex((s) => s.normal === colour.value);
    active.value = chosen >= 0 ? chosen : 0;
    await nextTick();
    // With no swatch there is no grid, and the custom row's disclosure is the first stop.
    (list.value ?? customToggle.value)?.focus();
});

function pick(next: string): void {
    // Clearing is judged against what is stored, not against what parses: a stored value that is
    // not a hex (`red`) has no colour, yet it is not empty, and "No colour" must still replace it.
    // A colour is compared in its normal form, so a pick spelled differently from what is
    // stored, but the same colour, is not a change and rewrites nothing.
    const changed =
        next === '' ? (props.modelValue ?? '') !== '' : normaliseHex(next) !== colour.value;
    if (changed) {
        emit('update:modelValue', next);
    }
    open.value = false;
}

/**
 * The value a swatch emits: in `hexCase`, or under `preserve` its `value` exactly as the palette
 * spells it (`abc` stays `abc`), so a stored value can be checked against the palette's strings.
 */
const swatchValue = (swatch: { value: string; normal: string }) =>
    props.hexCase === 'preserve' ? swatch.value : (spell(swatch.value) ?? swatch.normal);
/** A swatch's accessible name: its label, or its hex as it would be emitted. */
const swatchName = (swatch: { value: string; normal: string; label?: string }) =>
    labelOf(swatch) ?? swatchValue(swatch);

function onListKeydown(event: KeyboardEvent): void {
    const last = swatches.value.length - 1;
    if (last < 0) {
        return;
    }
    switch (event.key) {
        case 'ArrowLeft':
            active.value = Math.max(active.value - 1, 0);
            break;
        case 'ArrowRight':
            active.value = Math.min(active.value + 1, last);
            break;
        case 'ArrowUp':
            active.value = Math.max(active.value - COLUMNS, 0);
            break;
        case 'ArrowDown':
            active.value = Math.min(active.value + COLUMNS, last);
            break;
        case 'Home':
            active.value = 0;
            break;
        case 'End':
            active.value = last;
            break;
        case 'Enter':
        case ' ':
            pick(swatchValue(swatches.value[active.value]!));
            break;
        default:
            return;
    }
    event.preventDefault();
}

function commitTyped(): boolean {
    const spelled = spell(typed.value);
    if (spelled === null) {
        typedInvalid.value = true;
        return false;
    }
    typedInvalid.value = false;
    typed.value = spelled;
    return true;
}

function onCustomKeydown(event: KeyboardEvent): void {
    // An Enter an input method composes with ends the composition, not the colour.
    if (event.isComposing || event.keyCode === 229) {
        return;
    }
    if (event.key === 'Enter') {
        event.preventDefault();
        if (commitTyped()) {
            pick(typed.value);
        }
    }
}

/** Inside a field, what the field supplies is taken out, so a consumer who binds it gets it once. */
const triggerAttrs = computed(() =>
    withoutFieldWiring(
        Object.fromEntries(
            Object.entries(attrs).filter(([key]) => key !== 'style' && key !== 'class'),
        ),
        fieldWiring.value,
    ),
);
const describedBy = computed(
    () =>
        [
            triggerAttrs.value['aria-describedby'],
            valueId,
            fieldWiring.value ? fieldWiring.value.describedBy : null,
            !fieldWiring.value && props.hint ? hintId : null,
            !fieldWiring.value && props.error ? errorId : null,
        ]
            .filter(Boolean)
            .join(' ') || undefined,
);

const DOT = 'size-4 flex-none rounded-full border border-foreground/15';
/** The well around the system picker: the swatch's edge at 20px, and the recipe's outset ring. */
const WELL =
    'relative size-5 flex-none cursor-pointer overflow-hidden rounded-full ring-1 ring-foreground/15 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-offset-2 has-[input:focus-visible]:ring-offset-background';
/**
 * What the well holds while the hex field has no colour: the native input cannot be empty, and a
 * system picker that closes on the colour it opened with reports nothing, so this is a near-black
 * no one mixes by eye, which leaves black itself a colour the well can report.
 */
const UNSET_WELL = '#000001';

/** The well's value: the typed colour in the lower case the native input takes, else unset. */
const wellValue = computed(() => normaliseHex(typed.value)?.toLowerCase() ?? UNSET_WELL);

/** The system picker reports while it is open: the hex field shows it, nothing is emitted. */
function onMixInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    typed.value = spell(value) ?? value;
    typedInvalid.value = false;
}

/** The system picker closed on a colour: one emit, through the typed hex's path. */
function onMixChange(event: Event): void {
    const spelled = spell((event.target as HTMLInputElement).value);
    if (spelled !== null) {
        typed.value = spelled;
        pick(spelled);
    }
}

/**
 * Inside a field the box carries `aria-invalid` itself, and a focused invalid box draws the focus
 * ring in place of the error's halo: one variant deeper than the halo's `has-[…]` (and its `dark:`
 * twin), so it wins in either rule order, with the recipe's gap restated beside it, while the
 * halo's destructive border stays.
 */
const FIELD_FOCUS_OVER_HALO =
    'aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring aria-invalid:focus-within:ring-offset-2 aria-invalid:focus-within:ring-offset-background dark:aria-invalid:focus-within:ring-ring';
</script>

<template>
    <div
        data-slot="form-field"
        :class="cn('grid content-start gap-1.5', props.class)"
        :style="attrs.style as never"
    >
        <Label v-if="!fieldWiring && props.label" :for="fieldId">
            {{ props.label }}
            <span v-if="props.required" aria-hidden="true" class="text-destructive">*</span>
        </Label>
        <!-- The field box is the `input` slot: it is what a page's density settings size. -->
        <div
            data-slot="input"
            :aria-invalid="fieldWiring?.invalid ? 'true' : undefined"
            :class="
                cn(
                    'border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors',
                    'focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2',
                    'has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3',
                    disabled && 'bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50',
                    fieldWiring && FIELD_FOCUS_OVER_HALO,
                )
            "
        >
            <PopoverPanel v-model:open="open" :disabled="disabled">
                <template #trigger>
                    <button
                        v-bind="triggerAttrs"
                        :id="fieldId"
                        type="button"
                        :aria-label="triggerName"
                        :aria-required="required || undefined"
                        :aria-describedby="describedBy"
                        :aria-invalid="
                            (fieldWiring ? fieldWiring.invalid : props.error)
                                ? 'true'
                                : (triggerAttrs['aria-invalid'] as never)
                        "
                        class="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm"
                    >
                        <span
                            data-testid="colour-dot"
                            :class="cn(DOT, isEmpty && 'border-muted-foreground border-dashed')"
                            :style="colour ? { backgroundColor: colour } : undefined"
                        />
                        <span v-if="swatchLabel" class="flex-1 truncate tabular-nums">
                            {{ `${swatchLabel} `
                            }}<span class="text-muted-foreground"
                                ><span aria-hidden="true">{{ '· ' }}</span
                                ><span :id="valueId">{{ shown }}</span></span
                            >
                        </span>
                        <span
                            v-else
                            :id="valueId"
                            :class="
                                cn(
                                    'flex-1 truncate tabular-nums',
                                    isEmpty && 'text-muted-foreground',
                                )
                            "
                        >
                            {{ isEmpty ? text.colourPickerNone : shown }}
                        </span>
                        <slot name="chevron-icon"
                            ><ChevronDownIcon class="text-muted-foreground"
                        /></slot>
                    </button>
                </template>
                <template #panel>
                    <div class="w-[262px] max-w-full">
                        <div
                            v-if="swatches.length > 0"
                            :id="listId"
                            ref="list"
                            role="listbox"
                            tabindex="0"
                            :aria-label="text.colourPickerChoose"
                            :aria-activedescendant="`${listId}-${active}`"
                            class="grid grid-cols-10 gap-1.5 rounded-sm p-1 outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset"
                            @keydown="onListKeydown"
                        >
                            <div
                                v-for="(swatch, index) in swatches"
                                :id="`${listId}-${index}`"
                                :key="swatch.normal"
                                role="option"
                                :aria-label="swatchName(swatch)"
                                :aria-selected="colour === swatch.normal"
                                :data-active="index === active || undefined"
                                :style="{ backgroundColor: swatch.normal }"
                                class="border-foreground/15 size-5 cursor-pointer rounded-full border aria-selected:outline-ring aria-selected:outline-2 aria-selected:outline-offset-2 data-active:ring-2 data-active:ring-foreground data-active:ring-offset-2 data-active:ring-offset-popover"
                                @click="pick(swatchValue(swatch))"
                            />
                        </div>
                        <button
                            ref="customToggle"
                            type="button"
                            :aria-expanded="customOpen"
                            :aria-controls="customId"
                            class="text-muted-foreground hover:bg-muted hover:text-foreground mt-2 flex w-full items-center gap-2 rounded-[calc(var(--radius)-6px)] px-2 py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset"
                            @click="customOpen = !customOpen"
                        >
                            <span class="flex-1">{{ text.colourPickerCustom }}</span>
                            <slot v-if="customOpen" name="collapse-icon"
                                ><ChevronUpIcon class="size-3"
                            /></slot>
                            <slot v-else name="expand-icon"
                                ><ChevronDownIcon class="size-3"
                            /></slot>
                        </button>
                        <div
                            v-if="customOpen"
                            :id="customId"
                            class="border-muted-foreground bg-background mx-0.5 mt-1 flex items-center gap-2 rounded-[calc(var(--radius)-6px)] border px-2 py-1.5"
                        >
                            <template v-if="props.mixable">
                                <span data-slot="colour-picker-well" :class="WELL">
                                    <input
                                        type="color"
                                        :value="wellValue"
                                        :aria-label="text.colourPickerMix"
                                        class="absolute -inset-2 size-9 cursor-pointer border-0 bg-transparent p-0"
                                        @input="onMixInput"
                                        @change="onMixChange"
                                    />
                                </span>
                                <span aria-hidden="true" class="bg-border h-4 w-px flex-none" />
                            </template>
                            <span
                                v-else
                                :class="DOT"
                                :style="
                                    normaliseHex(typed)
                                        ? { backgroundColor: normaliseHex(typed)! }
                                        : undefined
                                "
                            />
                            <input
                                v-model="typed"
                                type="text"
                                spellcheck="false"
                                autocomplete="off"
                                :aria-label="text.colourPickerCustom"
                                :aria-invalid="typedInvalid ? 'true' : undefined"
                                :class="
                                    cn(
                                        'min-w-0 flex-1 bg-transparent text-sm tabular-nums outline-none',
                                        props.hexCase === 'upper' && 'uppercase',
                                        typedInvalid && 'text-destructive',
                                    )
                                "
                                @input="typedInvalid = false"
                                @keydown="onCustomKeydown"
                            />
                        </div>
                        <button
                            v-if="!required"
                            type="button"
                            :aria-pressed="isEmpty"
                            class="text-muted-foreground hover:bg-muted hover:text-foreground mt-2 flex w-full items-center gap-2 rounded-[calc(var(--radius)-6px)] px-2 py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset aria-pressed:text-foreground aria-pressed:font-semibold"
                            @click="pick('')"
                        >
                            <span
                                class="border-muted-foreground grid size-5 flex-none place-items-center rounded-full border border-dashed"
                            >
                                <slot name="clear-icon"><XIcon class="size-3" /></slot>
                            </span>
                            {{ text.colourPickerNone }}
                        </button>
                    </div>
                </template>
            </PopoverPanel>
        </div>
        <p
            v-if="!fieldWiring && props.hint"
            :id="hintId"
            data-testid="colour-picker-hint"
            class="text-muted-foreground text-xs"
        >
            {{ props.hint }}
        </p>
        <p
            v-if="!fieldWiring && props.error"
            :id="errorId"
            role="alert"
            class="text-destructive text-sm"
        >
            {{ props.error }}
        </p>
    </div>
</template>
