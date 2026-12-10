<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { computed, nextTick, onMounted, useAttrs, useId, useTemplateRef, watchEffect } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import type { Listener } from '../../lib/consumerFirst';
import {
    injectFormField,
    provideNoFormField,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
import { Label } from '../label';

/**
 * A code field, one box per digit. The model is the digits as a string, dense from the left:
 * `'12'` is two boxes filled and four empty, never a gap. It is the only shape the model can
 * take, so a box beyond the first empty one is not a place to type: a digit typed there lands
 * in the first empty box, and focus follows it.
 *
 * TWO MODES share the boxes. Interactive (the default) draws one `<input>` per digit. Not
 * interactive, it draws plain boxes on `--muted` that only reflect the value and emit nothing,
 * for a screen where something else (an on-screen keypad) owns the input. Those boxes are
 * hidden from a screen reader, which is told instead how many digits there are, or the digits
 * themselves where the field is not masked, since a row of bullets reads as nothing.
 *
 * TYPING. A digit fills its box and focus moves to the next. Backspace on a filled box takes
 * its digit out (the ones after it close up); on an empty box it only walks back one, and the
 * next Backspace takes that box's digit. Left and Right move between boxes. A paste, or
 * several characters arriving in one box, spreads from the box it landed in and stops at the
 * last. The second is reachable only programmatically: `maxlength="1"` makes a browser cut a
 * multi-character autofill down to one, and `autocomplete="off"` keeps the platform's
 * one-time-code suggestion away, both on purpose for a PIN. Anything that is not a digit is refused and is not left standing in the
 * box. Only ONE box is in the tab order (the first empty one, or the last when the code is
 * whole), so Tab leaves the field and does not walk six boxes.
 *
 * `complete` is for a person finishing a code, and ONLY for that: it fires from the typing and
 * pasting paths, never from the model changing from outside, so a form that is seeded or reset
 * with a whole code does not behave as if someone had just entered it. It fires when what a
 * person did changed the model to a whole code, so typing the digit a box already holds,
 * which changes nothing, fires nothing.
 *
 * A VALUE THE FIELD WOULD NOT ITSELF HAVE PRODUCED is shown as far as the boxes can show it,
 * and left alone until a person acts. Longer than `length`: the first digits are drawn, and
 * the model keeps its length until a person edits (the next edit takes the rest with it).
 * Shorter: the boxes fill from the left and typing continues from where it stops. With
 * non-digits in it (`12ab34`): the digits are drawn, closed up, as `1234`. Without any digit,
 * or empty: empty boxes. The model is not rewritten on mount, since that would make a pristine
 * form dirty and silently drop what a form was seeded with. EVERY ONE OF THESE CAN BE LEFT: a
 * digit typed or deleted emits the value the boxes show, and so does Backspace or Delete in an
 * empty box, which is the only way to clear a stored value that draws as nothing (`abc`).
 * The model is therefore NOT normalised until a person edits: a person sees `1234` while it
 * may hold `123456`, and a plain submit sends the stored value. The consumer owns validation
 * and should validate on submit.
 *
 * THE READ-ONLY DIGIT IS `--foreground`, NOT `--muted-foreground`. A box is 18px at weight 600,
 * which WCAG counts as normal text (large is 18pt regular or 14pt bold) and holds to 4.5, and
 * `--muted-foreground` on the box's `--muted` ground read 4.35 in kingfisher light, 0.15 under.
 * It is the pairing the crop family's ratio row met with the same shortfall and fixed the same
 * way. `--foreground` on `--muted`, read over the six theme and mode pairs by compositing the
 * computed colours through a canvas in each appearance:
 *
 *   light:  kingfisher 18.16  graphite 16.31  noix 15.96
 *   dark:   kingfisher 14.50  graphite 12.18  noix 12.58
 *
 * A DISABLED readout fades to half and is measured and EXEMPT (WCAG 1.4.3 exempts inactive
 * components): painted, the ink reads 3.69 over the page in kingfisher light; taken against the
 * box's own unfaded ground it reads 3.67, 3.34 and 3.28 in light and 4.74, 4.22 and 4.28 in dark
 * (kingfisher, graphite, noix), the two methods differing in what the fade is composited over.
 * The interactive box's input ink is `--foreground` and was not part of this measurement.
 *
 * ONE INPUT SLOT PER BOX, not one for the row. A density setting sets the HEIGHT of whatever
 * carries the `input` slot; on the row it would stretch a flex row whose boxes ignore it, and
 * each box would stay 46px tall. The boxes are the controls, so each is a slot, and a page's
 * density settings reach them as they reach every other field. The outer element and its label
 * carry the `form-field` and `label` slots.
 *
 * The focus ring is the rest of the system's (a full-strength ring on a `--background` gap)
 * and not the mockup's 30% halo, which measured too faint against the page.
 *
 * AUTOCOMPLETE. `autocomplete` (`'off'` by default) lands on the first box only, and the others
 * keep `off`. When it is not `'off'` the first box drops `maxlength="1"`, so a whole code a
 * password manager or the platform fills arrives in it and spreads through the paste path.
 *
 * ONE INPUT INSTEAD OF BOXES. `variant="single"` (interactive only) draws one real `<input>`
 * (`maxlength` the length, `inputmode="numeric"`, a password input when masked) lying over the
 * row, transparent, before the boxes, which are then `aria-hidden` spans drawn from the value in
 * the interactive box look. To assistive technology and to a password manager it is one field:
 * named by `label` through `<label for>`, or by `pinFieldGroup` when nothing else names it, with
 * no group. Attributes (`id`, `name`, `aria-*`, `data-*`) land on that input, so a `FormField`
 * names it; a consumer's `aria-label` wins, and an `aria-labelledby` or an `id` stands the
 * contract's name down (an empty or blank `aria-label` or `aria-labelledby` does not). A consumer
 * who passes `id` owes the `<label for>` that points at it: the field cannot see one, and without
 * it the input has no name. The box where the next digit lands (the first empty one, or the last)
 * draws the focus ring while the input matches `:focus-visible`, and the caret is kept at the
 * end (on focus, a press, a released key, a selection and after every input), so the next digit
 * always appends. Typing and an autofill arrive as input; a paste is cancelled and its digits,
 * filtered first and cut to the length after, are appended, so `123 456` fills six boxes; a paste
 * of at least `length` digits replaces the value instead, so a full code can be pasted over. Digits
 * are kept, anything else is put back, and `complete` fires when what a person did makes a whole
 * code, never for a value set from outside. Backspace takes the last digit, and in an empty
 * input puts right a stored value that draws as nothing.
 * Whether a given password manager offers to fill it has not been verified.
 *
 * WORDING comes from the labels contract (`pinFieldGroup`, `pinFieldDigit`, `pinFieldFilled`);
 * `labels` overrides member by member and the rest keep the contract's. With a `label`, the
 * group is named after it and `pinFieldGroup` is not used.
 *
 * INSIDE A `FormField` the field draws the label, and the PIN field draws none of its own: its
 * `label` is ignored there, and a development build warns once when it is given. With
 * `variant="single"` the one input takes the field's wiring (its `id`, which the field's label
 * points at, `aria-labelledby`, `aria-describedby`, `aria-invalid` and `aria-required`). With
 * boxes the group is named by the field's label, and the first box takes the id, the description
 * and `aria-required` while every box keeps its own "Digit 1 of 6" name. While the field shows an
 * error every box a person types into carries `aria-invalid` and the control-state recipe's
 * invalid edge, with the focus ring over the halo. Not interactive, the group is named by the
 * field's label and described by its hint and error, and no element takes the id, since nothing
 * there is a control: the readout draws no invalid edge. A field without a label leaves the
 * contract's name (`pinFieldGroup`) in place, and a consumer's `aria-label` names the one input
 * over the field's label. A field's `disabled` disables the boxes, and nothing inside the PIN
 * field reads the field. A consumer `id` gives way to the field's, and the field's own attributes
 * bound on the PIN field as well are taken once. Alone it is exactly what it was.
 *
 * Attributes (`id`, `data-*`, `aria-*`) land on the group of boxes (on the one input with
 * `variant="single"`); `class` and `style` on the outer element.
 */
defineOptions({ inheritAttrs: false });

interface PinFieldLabels {
    pinFieldGroup: string;
    pinFieldDigit: string;
    pinFieldFilled: string;
}

const props = withDefaults(
    defineProps<{
        /** The digits, as a string. */
        modelValue?: string | null;
        /** The number of boxes, 6 by default; 4 for a four-digit PIN. */
        length?: number;
        /** Boxes you type into (`true`), or boxes that only reflect the value (`false`). */
        interactive?: boolean;
        /** Draw a bullet for a digit, and use a password input for the typed ones. */
        masked?: boolean;
        /** Focus the first empty box on mount (interactive only). */
        autofocus?: boolean;
        /** Greys the boxes out and takes them out of the tab order. */
        disabled?: boolean;
        /** The visible label above the boxes, which names the field. */
        label?: string;
        /** Overrides the three phrases below member by member; the rest keep the contract's. */
        labels?: Partial<PinFieldLabels>;
        /**
         * The `autocomplete` of the first box (or of the one input with `variant="single"`); the
         * other boxes keep `off`. `'off'` by default. Any other value lets a whole filled code in.
         */
        autocomplete?: string;
        /**
         * `'boxes'` (one input per digit, the default) or `'single'` (one input under drawn boxes,
         * which a password manager can see as one field). Ignored when not interactive.
         */
        variant?: 'boxes' | 'single';
        class?: HTMLAttributes['class'];
    }>(),
    {
        modelValue: '',
        length: 6,
        interactive: true,
        masked: true,
        autofocus: false,
        disabled: false,
        label: undefined,
        labels: undefined,
        autocomplete: 'off',
        variant: 'boxes',
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Called with the digits the boxes show after every edit, a paste or a deletion. */
    (e: 'update:modelValue', value: string): void;
    /**
     * A person finished a code by typing or pasting: called with the whole code. Never for a value
     * set from outside.
     */
    (e: 'complete', value: string): void;
}>();

const attrs = useAttrs();
/** The surrounding `FormField`, read once and hidden from everything inside the PIN field. */
const field = injectFormField();
provideNoFormField();
const fieldWiring = computed(() => field?.value ?? null);
/** The picker's own `disabled`, or a surrounding field's. */
const isDisabled = computed(() => props.disabled || Boolean(fieldWiring.value?.disabled));

let warnedInField = false;
watchEffect(() => {
    if (warnedInField || !fieldWiring.value || !props.label) return;
    if (process.env.NODE_ENV === 'production') return;
    warnedInField = true;
    console.warn(
        'Warning: a `PinField` inside a `FormField` was given its own `label`.\n\n' +
            'The field draws it; the PIN field ignores its own. Give it to the field.',
    );
});
const contract = useUiLabels();

const text = computed<PinFieldLabels>(() => ({
    pinFieldGroup: contract.value.pinFieldGroup,
    pinFieldDigit: contract.value.pinFieldDigit,
    pinFieldFilled: contract.value.pinFieldFilled,
    // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
    ...Object.fromEntries(Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined)),
}));

const labelId = useId();
const fallbackInputId = useId();

/** One input under the boxes: only for a field a person types into. */
const isSingle = computed(() => props.interactive && props.variant === 'single');

const onlyDigits = (raw: string): string => raw.replace(/[^0-9]/g, '');

/** The model as it was stored, whatever it is. */
const stored = computed(() => props.modelValue ?? '');
/** The digits the boxes can show: the stored digits, closed up, as many as there are boxes. */
const digits = computed(() => onlyDigits(stored.value).slice(0, props.length));
/** The one box in the tab order: the first empty one, or the last when the code is whole. */
const tabStop = computed(() => Math.min(digits.value.length, props.length - 1));

const readout = computed(() =>
    !props.masked && digits.value
        ? digits.value
        : formatLabel(text.value.pinFieldFilled, {
              filled: digits.value.length,
              total: props.length,
          }),
);

const inputs: (HTMLInputElement | null)[] = [];

async function focusBox(index: number): Promise<void> {
    // After the render the model change causes: the box may not exist or be enabled before it.
    await nextTick();
    const box = inputs[Math.max(0, Math.min(index, props.length - 1))];
    box?.focus();
}

/** A person changed the digits: say so, and say `complete` if it made a whole code. */
function commit(next: string, focusAt: number): void {
    if (next !== stored.value) {
        emit('update:modelValue', next);
        if (next.length === props.length) {
            emit('complete', next);
        }
    }
    void focusBox(focusAt);
}

/** Puts `pasted` over the digits from the box `index`, keeping what follows it. */
function spread(pasted: string, index: number): void {
    const at = Math.min(index, digits.value.length);
    const next = (
        digits.value.slice(0, at) +
        pasted +
        digits.value.slice(at + pasted.length)
    ).slice(0, props.length);
    commit(next, at + pasted.length);
}

function onInput(index: number, event: Event): void {
    if (isDisabled.value) {
        return;
    }
    const box = event.target as HTMLInputElement;
    const typed = onlyDigits(box.value);
    if (box.value !== '' && typed === '') {
        // Not a digit: put back what the box held. The model did not change, so nothing
        // re-renders the box, and the letter would stay standing in it.
        box.value = digits.value[index] ?? '';
        return;
    }
    if (typed.length > 1) {
        spread(typed, index);
        return;
    }
    const at = Math.min(index, digits.value.length);
    if (typed === '') {
        // A box emptied: its digit goes and the ones after it close up.
        commit(digits.value.slice(0, index) + digits.value.slice(index + 1), index);
        return;
    }
    const next = digits.value.slice(0, at) + typed + digits.value.slice(at + 1);
    commit(next, at + 1);
}

function onPaste(index: number, event: ClipboardEvent): void {
    if (isDisabled.value) {
        return;
    }
    event.preventDefault();
    const pasted = onlyDigits(event.clipboardData?.getData('text') ?? '');
    if (pasted !== '') {
        spread(pasted, index);
    }
}

function onKeydown(index: number, event: KeyboardEvent): void {
    if (isDisabled.value) {
        return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
        if (digits.value[index] !== undefined) {
            return; // A filled box: the input event takes its digit out.
        }
        // An empty box. A stored value that draws as less than it holds (or as nothing at
        // all) is put right here, because there is no other keystroke that reaches it.
        if (stored.value !== digits.value) {
            emit('update:modelValue', digits.value);
        }
        if (event.key === 'Backspace' && index > 0) {
            event.preventDefault();
            void focusBox(index - 1);
        }
        return;
    }
    if (event.key === 'ArrowLeft' && index > 0) {
        event.preventDefault();
        void focusBox(index - 1);
    } else if (event.key === 'ArrowRight' && index < props.length - 1) {
        event.preventDefault();
        void focusBox(index + 1);
    }
}

/** A box takes the focus with its digit selected, so the next digit replaces it. */
function onFocus(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
}

onMounted(() => {
    if (props.interactive && props.autofocus && !isDisabled.value) {
        if (isSingle.value) {
            singleInput.value?.focus();
        } else {
            void focusBox(tabStop.value);
        }
    }
});

/** Inside a field, what the field supplies is taken out, so a consumer who binds it gets it once. */
const groupAttrs = computed(() =>
    withoutFieldWiring(
        Object.fromEntries(
            Object.entries(attrs).filter(([key]) => key !== 'style' && key !== 'class'),
        ),
        fieldWiring.value,
    ),
);

/**
 * The group's attributes. Inside a field the read-only group, which has no box to carry it, takes
 * the field's description; every other group is given the consumer's attributes as they are.
 */
const groupBind = computed(() => {
    const wiring = fieldWiring.value;
    if (!wiring || props.interactive) return groupAttrs.value;
    const own = groupAttrs.value['aria-describedby'] as string | undefined;
    return {
        ...groupAttrs.value,
        'aria-describedby': [own, wiring.describedBy].filter(Boolean).join(' ') || undefined,
    };
});

// --- One input under the boxes (`variant="single"`). ---

const singleInput = useTemplateRef<HTMLInputElement>('singleInput');
const singleId = computed(
    () => fieldWiring.value?.id ?? (attrs.id as string | undefined) ?? fallbackInputId,
);

/**
 * What the control that carries the field's wiring takes from it: the one input, or the first
 * box. Empty alone, so the markup is what it was.
 */
function fieldControlAttrs(single: boolean): Record<string, string | undefined> {
    const wiring = fieldWiring.value;
    if (!wiring) return {};
    const own = groupAttrs.value as Record<string, string | undefined>;
    return {
        ...(single
            ? {
                  // A consumer who names the input (`aria-label`) outranks the field's label.
                  'aria-labelledby':
                      own['aria-labelledby'] ??
                      (givenName(own['aria-label']) ? undefined : wiring.attrs['aria-labelledby']),
              }
            : { id: wiring.id }),
        'aria-describedby':
            [own['aria-describedby'], wiring.describedBy].filter(Boolean).join(' ') || undefined,
        'aria-invalid': wiring.invalid ? 'true' : own['aria-invalid'],
        'aria-required': wiring.attrs['aria-required'] ?? own['aria-required'],
    };
}

/** Every box but the first, inside a field: the error's state, which each box draws. */
function fieldBoxAttrs(index: number): Record<string, string | undefined> {
    if (!fieldWiring.value) return {};
    if (index === 0) return fieldControlAttrs(false);
    return { 'aria-invalid': fieldWiring.value.invalid ? 'true' : undefined };
}

/** The caret stays at the end, where the next digit lands. */
function caretToEnd(input: HTMLInputElement): void {
    const end = input.value.length;
    input.setSelectionRange?.(end, end);
}

function onSingleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (isDisabled.value) {
        return;
    }
    const typed = onlyDigits(input.value).slice(0, props.length);
    // Anything that is not a digit is put back: the model may not change, and then nothing
    // re-renders the input.
    if (input.value !== typed) {
        input.value = typed;
    }
    if (typed !== stored.value && typed !== digits.value) {
        emit('update:modelValue', typed);
        if (typed.length === props.length) {
            emit('complete', typed);
        }
    }
    caretToEnd(input);
}

function onSingleKeydown(event: KeyboardEvent): void {
    if (isDisabled.value) {
        return;
    }
    // In an empty input a Backspace fires no input event, and a stored value that draws as
    // nothing (`abc`) would have no keystroke that reaches it.
    if (
        (event.key === 'Backspace' || event.key === 'Delete') &&
        (event.target as HTMLInputElement).value === '' &&
        stored.value !== digits.value
    ) {
        emit('update:modelValue', digits.value);
    }
}

/**
 * A paste is cancelled and its digits appended, filtered first and cut to the length after:
 * the browser would cut it to `maxlength` before the input event, separators counted, so
 * `123 456` would arrive as five digits. A paste of at least `length` digits is a whole code and
 * replaces the value, so a full field can take the right code over a wrong one.
 */
function onSinglePaste(event: ClipboardEvent): void {
    if (isDisabled.value) {
        return;
    }
    event.preventDefault();
    const input = event.target as HTMLInputElement;
    const pasted = onlyDigits(event.clipboardData?.getData('text') ?? '');
    const next = (pasted.length >= props.length ? pasted : digits.value + pasted).slice(
        0,
        props.length,
    );
    input.value = next;
    if (pasted !== '' && next !== stored.value && next !== digits.value) {
        emit('update:modelValue', next);
        if (next.length === props.length) {
            emit('complete', next);
        }
    }
    caretToEnd(input);
}

/**
 * Focus, a press, a released key (an arrow, Home, a Shift selection) and a selection all put the
 * caret back at the end. The caret is invisible, so the next digit must always append; a press
 * places the caret after the focus event, and an arrow fires no focus at all.
 */
function onSingleCaret(event: Event): void {
    caretToEnd(event.target as HTMLInputElement);
}

/** An attribute given as an empty or blank string names nothing, so it counts as not given. */
const givenName = (value: unknown): boolean =>
    value !== undefined && value !== null && String(value).trim() !== '';

/**
 * The input's own name, `pinFieldGroup`, is a fallback: a consumer's `aria-label` wins, and an
 * `aria-labelledby`, an `id` (which a `FormField`'s `<label for>` points at) or the `label` prop
 * names it instead. An empty or blank `aria-label` or `aria-labelledby` is not a name.
 */
const singleAriaLabel = computed(() => {
    const own = groupAttrs.value;
    const given = own['aria-label'];
    if (givenName(given)) {
        return given as string;
    }
    // Inside a field the field's id is the input's, so only the field's label names it.
    const named = fieldWiring.value
        ? Boolean(fieldWiring.value.label) || givenName(own['aria-labelledby'])
        : props.label || givenName(own['aria-labelledby']) || own.id !== undefined;
    return named ? undefined : text.value.pinFieldGroup;
});

/**
 * The one input's attributes, a consumer's listeners included: its own `input`, `keydown`,
 * `paste`, `focus`, `click`, `keyup` and `select` run after a consumer's on the same event. A function rather than a `computed`, so a
 * listener a consumer adds later is seen.
 */
function singleAttrs(): Record<string, unknown> {
    return consumerFirst(groupAttrs.value, {
        onInput: onSingleInput as Listener,
        onKeydown: onSingleKeydown as Listener,
        onPaste: onSinglePaste as Listener,
        onFocus: onSingleCaret as Listener,
        onClick: onSingleCaret as Listener,
        onKeyup: onSingleCaret as Listener,
        onSelect: onSingleCaret as Listener,
    });
}

const BOX_SINGLE_INPUT =
    'peer absolute inset-0 size-full cursor-text text-base opacity-0 caret-transparent outline-none';
/** Kept apart from the input's `opacity-0`, which hides it and is not a disabled fade. */
const BOX_SINGLE_INPUT_DISABLED = 'disabled:cursor-not-allowed';

const BOX =
    'h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors';
const BOX_INPUT = cn(
    BOX,
    'border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none',
    'focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2',
    'disabled:cursor-not-allowed disabled:opacity-50',
);
const BOX_READOUT = cn(BOX, 'border-input bg-muted text-foreground grid place-items-center');
/** The interactive box's ground and edge, drawn on a span under the one input. */
const BOX_SINGLE = cn(
    BOX,
    'border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center',
);
/** The box where the next digit lands carries the focus ring of the input lying over it. */
const BOX_SINGLE_CURRENT =
    'peer-focus-visible:border-ring peer-focus-visible:ring-ring peer-focus-visible:ring-offset-background peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2';

/**
 * Inside a field with an error, each box draws the control-state recipe's invalid edge: the
 * destructive border at full strength and the halo. Restated one variant deeper under focus, so
 * the border stays destructive and the focus ring takes the halo's place in either rule order.
 */
const FIELD_INVALID_BOX =
    'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40';
const FIELD_INVALID_FOCUS =
    'aria-invalid:focus-visible:border-destructive aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring';
/** The same, for the drawn box the one input's focus lights. */
const FIELD_INVALID_SINGLE_CURRENT =
    'aria-invalid:peer-focus-visible:border-destructive aria-invalid:peer-focus-visible:ring-2 aria-invalid:peer-focus-visible:ring-ring aria-invalid:peer-focus-visible:ring-offset-2 aria-invalid:peer-focus-visible:ring-offset-background dark:aria-invalid:peer-focus-visible:ring-ring';
</script>

<template>
    <div
        data-slot="form-field"
        :class="cn('grid gap-1.5', props.class)"
        :style="attrs.style as never"
    >
        <Label
            v-if="!fieldWiring && props.label"
            :id="labelId"
            :for="isSingle ? singleId : undefined"
            >{{ props.label }}</Label
        >
        <div v-if="isSingle" class="relative flex w-fit gap-2">
            <input
                v-bind="{ ...singleAttrs(), ...fieldControlAttrs(true) }"
                :id="singleId"
                ref="singleInput"
                :type="props.masked ? 'password' : 'text'"
                inputmode="numeric"
                :maxlength="props.length"
                :autocomplete="props.autocomplete"
                spellcheck="false"
                :value="digits"
                :disabled="isDisabled"
                :aria-label="singleAriaLabel"
                :class="cn(BOX_SINGLE_INPUT, BOX_SINGLE_INPUT_DISABLED)"
            />
            <span
                v-for="(_, index) in length"
                :key="index"
                data-pin-box
                data-slot="input"
                aria-hidden="true"
                :aria-invalid="fieldWiring?.invalid ? 'true' : undefined"
                :class="
                    cn(
                        BOX_SINGLE,
                        index === tabStop && BOX_SINGLE_CURRENT,
                        isDisabled && 'opacity-50',
                        fieldWiring && FIELD_INVALID_BOX,
                        fieldWiring && index === tabStop && FIELD_INVALID_SINGLE_CURRENT,
                    )
                "
            >
                <template v-if="digits[index] !== undefined">{{
                    props.masked ? '•' : digits[index]
                }}</template>
            </span>
        </div>
        <div
            v-else
            v-bind="groupBind"
            role="group"
            :aria-labelledby="
                fieldWiring
                    ? fieldWiring.attrs['aria-labelledby']
                    : props.label
                      ? labelId
                      : undefined
            "
            :aria-label="
                (fieldWiring ? fieldWiring.label : props.label) ? undefined : text.pinFieldGroup
            "
            class="flex gap-2"
        >
            <template v-if="props.interactive">
                <input
                    v-for="(_, index) in length"
                    v-bind="fieldBoxAttrs(index)"
                    :key="index"
                    :ref="(el) => (inputs[index] = el as HTMLInputElement | null)"
                    data-slot="input"
                    :type="props.masked ? 'password' : 'text'"
                    inputmode="numeric"
                    :autocomplete="index === 0 ? props.autocomplete : 'off'"
                    :maxlength="index === 0 && props.autocomplete !== 'off' ? undefined : 1"
                    :value="digits[index] ?? ''"
                    :disabled="isDisabled"
                    :tabindex="index === tabStop ? 0 : -1"
                    :aria-label="
                        formatLabel(text.pinFieldDigit, { position: index + 1, total: length })
                    "
                    :class="
                        cn(
                            BOX_INPUT,
                            fieldWiring && FIELD_INVALID_BOX,
                            fieldWiring && FIELD_INVALID_FOCUS,
                        )
                    "
                    @input="onInput(index, $event)"
                    @paste="onPaste(index, $event)"
                    @keydown="onKeydown(index, $event)"
                    @focus="onFocus"
                />
            </template>
            <template v-else>
                <span
                    v-for="(_, index) in length"
                    :key="index"
                    data-pin-box
                    data-slot="input"
                    aria-hidden="true"
                    :class="cn(BOX_READOUT, isDisabled && 'opacity-50')"
                >
                    <template v-if="digits[index] !== undefined">{{
                        props.masked ? '•' : digits[index]
                    }}</template>
                </span>
                <span data-pin-readout class="sr-only">{{ readout }}</span>
            </template>
        </div>
    </div>
</template>
