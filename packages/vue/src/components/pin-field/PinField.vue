<script setup lang="ts">
import {
    PIN_FIELD_LABELS,
    filterPinFieldText,
    formatLabel,
    pinFieldCharacterPattern,
} from '@noix-dev/brix-core';
import type { PinFieldCharset } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    useAttrs,
    useId,
    useTemplateRef,
    watch,
    watchEffect,
} from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import type { Listener } from '../../lib/consumerFirst';
import type { ElementPassThrough, FieldPassThrough } from '../../lib/passThrough';
import {
    injectFormField,
    provideNoFormField,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
import { CheckIcon } from '../icon';
import { Label } from '../label';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * A code field, one box per character: a digit by default, a letter or a digit with `charset`.
 * The model is the characters as a string, dense from the left: `'12'` is two boxes filled and
 * four empty, never a gap. It is the only shape the model can take, so a box beyond the first
 * empty one is not a place to type: a character typed there lands in the first empty box, and
 * focus follows it. Where the rest of this text says digit, a field with letters reads
 * character.
 *
 * TWO MODES share the boxes. Interactive (the default) draws one `<input>` per box. Not
 * interactive, it draws plain boxes on `--muted` that only reflect the value and emit nothing,
 * for a screen where something else (an on-screen keypad) owns the input. Those boxes are
 * hidden from a screen reader, which is told instead how many characters there are, or the
 * characters themselves where the field is not masked, since a row of bullets reads as nothing.
 *
 * TYPING. A character fills its box and focus moves to the next. Backspace on a filled box
 * takes its character out (the ones after it close up); on an empty box it only walks back one,
 * and the next Backspace takes that box's character. Left and Right move between boxes. A paste, or
 * several characters arriving in one box, spreads from the box it landed in and stops at the
 * last. The second is reachable only programmatically: `maxlength="1"` makes a browser cut a
 * multi-character autofill down to one, and `autocomplete="off"` keeps the platform's
 * one-time-code suggestion away, both on purpose for a PIN. Anything outside `charset` is refused and is not left standing in the
 * box. Only ONE box is in the tab order (the first empty one, or the last when the code is
 * whole), so Tab leaves the field and does not walk six boxes. While an input method composes
 * (a phone's text keyboard, an East Asian input method), nothing is taken, no focus moves and
 * nothing is written into the input; the composed text is taken once, as the composition ends.
 * A paste while composing is left to the browser and taken with the composition. A composition
 * that never reports its end (its input blurs, or the field is disabled, under it) produced no
 * character: it is dropped, nothing is taken, and the input shows its value again.
 *
 * CHARACTERS. `charset` is `'digits'` by default, and `'alphanumeric'` takes ASCII letters and
 * digits (`A`-`Z`, `a`-`z`, `0`-`9`): a non-ASCII letter, a digit of another script, a space, a
 * dash and every other character is refused, as a non-digit is for digits. A paste is filtered
 * character by character, so with letters the words around a code are kept with it: `Code:
 * K7RX2M4Q` pasted into eight boxes fills them with `CodeK7RX` and completes with that wrong code.
 * There is no rule for words around a pasted code. `uppercase` (off by
 * default, so a case-sensitive code keeps its case) upper-cases the kept letters as they are typed
 * or pasted, and has no effect on digits. What the boxes draw is the stored value through the same
 * filter, upper-cased with `uppercase`, by the stored-value rule below: a stored `ab-12` draws
 * `AB12` and is not rewritten until a person acts. Under `confirm` the two rows are compared
 * exactly, so without `uppercase` `ab12` and `AB12` are a mismatch. A box whose typed letter is
 * kept as another (`a` as `A`) has the kept one written back, since a box that already held it
 * changes no model and nothing would re-render it. With letters every input takes
 * `inputmode="text"`, `autocapitalize` (`characters` with `uppercase`, `off` without, so a phone
 * does not capitalise each one-character box), `autocorrect="off"` and `spellcheck="false"`; with
 * digits none of those is written and `inputmode` stays `numeric`. The boxes are then named by
 * `pinFieldCharacter` and the readout counts with `pinFieldCharactersFilled`.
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
 * (`maxlength` the length (dropped when `autocomplete` is not `'off'`; the filter then cuts a whole
 * code that arrives as input to the length), `inputmode="numeric"`, a password input when masked) lying over the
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
 * WORDING comes from the labels contract (`pinFieldGroup`, `pinFieldDigit`, `pinFieldFilled`,
 * for `charset="alphanumeric"` `pinFieldCharacter` and `pinFieldCharactersFilled` in place of the
 * two before them, and for `confirm` `pinFieldRepeat`, `pinFieldMatch` and `pinFieldMismatch`);
 * the three `confirm` phrases say "PIN", and a caller whose code is not one overrides them.
 * `labels` overrides member by member and the rest keep the contract's. With a `label`, the group is named after it
 * and `pinFieldGroup` is not used.
 *
 * ASKING TWICE. `confirm` (off by default, interactive only) draws a second row of the same boxes
 * under the first, in the same `length`, `masked` and `variant`, with its own visible label
 * (`pinFieldRepeat`) above it; each row is a group named by its label (with `variant="single"`
 * each one input is named by its label instead). The model is the FIRST row's digits, exactly as
 * without it, and the second row's digits are the field's own: they are never emitted. Until the
 * first row is whole the second is disabled (the recipe's `opacity-50`, out of the tab order,
 * taking nothing), and a first row a person types or pastes whole sends the focus to the second
 * row's first box. `complete` then fires ONLY when the second row is whole and the same as the
 * first, and a polite live region under it says so with a tick (`pinFieldMatch`, in
 * `--success-on-wash`). A second row that is whole and different is cleared, takes the recipe's
 * invalid edge and halo (`aria-invalid`), takes the focus back to its first box, `mismatch` fires
 * and an alert under it says so once (`pinFieldMismatch`, in `--destructive`); the box is not
 * described by the alert, which would read it a second time as the focus lands. The first
 * keystroke into the second row (a digit, a paste, Backspace or Delete) takes the invalid state
 * and the message away. Any change to the first row's digits, a person's or a value set from
 * outside, clears the second row and both lines, and a value set from outside fires nothing. The
 * second row's inputs are always `autocomplete="off"` (a password manager must not fill the
 * repeat), `autofocus` focuses the first row, `disabled` disables both, and a consumer's
 * attributes and listeners stay on the first row, except its `data-*` attributes, which every
 * input of the second row carries too (a marker that asks a password manager to keep out). Two
 * are not copied: `data-testid`, so a test id stays unique, and `data-slot`, which is the
 * component's own; other test-id conventions (`data-cy`, `data-test`) are copied like any `data-*`.
 * Inside a `FormField` the field's wiring, its
 * error included, is the first row's; the second keeps its own label and its own invalid state.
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
 * `focus()`, exposed, puts the caret where the next digit lands: the first empty box, the last
 * when every box is filled, or the one input with `variant="single"`. It does nothing, and does
 * not throw, while the field is disabled or not interactive.
 *
 * NATIVE VALIDATION is opt-in. With `required` every box of the first row is `required` (an empty
 * box fails the form's own check) and takes a one-character `pattern` (`\d` for digits,
 * `[A-Za-z0-9]` for letters and digits, `[A-Z0-9]` with `uppercase`); with `variant="single"` the
 * one input is `required`, with a `pattern` of `length` such characters (`\d{6}` for six digits)
 * and `minlength` equal to `length` beside its `maxlength` (absent when `autocomplete` is not `'off'`). A consumer's `pattern` stands in for
 * the built one on the one input; boxes keep theirs. The pattern and the lengths come ONLY with
 * `required`, so a field without it draws exactly what it drew. The pattern names the characters
 * `charset` takes and nothing else. The group's `aria-required` is what it was (a `FormField`'s,
 * or a consumer's), and the repeat row of `confirm` is never required: its own mismatch message is
 * its check.
 *
 * Attributes (`id`, `data-*`, `aria-*`) land on the group of boxes (on the one input with
 * `variant="single"`, where `name` and `form` reach the input too); `class` and `style` on the
 * outer element.
 */
defineOptions({ inheritAttrs: false });

interface PinFieldLabels {
    pinFieldGroup: string;
    pinFieldDigit: string;
    pinFieldFilled: string;
    pinFieldRepeat: string;
    pinFieldMatch: string;
    pinFieldMismatch: string;
    pinFieldCharacter: string;
    pinFieldCharactersFilled: string;
}

const props = withDefaults(
    defineProps<
        {
            /** The characters, as a string. */
            modelValue?: string | null;
            /** The number of boxes, 6 by default; 4 for a four-digit PIN. */
            length?: number;
            /** Boxes you type into (`true`), or boxes that only reflect the value (`false`). */
            interactive?: boolean;
            /** Draw a bullet for a character, and use a password input for the typed ones. */
            masked?: boolean;
            /** Focus the first empty box on mount (interactive only). */
            autofocus?: boolean;
            /** Greys the boxes out and takes them out of the tab order. */
            disabled?: boolean;
            /** The visible label above the boxes, which names the field. */
            label?: string;
            /** Overrides the eight phrases below member by member; the rest keep the contract's. */
            labels?: Partial<PinFieldLabels>;
            /**
             * The `autocomplete` of the first box (or of the one input with `variant="single"`); the
             * other boxes keep `off`. `'off'` by default. Any other value lets a whole filled code in.
             */
            autocomplete?: string;
            /**
             * `'boxes'` (one input per character, the default) or `'single'` (one input under drawn boxes,
             * which a password manager can see as one field). Ignored when not interactive.
             */
            variant?: 'boxes' | 'single';
            /**
             * Ask for the code a second time, in a second row under the first (interactive only).
             * `complete` then fires only when both rows hold the same code. Off by default.
             */
            confirm?: boolean;
            /**
             * The browser's own check: every box is `required` (an empty box fails the form) and takes
             * a one-character `pattern` of `charset`; with `variant="single"` the one input is
             * `required`, with a `pattern` of `length` such characters and `minlength` equal to
             * `length`. The repeat row of `confirm` is never required, its own mismatch message
             * being its check. Off by default.
             */
            required?: boolean;
            /**
             * With `variant="single"`, the one input's `pattern`, with or without `required`; with it,
             * it replaces the pattern built from `length`. Ignored with boxes, which keep their one
             * character.
             */
            pattern?: string;
            /**
             * The characters the boxes take: `'digits'` (the default) or `'alphanumeric'`, ASCII
             * letters and digits. `inputmode`, the native `pattern`, the paste filter and the boxes'
             * names follow it. A paste is filtered character by character, so with letters the words
             * around a code are kept: `Code: K7RX2M4Q` fills eight boxes with `CodeK7RX`.
             */
            charset?: PinFieldCharset;
            /** Upper-case letters as they are typed or pasted (alphanumeric only). Off by default. */
            uppercase?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough &
            // `name` and `form` reach the one input with `variant="single"`; the group of boxes
            // takes them too and does nothing with them (`docs/residuals.md`).
            /* @vue-ignore */ Pick<FieldPassThrough, 'name' | 'form'>
    >(),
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
        confirm: false,
        required: false,
        pattern: undefined,
        charset: 'digits',
        uppercase: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Called with the characters the boxes show after every edit, a paste or a deletion. */
    (e: 'update:modelValue', value: string): void;
    /**
     * A person finished a code by typing or pasting: called with the whole code. Never for a value
     * set from outside. With `confirm`, only once the second row holds the same code.
     */
    (e: 'complete', value: string): void;
    /** With `confirm`: the second row was filled with a different code, and has been cleared. */
    (e: 'mismatch'): void;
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
const contract = useFamilyLabels(PIN_FIELD_LABELS);

const text = computed<PinFieldLabels>(() => ({
    pinFieldGroup: contract.value.pinFieldGroup,
    pinFieldDigit: contract.value.pinFieldDigit,
    pinFieldFilled: contract.value.pinFieldFilled,
    pinFieldRepeat: contract.value.pinFieldRepeat,
    pinFieldMatch: contract.value.pinFieldMatch,
    pinFieldMismatch: contract.value.pinFieldMismatch,
    pinFieldCharacter: contract.value.pinFieldCharacter,
    pinFieldCharactersFilled: contract.value.pinFieldCharactersFilled,
    // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
    ...Object.fromEntries(Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined)),
}));

const labelId = useId();
const fallbackInputId = useId();
const repeatLabelId = useId();
const repeatInputId = useId();

/** One input under the boxes: only for a field a person types into. */
const isSingle = computed(() => props.interactive && props.variant === 'single');

/** The field takes letters as well as digits. */
const alphanumeric = computed(() => props.charset === 'alphanumeric');
/** What `charset` and `uppercase` keep of a typed, pasted or stored text: the one judge. */
const keep = (raw: string): string =>
    filterPinFieldText(raw, { charset: props.charset, uppercase: props.uppercase });
/** A phone's keyboard: the number pad for digits, a text keyboard for letters. */
const inputMode = computed(() => (alphanumeric.value ? 'text' : 'numeric'));
/**
 * With letters, every input is kept from capitalising (or made to, with `uppercase`) and from
 * correcting a one-character box. Empty for digits, so the markup is what it was.
 */
const letterAttrs = computed((): Record<string, string> => {
    if (!alphanumeric.value) return {};
    return {
        autocapitalize: props.uppercase ? 'characters' : 'off',
        autocorrect: 'off',
        spellcheck: 'false',
    };
});
/** The one-character native pattern of the field's `charset`. */
const characterPattern = computed(() =>
    pinFieldCharacterPattern({ charset: props.charset, uppercase: props.uppercase }),
);
/** A box's accessible name: a digit's, or a character's when the field takes letters. */
const boxName = (index: number): string =>
    formatLabel(alphanumeric.value ? text.value.pinFieldCharacter : text.value.pinFieldDigit, {
        position: index + 1,
        total: props.length,
    });

/** The model as it was stored, whatever it is. */
const stored = computed(() => props.modelValue ?? '');
/**
 * The characters the boxes can show: the stored characters `charset` keeps, closed up (and
 * upper-cased with `uppercase`), as many as there are boxes.
 */
const digits = computed(() => keep(stored.value).slice(0, props.length));
/** The one box in the tab order: the first empty one, or the last when the code is whole. */
const tabStop = computed(() => Math.min(digits.value.length, props.length - 1));

const readout = computed(() =>
    !props.masked && digits.value
        ? digits.value
        : formatLabel(
              alphanumeric.value ? text.value.pinFieldCharactersFilled : text.value.pinFieldFilled,
              {
                  filled: digits.value.length,
                  total: props.length,
              },
          ),
);

const inputs: (HTMLInputElement | null)[] = [];

// --- The second row (`confirm`). Its digits are the field's own, never the model. ---

/** Which row a box handler serves: the first (the model) or the second (`confirm`). */
type Row = 'first' | 'repeat';

/** A second row is drawn only for a field a person types into. */
const confirming = computed(() => props.confirm && props.interactive);
/**
 * The second row is drawn from a list of none or one rather than behind `v-if`: a `v-if` leaves its
 * comment in the markup when it draws nothing, and without `confirm` the markup is what it was,
 * byte for byte (`PinField.base.test.ts`, `PinField.field.test.ts`). A list's anchors are empty
 * text, which the markup does not show.
 */
const repeatRows = computed<Row[]>(() => (confirming.value ? ['repeat'] : []));
/** The second row's digits, dense from the left like the model. */
const repeat = ref('');
/** The second row was filled with a different code and has not been typed into since. */
const mismatched = ref(false);
const repeatInputs: (HTMLInputElement | null)[] = [];
/** The second one input; a function ref, since the row is drawn from a list. */
const repeatSingle: { el: HTMLInputElement | null } = { el: null };
/** The second row takes nothing until the first is whole. */
const repeatDisabled = computed(() => isDisabled.value || digits.value.length < props.length);
const repeatTabStop = computed(() => Math.min(repeat.value.length, props.length - 1));
/** Both rows whole and the same. */
const matched = computed(
    () => confirming.value && !repeatDisabled.value && repeat.value === digits.value,
);

// Any change to the first row's digits, a person's or one from outside, starts the second over.
watch(digits, () => {
    repeat.value = '';
    mismatched.value = false;
});

/** The digits a row's boxes show. */
const rowDigits = (row: Row): string => (row === 'first' ? digits.value : repeat.value);

async function focusBox(index: number, row: Row = 'first'): Promise<void> {
    // After the render the model change causes: the box may not exist or be enabled before it.
    await nextTick();
    if (row === 'repeat' && isSingle.value) {
        repeatSingle.el?.focus();
        return;
    }
    const box = (row === 'first' ? inputs : repeatInputs)[
        Math.max(0, Math.min(index, props.length - 1))
    ];
    box?.focus();
}

/**
 * A person changed the second row. Whole and the same as the first: `complete`. Whole and
 * different: cleared, marked, the focus back on its first box and `mismatch`.
 */
function commitRepeat(next: string, focusAt: number): void {
    if (next === repeat.value) {
        void focusBox(focusAt, 'repeat');
        return;
    }
    if (next.length < props.length) {
        repeat.value = next;
        void focusBox(focusAt, 'repeat');
        return;
    }
    if (next === digits.value) {
        repeat.value = next;
        emit('complete', next);
        void focusBox(focusAt, 'repeat');
        return;
    }
    repeat.value = '';
    mismatched.value = true;
    emit('mismatch');
    void focusBox(0, 'repeat');
}

/**
 * A person finished the first row with `confirm` on: no `complete` yet, the second row is next.
 * Says whether it did, so the caller does not also focus within the first row.
 */
function firstRowWhole(next: string): boolean {
    if (!confirming.value || next.length !== props.length) return false;
    void focusBox(0, 'repeat');
    return true;
}

/** A person changed the digits: say so, and say `complete` if it made a whole code. */
function commit(next: string, focusAt: number, row: Row = 'first'): void {
    if (row === 'repeat') {
        commitRepeat(next, focusAt);
        return;
    }
    if (next !== stored.value) {
        emit('update:modelValue', next);
        if (next.length === props.length) {
            if (firstRowWhole(next)) return;
            emit('complete', next);
        }
    }
    void focusBox(focusAt);
}

/** Puts `pasted` over the digits from the box `index`, keeping what follows it. */
function spread(pasted: string, index: number, row: Row = 'first'): void {
    const held = rowDigits(row);
    const at = Math.min(index, held.length);
    const next = (held.slice(0, at) + pasted + held.slice(at + pasted.length)).slice(
        0,
        props.length,
    );
    commit(next, at + pasted.length, row);
}

/** A box of this row takes nothing now. The first keystroke into the second takes its mark away. */
function refused(row: Row): boolean {
    if (row === 'first') return isDisabled.value;
    if (repeatDisabled.value) return true;
    mismatched.value = false;
    return false;
}

// --- An input method's composition. ---

/**
 * The input an input method is composing in, and what it shows when the composition is dropped;
 * `null` while none is. A text keyboard composes Latin text on a phone, and an East Asian input
 * method composes on any keyboard: until the composition ends the field takes nothing, moves no
 * focus and writes nothing into the input, because writing the value of a composing input doubles
 * or loses characters.
 */
let composing: { input: HTMLInputElement; shown: () => string } | null = null;
/** The timer that forgets `composed`, cleared if the field leaves the page first. */
let forget: ReturnType<typeof setTimeout> | undefined;
/**
 * The input a composition just ended in and the value it was left with. Safari fires a plain
 * `input` after `compositionend` that repeats it, and that one is not taken a second time.
 */
let composed: { input: HTMLInputElement; value: string } | null = null;

function isComposing(event: Event): boolean {
    return composing !== null || (event as InputEvent | KeyboardEvent).isComposing === true;
}

/** Whether an input event only repeats the composition that just ended. */
function repeatsComposition(event: Event): boolean {
    const last = composed;
    composed = null;
    const input = event.target as HTMLInputElement;
    return last !== null && last.input === input && last.value === input.value;
}

function onCompositionStart(event: CompositionEvent, shown: () => string): void {
    composing = { input: event.target as HTMLInputElement, shown };
    composed = null;
}

/**
 * Drops a composition that never reported its end: the input blurred under it, or the field was
 * disabled. A composition that did not end produced no character, so nothing is taken, and the
 * input shows what it showed before it began.
 */
function dropComposition(): void {
    if (composing === null) return;
    const { input, shown } = composing;
    composing = null;
    input.value = shown();
}

function onCompositionBlur(event: FocusEvent): void {
    if (composing?.input === event.target) dropComposition();
}

watch([isDisabled, repeatDisabled], ([first, second]) => {
    if (first || second) dropComposition();
});

onBeforeUnmount(() => clearTimeout(forget));

/** The composed text is taken once, by the handler an `input` would have run. */
function onCompositionEnd(event: CompositionEvent, take: (event: Event) => void): void {
    composing = null;
    take(event);
    const input = event.target as HTMLInputElement;
    const left = { input, value: input.value };
    composed = left;
    // Only the event Safari fires straight after repeats it; a later keystroke is new.
    clearTimeout(forget);
    forget = setTimeout(() => {
        if (composed === left) composed = null;
    });
}

/** An input event the field leaves alone: one inside a composition, or one repeating its end. */
function composingInput(event: Event): boolean {
    return isComposing(event) || repeatsComposition(event);
}

function onInput(index: number, event: Event, row: Row = 'first'): void {
    if (composingInput(event) || refused(row)) {
        return;
    }
    const held = rowDigits(row);
    const box = event.target as HTMLInputElement;
    const typed = keep(box.value);
    if (box.value !== '' && typed === '') {
        // Outside `charset`: put back what the box held. The model did not change, so nothing
        // re-renders the box, and the character would stay standing in it.
        box.value = held[index] ?? '';
        return;
    }
    if (typed.length === 1 && box.value !== typed) {
        // The kept character differs from the typed one (`a` kept as `A`): write it back, since a
        // box that already held `A` changes no model and nothing would re-render it.
        box.value = typed;
    }
    if (typed.length > 1) {
        spread(typed, index, row);
        return;
    }
    const at = Math.min(index, held.length);
    if (typed === '') {
        // A box emptied: its digit goes and the ones after it close up.
        commit(held.slice(0, index) + held.slice(index + 1), index, row);
        return;
    }
    const next = held.slice(0, at) + typed + held.slice(at + 1);
    commit(next, at + 1, row);
}

function onPaste(index: number, event: ClipboardEvent, row: Row = 'first'): void {
    // Ignored while composing, its default not prevented: what the browser pastes into the
    // composition is taken, filtered, when the composition ends.
    if (isComposing(event) || refused(row)) {
        return;
    }
    event.preventDefault();
    const pasted = keep(event.clipboardData?.getData('text') ?? '');
    if (pasted !== '') {
        spread(pasted, index, row);
    }
}

function onKeydown(index: number, event: KeyboardEvent, row: Row = 'first'): void {
    if (isComposing(event)) {
        return; // The input method's own key: no focus moves while it composes.
    }
    const deleting = event.key === 'Backspace' || event.key === 'Delete';
    if (row === 'first' ? isDisabled.value : deleting ? refused(row) : repeatDisabled.value) {
        return;
    }
    if (deleting) {
        if (rowDigits(row)[index] !== undefined) {
            return; // A filled box: the input event takes its digit out.
        }
        // An empty box. A stored value that draws as less than it holds (or as nothing at
        // all) is put right here, because there is no other keystroke that reaches it.
        if (row === 'first' && stored.value !== digits.value) {
            emit('update:modelValue', digits.value);
        }
        if (event.key === 'Backspace' && index > 0) {
            event.preventDefault();
            void focusBox(index - 1, row);
        }
        return;
    }
    if (event.key === 'ArrowLeft' && index > 0) {
        event.preventDefault();
        void focusBox(index - 1, row);
    } else if (event.key === 'ArrowRight' && index < props.length - 1) {
        event.preventDefault();
        void focusBox(index + 1, row);
    }
}

/** A box takes the focus with its digit selected, so the next digit replaces it. */
function onFocus(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
}

/**
 * Puts the caret in the field: the first empty box, the last when every box is filled, or the one
 * input with `variant="single"`. Does nothing while the field is disabled or not interactive.
 */
function focus(): void {
    if (!props.interactive || isDisabled.value) return;
    if (isSingle.value) {
        singleInput.value?.focus();
    } else {
        inputs[tabStop.value]?.focus();
    }
}

defineExpose({ focus });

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

/** A `data-*` attribute the repeat row copies: every one but the test id and the slot. */
function copiedToRepeat(key: string): boolean {
    return key.startsWith('data-') && key !== 'data-testid' && key !== 'data-slot';
}

/**
 * What the repeat row takes of a consumer's attributes: every `data-*` one, so a marker that tells
 * a password manager to leave the field alone reaches both rows. Except `data-testid`, which was
 * unique on the field and must not repeat on the repeat inputs, and `data-slot`, which is the
 * component's own. Nothing else: the repeat row's `id`, name, `aria-*`, `autocomplete` and
 * listeners are its own.
 */
const repeatDataAttrs = computed(() =>
    Object.fromEntries(Object.entries(groupAttrs.value).filter(([key]) => copiedToRepeat(key))),
);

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

/**
 * The browser's own check on the one input. Only with `required`, so a field without it draws
 * what it drew; a consumer's `pattern` stands in for the one built from `length`.
 */
const singleValidity = computed<Record<string, unknown>>(() => {
    if (!props.required) return props.pattern === undefined ? {} : { pattern: props.pattern };
    return {
        required: true,
        pattern: props.pattern ?? `${characterPattern.value}{${props.length}}`,
        minlength: props.length,
    };
});

/** The browser's own check on each box of the first row: one character, and none left empty. */
const boxValidity = computed<Record<string, unknown>>(() =>
    props.required ? { required: true, pattern: characterPattern.value } : {},
);

/** The caret stays at the end, where the next digit lands. */
function caretToEnd(input: HTMLInputElement): void {
    const end = input.value.length;
    input.setSelectionRange?.(end, end);
}

function onSingleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (isDisabled.value || composingInput(event)) {
        return;
    }
    const typed = keep(input.value).slice(0, props.length);
    // Anything outside `charset` is put back, and a kept letter upper-cased: the model may not
    // change, and then nothing re-renders the input.
    if (input.value !== typed) {
        input.value = typed;
    }
    if (typed !== stored.value && typed !== digits.value) {
        emit('update:modelValue', typed);
        if (typed.length === props.length && !firstRowWhole(typed)) {
            emit('complete', typed);
        }
    }
    caretToEnd(input);
}

function onSingleKeydown(event: KeyboardEvent): void {
    if (isDisabled.value || isComposing(event)) {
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
    if (isDisabled.value || isComposing(event)) {
        return;
    }
    event.preventDefault();
    const input = event.target as HTMLInputElement;
    const pasted = keep(event.clipboardData?.getData('text') ?? '');
    const next = (pasted.length >= props.length ? pasted : digits.value + pasted).slice(
        0,
        props.length,
    );
    input.value = next;
    if (pasted !== '' && next !== stored.value && next !== digits.value) {
        emit('update:modelValue', next);
        if (next.length === props.length && !firstRowWhole(next)) {
            emit('complete', next);
        }
    }
    caretToEnd(input);
}

/** The second one input (`confirm` with `variant="single"`): typing, as the first takes it. */
function onRepeatSingleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (composingInput(event) || refused('repeat')) {
        return;
    }
    const typed = keep(input.value).slice(0, props.length);
    if (input.value !== typed) {
        input.value = typed;
    }
    commitRepeat(typed, typed.length);
    caretToEnd(input);
}

function onRepeatSingleKeydown(event: KeyboardEvent): void {
    if (isComposing(event)) return;
    if (event.key === 'Backspace' || event.key === 'Delete') {
        refused('repeat');
    }
}

/** A paste into the second one input: appended, or a whole code over what it holds. */
function onRepeatSinglePaste(event: ClipboardEvent): void {
    if (isComposing(event) || refused('repeat')) {
        return;
    }
    event.preventDefault();
    const input = event.target as HTMLInputElement;
    const pasted = keep(event.clipboardData?.getData('text') ?? '');
    const next = (pasted.length >= props.length ? pasted : repeat.value + pasted).slice(
        0,
        props.length,
    );
    input.value = next;
    if (pasted !== '') {
        commitRepeat(next, next.length);
    }
    caretToEnd(input);
}

/**
 * Focus, a press, a released key (an arrow, Home, a Shift selection) and a selection all put the
 * caret back at the end. The caret is invisible, so the next digit must always append; a press
 * places the caret after the focus event, and an arrow fires no focus at all.
 */
function onSingleCaret(event: Event): void {
    // A caret moved under a composition would end it or move it: it waits for the end.
    if (isComposing(event)) return;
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
 * `paste`, `focus`, `click`, `keyup`, `select`, `blur`, `compositionstart` and `compositionend`
 * run after a consumer's on the same event. A function rather than a `computed`, so a listener a
 * consumer adds later is seen.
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
        onBlur: onCompositionBlur as Listener,
        onCompositionstart: ((event: CompositionEvent) =>
            onCompositionStart(event, () => digits.value)) as Listener,
        onCompositionend: ((event: CompositionEvent) =>
            onCompositionEnd(event, onSingleInput)) as Listener,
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

/**
 * The line that says the codes match, on the page (empty) before it speaks, so a screen reader is
 * already listening: the plain on-wash success ink, as a toned stat tile's value
 * draws it, held by the plain `--success-on-wash` pairs on the page, a card and a popover.
 */
const CONFIRM_MATCH = 'text-success-on-wash flex items-center gap-1.5 text-sm';
/** The tick beside it, decoration in the line's own ink. */
const CONFIRM_MATCH_ICON = 'size-4 shrink-0';
/** The mismatch message: a form field's error line, `--destructive` on the page, a card or a popover. */
const CONFIRM_MISMATCH = 'text-destructive text-sm';
</script>

<template>
    <div
        data-slot="form-field"
        :class="cn('grid content-start gap-1.5', props.class)"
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
                v-bind="{
                    ...letterAttrs,
                    ...singleAttrs(),
                    ...fieldControlAttrs(true),
                    ...singleValidity,
                }"
                :id="singleId"
                ref="singleInput"
                :type="props.masked ? 'password' : 'text'"
                :inputmode="inputMode"
                :maxlength="props.autocomplete !== 'off' ? undefined : props.length"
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
                    v-bind="{ ...letterAttrs, ...fieldBoxAttrs(index), ...boxValidity }"
                    :key="index"
                    :ref="(el) => (inputs[index] = el as HTMLInputElement | null)"
                    data-slot="input"
                    :type="props.masked ? 'password' : 'text'"
                    :inputmode="inputMode"
                    :autocomplete="index === 0 ? props.autocomplete : 'off'"
                    :maxlength="index === 0 && props.autocomplete !== 'off' ? undefined : 1"
                    :value="digits[index] ?? ''"
                    :disabled="isDisabled"
                    :tabindex="index === tabStop ? 0 : -1"
                    :aria-label="boxName(index)"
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
                    @blur="onCompositionBlur"
                    @compositionstart="onCompositionStart($event, () => digits[index] ?? '')"
                    @compositionend="onCompositionEnd($event, (end) => onInput(index, end))"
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
        <div v-for="row in repeatRows" :key="row" data-slot="pin-field-repeat" class="grid gap-1.5">
            <Label :id="repeatLabelId" :for="isSingle ? repeatInputId : undefined">{{
                text.pinFieldRepeat
            }}</Label>
            <div v-if="isSingle" class="relative flex w-fit gap-2">
                <input
                    v-bind="{ ...letterAttrs, ...repeatDataAttrs }"
                    :id="repeatInputId"
                    :ref="(el) => (repeatSingle.el = el as HTMLInputElement | null)"
                    :type="props.masked ? 'password' : 'text'"
                    :inputmode="inputMode"
                    :maxlength="props.length"
                    autocomplete="off"
                    spellcheck="false"
                    :value="repeat"
                    :disabled="repeatDisabled"
                    :aria-invalid="mismatched ? 'true' : undefined"
                    :class="cn(BOX_SINGLE_INPUT, BOX_SINGLE_INPUT_DISABLED)"
                    @input="onRepeatSingleInput"
                    @keydown="onRepeatSingleKeydown"
                    @paste="onRepeatSinglePaste"
                    @focus="onSingleCaret"
                    @click="onSingleCaret"
                    @keyup="onSingleCaret"
                    @select="onSingleCaret"
                    @blur="onCompositionBlur"
                    @compositionstart="onCompositionStart($event, () => repeat)"
                    @compositionend="onCompositionEnd($event, onRepeatSingleInput)"
                />
                <span
                    v-for="(_, index) in length"
                    :key="index"
                    data-pin-box
                    data-slot="input"
                    aria-hidden="true"
                    :aria-invalid="mismatched ? 'true' : undefined"
                    :class="
                        cn(
                            BOX_SINGLE,
                            index === repeatTabStop && BOX_SINGLE_CURRENT,
                            repeatDisabled && 'opacity-50',
                            FIELD_INVALID_BOX,
                            index === repeatTabStop && FIELD_INVALID_SINGLE_CURRENT,
                        )
                    "
                >
                    <template v-if="repeat[index] !== undefined">{{
                        props.masked ? '•' : repeat[index]
                    }}</template>
                </span>
            </div>
            <div v-else role="group" :aria-labelledby="repeatLabelId" class="flex gap-2">
                <input
                    v-for="(_, index) in length"
                    v-bind="{ ...letterAttrs, ...repeatDataAttrs }"
                    :key="index"
                    :ref="(el) => (repeatInputs[index] = el as HTMLInputElement | null)"
                    data-slot="input"
                    :type="props.masked ? 'password' : 'text'"
                    :inputmode="inputMode"
                    autocomplete="off"
                    maxlength="1"
                    :value="repeat[index] ?? ''"
                    :disabled="repeatDisabled"
                    :tabindex="index === repeatTabStop ? 0 : -1"
                    :aria-label="boxName(index)"
                    :aria-invalid="mismatched ? 'true' : undefined"
                    :class="cn(BOX_INPUT, FIELD_INVALID_BOX, FIELD_INVALID_FOCUS)"
                    @input="onInput(index, $event, 'repeat')"
                    @paste="onPaste(index, $event, 'repeat')"
                    @keydown="onKeydown(index, $event, 'repeat')"
                    @focus="onFocus"
                    @blur="onCompositionBlur"
                    @compositionstart="onCompositionStart($event, () => repeat[index] ?? '')"
                    @compositionend="
                        onCompositionEnd($event, (end) => onInput(index, end, 'repeat'))
                    "
                />
            </div>
            <p data-slot="pin-field-match" aria-live="polite" :class="CONFIRM_MATCH">
                <template v-if="matched"
                    ><CheckIcon :class="CONFIRM_MATCH_ICON" />{{ text.pinFieldMatch }}</template
                >
            </p>
            <p
                v-if="mismatched"
                data-slot="pin-field-mismatch"
                role="alert"
                :class="CONFIRM_MISMATCH"
            >
                {{ text.pinFieldMismatch }}
            </p>
        </div>
    </div>
</template>
