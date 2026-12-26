import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type {
    ClipboardEvent,
    ComponentPropsWithRef,
    CompositionEvent,
    FocusEvent,
    FormEvent,
    InputHTMLAttributes,
    KeyboardEvent,
    MouseEvent,
    Ref,
    SyntheticEvent,
} from 'react';
import {
    PIN_FIELD_LABELS,
    filterPinFieldText,
    formatLabel,
    pinFieldCharacterPattern,
} from '@noix-dev/brix-core';
import type { PinFieldCharset } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import {
    FormFieldContext,
    useFormFieldContext,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
import { CheckIcon } from '../icon';
import { Label } from '../label';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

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

/** Which row a box handler serves: the first (the value) or the second (`confirm`). */
type Row = 'first' | 'repeat';

export type PinFieldProps = Omit<
    ComponentPropsWithRef<'div'>,
    'defaultValue' | 'onChange' | 'children'
> & {
    /** The characters, as a string. */
    value?: string | null;
    /** The characters the field starts with while it keeps its own. */
    defaultValue?: string | null;
    /** Called with the characters the boxes show after every edit, a paste or a deletion. */
    onValueChange?: (value: string) => void;
    /**
     * A person finished a code by typing or pasting: called with the whole code. Never for a value
     * set from outside. With `confirm`, only once the second row holds the same code.
     */
    onComplete?: (value: string) => void;
    /** With `confirm`: the second row was filled with a different code, and has been cleared. */
    onMismatch?: () => void;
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
    autoComplete?: string;
    /**
     * `'boxes'` (one input per character, the default) or `'single'` (one input under drawn boxes,
     * which a password manager can see as one field). Ignored when not interactive.
     */
    variant?: 'boxes' | 'single';
    /**
     * Ask for the code a second time, in a second row under the first (interactive only).
     * `onComplete` then fires only when both rows hold the same code. Off by default.
     */
    confirm?: boolean;
    /** The name of the one input with `variant="single"`; not drawn with boxes. */
    name?: string;
    /**
     * The browser's own check: every box is `required` (an empty box fails the form) and takes
     * a one-character `pattern` of `charset`; with `variant="single"` the one input is
     * `required`, with a `pattern` of `length` such characters and `minLength` equal to
     * `length`. The repeat row of `confirm` is never required, its own mismatch message being
     * its check. Off by default.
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
    /**
     * Filled with `{ focus() }`, the twin of the Vue family's exposed `focus`: it puts the caret
     * in the first empty box, the last when every box is filled, or the one input with
     * `variant="single"`, and does nothing while the field is disabled or not interactive. `ref`
     * stays on the group of boxes (on the row with `variant="single"`).
     */
    focusRef?: Ref<{ focus(): void }>;
};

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
 * kept as another (`a` as `A`) shows the kept one, because React puts a controlled input back to
 * its value after every input. With letters every input takes
 * `inputMode="text"`, `autoCapitalize` (`characters` with `uppercase`, `off` without, so a phone
 * does not capitalise each one-character box), `autoCorrect="off"` and `spellCheck={false}`; with
 * digits none of those is written and `inputMode` stays `numeric`. The boxes are then named by
 * `pinFieldCharacter` and the readout counts with `pinFieldCharactersFilled`.
 *
 * `onComplete` is for a person finishing a code, and ONLY for that: it fires from the typing and
 * pasting paths, never from the value changing from outside, so a form that is seeded or reset
 * with a whole code does not behave as if someone had just entered it. It fires when what a
 * person did changed the value to a whole code, so typing the digit a box already holds,
 * which changes nothing, fires nothing. It fires for what the person did whatever a parent then
 * does with the value: a controlled field whose parent refuses the change still reports it, as
 * the Vue twin's event does, and keeps showing the parent's value.
 *
 * A VALUE THE FIELD WOULD NOT ITSELF HAVE PRODUCED is shown as far as the boxes can show it,
 * and left alone until a person acts. Longer than `length`: the first digits are drawn, and
 * the model keeps its length until a person edits (the next edit takes the rest with it).
 * Shorter: the boxes fill from the left and typing continues from where it stops. With
 * non-digits in it (`12ab34`): the digits are drawn, closed up, as `1234`. Without any digit,
 * or empty: empty boxes. The model is not rewritten on mount, since that would make a pristine
 * form dirty and silently drop what a form was seeded with. EVERY ONE OF THESE CAN BE LEFT: a
 * digit typed or deleted reports the value the boxes show, and so does Backspace or Delete in an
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
 * AUTOCOMPLETE. `autoComplete` (`'off'` by default) lands on the first box only, and the others
 * keep `off`. When it is not `'off'` the first box drops `maxlength="1"`, so a whole code a
 * password manager or the platform fills arrives in it and spreads through the paste path.
 *
 * ONE INPUT INSTEAD OF BOXES. `variant="single"` (interactive only) draws one real `<input>`
 * (`maxlength` the length (dropped when `autocomplete` is not `'off'`; the filter then cuts a whole
 * code that arrives as input to the length), `inputmode="numeric"`, a password input when masked) lying over the
 * row, transparent, before the boxes, which are then `aria-hidden` spans drawn from the value in
 * the interactive box look. To assistive technology and to a password manager it is one field:
 * named by `label` through `<label htmlFor>`, or by `pinFieldGroup` when nothing else names it,
 * with no group. Props that are not the field's own (`id`, `name`, `aria-*`, `data-*`, handlers)
 * land on that input, a consumer's handler running before the field's own, so a `FormField` names
 * it; a consumer's `aria-label` wins, and an `aria-labelledby` or an `id` stands the contract's
 * name down (an empty or blank `aria-label` or `aria-labelledby` does not). A consumer who passes
 * `id` owes the `<label htmlFor>` that points at it: the field cannot see one, and without it the
 * input has no name. The ref lands on the row. The box where the next digit lands (the first empty one,
 * or the last) draws the focus ring while the input matches `:focus-visible`, and the caret is
 * kept at the end (on focus, a press, a released key, a selection and after every input), so the
 * next digit always appends. Typing and an autofill arrive as input; a paste is cancelled and its
 * digits, filtered first and cut to the length after, are appended, so `123 456` fills six boxes;
 * a paste of at least `length` digits replaces the value instead, so a full code can be pasted
 * over. Digits are kept, anything else is put back, and `onComplete` fires when what a person did makes
 * a whole code, never for a value set from outside. Backspace takes the last digit, and in an empty input puts right a stored value
 * that draws as nothing. Whether a given password manager offers to fill it has not been
 * verified.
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
 * each one input is named by its label instead). The value is the FIRST row's digits, exactly as
 * without it, and the second row's digits are the field's own: they are never reported. Until the
 * first row is whole the second is disabled (the recipe's `opacity-50`, out of the tab order,
 * taking nothing), and a first row a person types or pastes whole sends the focus to the second
 * row's first box. `onComplete` then fires ONLY when the second row is whole and the same as the
 * first, and a polite live region under it says so with a tick (`pinFieldMatch`, in
 * `--success-on-wash`). A second row that is whole and different is cleared, takes the recipe's
 * invalid edge and halo (`aria-invalid`), takes the focus back to its first box, `onMismatch`
 * fires and an alert under it says so once (`pinFieldMismatch`, in `--destructive`); the box is
 * not described by the alert, which would read it a second time as the focus lands. The first
 * keystroke into the second row (a digit, a paste, Backspace or Delete) takes the invalid state
 * and the message away. Any change to the first row's digits, a person's or a value set from
 * outside, clears the second row and both lines, and a value set from outside fires nothing. The
 * second row's inputs are always `autoComplete="off"` (a password manager must not fill the
 * repeat), `autofocus` focuses the first row, `disabled` disables both, and a consumer's props and
 * handlers stay on the first row, except its `data-*` props, which every input of the second row
 * carries too (a marker that asks a password manager to keep out). Two are not copied:
 * `data-testid`, so a test id stays unique, and `data-slot`, which is the component's own; other
 * test-id conventions (`data-cy`, `data-test`) are copied like any `data-*`. Inside a `FormField`
 * the field's wiring, its error included, is the first row's; the second keeps its own label and its own invalid state.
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
 * `focusRef` is the twin of the Vue family's exposed `focus`: a ref filled with `{ focus() }`,
 * since `ref` stays on the group of boxes (on the row with `variant="single"`). Its `focus()` puts the caret where the next digit lands: the first empty box, the last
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
 * Props that are not the field's own (`id`, `data-*`, `aria-*`) land on the group of boxes (on
 * the one input with `variant="single"`); `className` and `style` on the outer element.
 */
export function PinField(props: PinFieldProps) {
    // The surrounding `FormField`; the PIN field renders its own parts outside it (below). Inside it,
    // what the field supplies is taken out of the consumer's props, so spreading it too is harmless.
    const field = useFormFieldContext();
    const {
        value,
        defaultValue,
        onValueChange,
        onComplete,
        onMismatch,
        length = 6,
        interactive = true,
        masked = true,
        autofocus = false,
        disabled: ownDisabled = false,
        label,
        labels,
        autoComplete = 'off',
        variant = 'boxes',
        confirm = false,
        name,
        required = false,
        pattern,
        charset = 'digits',
        uppercase = false,
        focusRef,
        className,
        style,
        ...rest
    } = withoutFieldWiring(props, field);
    const contract = useFamilyLabels(PIN_FIELD_LABELS);
    const disabled = ownDisabled || Boolean(field?.disabled);
    const warnedInField = useRef(false);
    useEffect(() => {
        if (warnedInField.current || !field || !label || process.env.NODE_ENV === 'production')
            return;
        warnedInField.current = true;
        console.warn(
            'Warning: a `PinField` inside a `FormField` was given its own `label`.\n\n' +
                'The field draws it; the PIN field ignores its own. Give it to the field.',
        );
    }, [field, label]);
    const [model, setModel] = useControllableState<string>({
        // `null` is a controlled, empty field: an API sends it for a code not yet set.
        value: value === null ? '' : value,
        defaultValue: defaultValue ?? '',
        onChange: onValueChange,
    });

    const text: PinFieldLabels = {
        pinFieldGroup: contract.pinFieldGroup,
        pinFieldDigit: contract.pinFieldDigit,
        pinFieldFilled: contract.pinFieldFilled,
        pinFieldRepeat: contract.pinFieldRepeat,
        pinFieldMatch: contract.pinFieldMatch,
        pinFieldMismatch: contract.pinFieldMismatch,
        pinFieldCharacter: contract.pinFieldCharacter,
        pinFieldCharactersFilled: contract.pinFieldCharactersFilled,
        // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
        ...Object.fromEntries(Object.entries(labels ?? {}).filter(([, v]) => v !== undefined)),
    };

    const labelId = useId();
    const fallbackInputId = useId();
    const repeatLabelId = useId();
    const repeatInputId = useId();
    /** One input under the boxes: only for a field a person types into. */
    const isSingle = interactive && variant === 'single';

    /** The field takes letters as well as digits. */
    const alphanumeric = charset === 'alphanumeric';
    /** What `charset` and `uppercase` keep of a typed, pasted or stored text: the one judge. */
    const keep = (raw: string): string => filterPinFieldText(raw, { charset, uppercase });
    /** A phone's keyboard: the number pad for digits, a text keyboard for letters. */
    const inputMode = alphanumeric ? 'text' : 'numeric';
    /**
     * With letters, every input is kept from capitalising (or made to, with `uppercase`) and from
     * correcting a one-character box. Empty for digits, so the markup is what it was.
     */
    const letterProps: InputHTMLAttributes<HTMLInputElement> = alphanumeric
        ? {
              autoCapitalize: uppercase ? 'characters' : 'off',
              autoCorrect: 'off',
              spellCheck: false,
          }
        : {};
    /** The one-character native pattern of the field's `charset`. */
    const characterPattern = pinFieldCharacterPattern({ charset, uppercase });
    /** A box's accessible name: a digit's, or a character's when the field takes letters. */
    const boxName = (index: number): string =>
        formatLabel(alphanumeric ? text.pinFieldCharacter : text.pinFieldDigit, {
            position: index + 1,
            total: length,
        });
    /** An attribute given as an empty or blank string names nothing, so it counts as not given. */
    const givenName = (value: string | undefined): value is string =>
        value !== undefined && value.trim() !== '';

    /** The model as it was stored, whatever it is. */
    const stored = model;
    /**
     * The characters the boxes can show: the stored characters `charset` keeps, closed up (and
     * upper-cased with `uppercase`), as many as there are boxes.
     */
    const digits = keep(stored).slice(0, length);
    /** The one box in the tab order: the first empty one, or the last when the code is whole. */
    const tabStop = Math.min(digits.length, length - 1);

    const readout =
        !masked && digits
            ? digits
            : formatLabel(alphanumeric ? text.pinFieldCharactersFilled : text.pinFieldFilled, {
                  filled: digits.length,
                  total: length,
              });

    const inputs = useRef<(HTMLInputElement | null)[]>([]);

    // --- The second row (`confirm`). Its digits are the field's own, never the value. ---

    /** A second row is drawn only for a field a person types into. */
    const confirming = confirm && interactive;
    /** The second row's digits, dense from the left like the value. */
    const [repeat, setRepeat] = useState('');
    /** The second row was filled with a different code and has not been typed into since. */
    const [mismatched, setMismatched] = useState(false);
    // Any change to the first row's digits, a person's or one from outside, starts the second over.
    const [seenDigits, setSeenDigits] = useState(digits);
    if (seenDigits !== digits) {
        setSeenDigits(digits);
        setRepeat('');
        setMismatched(false);
    }
    const repeatInputs = useRef<(HTMLInputElement | null)[]>([]);
    const repeatSingle = useRef<HTMLInputElement | null>(null);
    /** The second row takes nothing until the first is whole. */
    const repeatDisabled = disabled || digits.length < length;
    const repeatTabStop = Math.min(repeat.length, length - 1);
    /** Both rows whole and the same. */
    const matched = confirming && !repeatDisabled && repeat === digits;
    /** The digits a row's boxes show. */
    const rowDigits = (row: Row): string => (row === 'first' ? digits : repeat);

    // Where focus goes once the render this change causes is on the page: the box may not exist
    // or be enabled before it. Every request is a new object, so a parent that refuses the change
    // (and so changes nothing) still gets the focus moved, as the Vue twin does.
    const [focusRequest, setFocusRequest] = useState<{ at: number; row: Row } | null>(null);

    // --- An input method's composition. ---

    /**
     * The input an input method is composing in, and the text it holds so far; `null` while none
     * is. A text keyboard composes Latin text on a phone, and an East Asian input method composes
     * on any keyboard: until the composition ends the field takes nothing, moves no focus and
     * writes nothing into the input, because writing the value of a composing input doubles or
     * loses characters. The composing input shows this text in place of its value: a controlled
     * input is put back to its value after every `input`, and putting it back under a composition
     * would end it. Keyed `first-2`, `repeat-0`, `single` or `repeat-single`. A composition event
     * is discrete, so its update is on the page before the next event arrives.
     */
    const [draft, setDraft] = useState<{ input: string; text: string } | null>(null);
    /** What the input `key` shows: the text being composed in it, or `value`. */
    const drawn = (key: string, value: string): string =>
        draft !== null && draft.input === key ? draft.text : value;
    // A composition that never reported its end is dropped once its input is disabled: it produced
    // no character, so nothing is taken, and the input shows its value again.
    if (draft !== null && (draft.input.startsWith('repeat') ? repeatDisabled : disabled)) {
        setDraft(null);
    }

    useEffect(() => {
        if (focusRequest === null) return;
        if (focusRequest.row === 'repeat' && isSingle) {
            repeatSingle.current?.focus();
            return;
        }
        (focusRequest.row === 'first' ? inputs : repeatInputs).current[focusRequest.at]?.focus();
    }, [focusRequest, isSingle]);

    function focusBox(index: number, row: Row = 'first'): void {
        setFocusRequest({ at: Math.max(0, Math.min(index, length - 1)), row });
    }

    /**
     * A person changed the second row. Whole and the same as the first: `onComplete`. Whole and
     * different: cleared, marked, the focus back on its first box and `onMismatch`.
     */
    function commitRepeat(next: string, focusAt: number): void {
        if (next === repeat) {
            focusBox(focusAt, 'repeat');
            return;
        }
        if (next.length < length) {
            setRepeat(next);
            focusBox(focusAt, 'repeat');
            return;
        }
        if (next === digits) {
            setRepeat(next);
            onComplete?.(next);
            focusBox(focusAt, 'repeat');
            return;
        }
        setRepeat('');
        setMismatched(true);
        onMismatch?.();
        focusBox(0, 'repeat');
    }

    /**
     * A person finished the first row with `confirm` on: no `onComplete` yet, the second row is
     * next. Says whether it did, so the caller does not also focus within the first row.
     */
    function firstRowWhole(next: string): boolean {
        if (!confirming || next.length !== length) return false;
        focusBox(0, 'repeat');
        return true;
    }

    /** A person changed the digits: say so, and say `onComplete` if it made a whole code. */
    function commit(next: string, focusAt: number, row: Row = 'first'): void {
        if (row === 'repeat') {
            commitRepeat(next, focusAt);
            return;
        }
        if (next !== stored) {
            setModel(next);
            if (next.length === length) {
                if (firstRowWhole(next)) return;
                onComplete?.(next);
            }
        }
        focusBox(focusAt);
    }

    /** Puts `pasted` over the digits from the box `index`, keeping what follows it. */
    function spread(pasted: string, index: number, row: Row = 'first'): void {
        const held = rowDigits(row);
        const at = Math.min(index, held.length);
        const next = (held.slice(0, at) + pasted + held.slice(at + pasted.length)).slice(0, length);
        commit(next, at + pasted.length, row);
    }

    /** A box of this row takes nothing now. The first keystroke into the second takes its mark away. */
    function refused(row: Row): boolean {
        if (row === 'first') return disabled;
        if (repeatDisabled) return true;
        setMismatched(false);
        return false;
    }

    function isComposing(event: SyntheticEvent): boolean {
        // At its end the composition is over, though this render still holds the draft.
        if (event.type === 'compositionend') return false;
        return (
            draft !== null || (event.nativeEvent as { isComposing?: boolean }).isComposing === true
        );
    }

    /**
     * An input event the field leaves alone: one inside a composition, whose text the input keeps
     * showing. The plain `input` Safari fires after `compositionend` is taken as any other: the
     * end's render is on the page by then (a discrete event's update is flushed before the next
     * event), so it repeats a value the field already holds, and taking it changes nothing. The
     * Vue twin, whose parent re-renders later, skips that event instead.
     */
    function composingInput(event: FormEvent<HTMLInputElement>, key: string): boolean {
        if (!isComposing(event)) return false;
        setDraft({ input: key, text: event.currentTarget.value });
        return true;
    }

    function onCompositionStart(event: CompositionEvent<HTMLInputElement>, key: string): void {
        setDraft({ input: key, text: event.currentTarget.value });
    }

    /**
     * Drops a composition whose input blurred before it reported its end: it produced no
     * character, so nothing is taken, and the input shows its value again.
     */
    function onCompositionBlur(key: string): void {
        if (draft?.input === key) setDraft(null);
    }

    /** The composed text is taken once, by the handler an `input` would have run. */
    function onCompositionEnd(
        event: CompositionEvent<HTMLInputElement>,
        take: (event: FormEvent<HTMLInputElement>) => void,
    ): void {
        setDraft(null);
        take(event as unknown as FormEvent<HTMLInputElement>);
    }

    function onInput(index: number, event: FormEvent<HTMLInputElement>, row: Row = 'first'): void {
        if (composingInput(event, `${row}-${index}`) || refused(row)) {
            return;
        }
        const held = rowDigits(row);
        const box = event.currentTarget;
        const typed = keep(box.value);
        if (box.value !== '' && typed === '') {
            // Outside `charset`: put back what the box held. The model did not change, so nothing
            // re-renders the box, and the character would stay standing in it.
            box.value = held[index] ?? '';
            return;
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

    function onPaste(
        index: number,
        event: ClipboardEvent<HTMLInputElement>,
        row: Row = 'first',
    ): void {
        // Ignored while composing, its default not prevented: what the browser pastes into the
        // composition is taken, filtered, when the composition ends.
        if (isComposing(event) || refused(row)) {
            return;
        }
        event.preventDefault();
        const pasted = keep(event.clipboardData.getData('text'));
        if (pasted !== '') {
            spread(pasted, index, row);
        }
    }

    function onKeyDown(
        index: number,
        event: KeyboardEvent<HTMLInputElement>,
        row: Row = 'first',
    ): void {
        if (isComposing(event)) {
            return; // The input method's own key: no focus moves while it composes.
        }
        const deleting = event.key === 'Backspace' || event.key === 'Delete';
        if (row === 'first' ? disabled : deleting ? refused(row) : repeatDisabled) {
            return;
        }
        if (deleting) {
            if (rowDigits(row)[index] !== undefined) {
                return; // A filled box: the input event takes its digit out.
            }
            // An empty box. A stored value that draws as less than it holds (or as nothing at
            // all) is put right here, because there is no other keystroke that reaches it.
            if (row === 'first' && stored !== digits) {
                setModel(digits);
            }
            if (event.key === 'Backspace' && index > 0) {
                event.preventDefault();
                focusBox(index - 1, row);
            }
            return;
        }
        if (event.key === 'ArrowLeft' && index > 0) {
            event.preventDefault();
            focusBox(index - 1, row);
        } else if (event.key === 'ArrowRight' && index < length - 1) {
            event.preventDefault();
            focusBox(index + 1, row);
        }
    }

    // --- One input under the boxes (`variant="single"`). ---

    const singleInput = useRef<HTMLInputElement | null>(null);
    const { ref: rowRef, ...forwarded } = rest;
    // The consumer's props are typed for the group; on the one input they are the same names.
    const consumer = forwarded as unknown as InputHTMLAttributes<HTMLInputElement>;
    const singleId = field?.id ?? consumer.id ?? fallbackInputId;
    /**
     * What the repeat row takes of a consumer's props: every `data-*` one, so a marker that tells a
     * password manager to leave the field alone reaches both rows. Except `data-testid`, which was
     * unique on the field and must not repeat on the repeat inputs, and `data-slot`, which is the
     * component's own. Nothing else: the repeat row's `id`, name, `aria-*`, `autoComplete` and
     * handlers are its own.
     */
    const repeatData = Object.fromEntries(
        Object.entries(forwarded).filter(
            ([key]) => key.startsWith('data-') && key !== 'data-testid' && key !== 'data-slot',
        ),
    );

    /**
     * What the control that carries the field's wiring takes from it: the one input, or the first
     * box. Empty alone, so the markup is what it was.
     */
    function fieldControlProps(single: boolean): Record<string, string | undefined> {
        if (!field) return {};
        return {
            ...(single
                ? {
                      // A consumer who names the input (`aria-label`) outranks the field's label.
                      'aria-labelledby':
                          consumer['aria-labelledby'] ??
                          (givenName(consumer['aria-label'])
                              ? undefined
                              : field.attrs['aria-labelledby']),
                  }
                : { id: field.id }),
            'aria-describedby':
                [consumer['aria-describedby'], field.describedBy].filter(Boolean).join(' ') ||
                undefined,
            'aria-invalid': field.invalid
                ? 'true'
                : (consumer['aria-invalid'] as string | undefined),
            'aria-required':
                field.attrs['aria-required'] ?? (consumer['aria-required'] as string | undefined),
        };
    }

    /** Every box but the first, inside a field: the error's state, which each box draws. */
    function fieldBoxProps(index: number): Record<string, string | undefined> {
        if (!field) return {};
        if (index === 0) return fieldControlProps(false);
        return { 'aria-invalid': field.invalid ? 'true' : undefined };
    }

    /** The caret stays at the end, where the next digit lands. */
    function caretToEnd(input: HTMLInputElement): void {
        const end = input.value.length;
        input.setSelectionRange?.(end, end);
    }

    function onSingleInput(event: FormEvent<HTMLInputElement>): void {
        (consumer.onInput as ((event: FormEvent<HTMLInputElement>) => void) | undefined)?.(event);
        takeSingle(event);
    }

    /** The one input's own handling of its text, after a consumer's `onInput` or at a composition's end. */
    function takeSingle(event: FormEvent<HTMLInputElement>): void {
        const input = event.currentTarget;
        if (disabled || composingInput(event, 'single')) {
            return;
        }
        const typed = keep(input.value).slice(0, length);
        // Anything outside `charset` is put back, and a kept letter upper-cased: the model may not
        // change, and then nothing re-renders the input.
        if (input.value !== typed) {
            input.value = typed;
        }
        if (typed !== stored && typed !== digits) {
            setModel(typed);
            if (typed.length === length && !firstRowWhole(typed)) {
                onComplete?.(typed);
            }
        }
        caretToEnd(input);
    }

    function onSingleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        consumer.onKeyDown?.(event);
        if (disabled || isComposing(event)) {
            return;
        }
        // In an empty input a Backspace fires no input event, and a stored value that draws as
        // nothing (`abc`) would have no keystroke that reaches it.
        if (
            (event.key === 'Backspace' || event.key === 'Delete') &&
            event.currentTarget.value === '' &&
            stored !== digits
        ) {
            setModel(digits);
        }
    }

    /**
     * A paste is cancelled and its digits appended, filtered first and cut to the length after:
     * the browser would cut it to `maxLength` before the input event, separators counted, so
     * `123 456` would arrive as five digits. A paste of at least `length` digits is a whole code
     * and replaces the value, so a full field can take the right code over a wrong one.
     */
    function onSinglePaste(event: ClipboardEvent<HTMLInputElement>): void {
        consumer.onPaste?.(event);
        if (disabled || isComposing(event)) {
            return;
        }
        event.preventDefault();
        const input = event.currentTarget;
        const pasted = keep(event.clipboardData.getData('text'));
        const next = (pasted.length >= length ? pasted : digits + pasted).slice(0, length);
        input.value = next;
        if (pasted !== '' && next !== stored && next !== digits) {
            setModel(next);
            if (next.length === length && !firstRowWhole(next)) {
                onComplete?.(next);
            }
        }
        caretToEnd(input);
    }

    /** The second one input (`confirm` with `variant="single"`): typing, as the first takes it. */
    function onRepeatSingleInput(event: FormEvent<HTMLInputElement>): void {
        const input = event.currentTarget;
        if (composingInput(event, 'repeat-single') || refused('repeat')) {
            return;
        }
        const typed = keep(input.value).slice(0, length);
        if (input.value !== typed) {
            input.value = typed;
        }
        commitRepeat(typed, typed.length);
        caretToEnd(input);
    }

    function onRepeatSingleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        if (isComposing(event)) return;
        if (event.key === 'Backspace' || event.key === 'Delete') {
            refused('repeat');
        }
    }

    /** A paste into the second one input: appended, or a whole code over what it holds. */
    function onRepeatSinglePaste(event: ClipboardEvent<HTMLInputElement>): void {
        if (isComposing(event) || refused('repeat')) {
            return;
        }
        event.preventDefault();
        const input = event.currentTarget;
        const pasted = keep(event.clipboardData.getData('text'));
        const next = (pasted.length >= length ? pasted : repeat + pasted).slice(0, length);
        input.value = next;
        if (pasted !== '') {
            commitRepeat(next, next.length);
        }
        caretToEnd(input);
    }

    /** The second one input keeps its caret at the end, as the first does. */
    function onRepeatSingleCaret(event: SyntheticEvent<HTMLInputElement>): void {
        caretAfterComposition(event);
    }

    /** A caret moved under a composition would end it or move it: it waits for the end. */
    function caretAfterComposition(event: SyntheticEvent<HTMLInputElement>): void {
        if (!isComposing(event)) caretToEnd(event.currentTarget);
    }

    function onSingleFocus(event: FocusEvent<HTMLInputElement>): void {
        consumer.onFocus?.(event);
        caretAfterComposition(event);
    }

    /*
     * A press, a released key (an arrow, Home, a Shift selection) and a selection put the caret
     * back at the end as focus does. The caret is invisible, so the next digit must always
     * append; a press places the caret after the focus event, and an arrow fires no focus at all.
     */
    function onSingleClick(event: MouseEvent<HTMLInputElement>): void {
        consumer.onClick?.(event);
        caretAfterComposition(event);
    }

    function onSingleKeyUp(event: KeyboardEvent<HTMLInputElement>): void {
        consumer.onKeyUp?.(event);
        caretAfterComposition(event);
    }

    function onSingleSelect(event: SyntheticEvent<HTMLInputElement>): void {
        consumer.onSelect?.(event);
        caretAfterComposition(event);
    }

    /**
     * The input's own name, `pinFieldGroup`, is a fallback: a consumer's `aria-label` wins, and an
     * `aria-labelledby`, an `id` (which a `FormField`'s `<label htmlFor>` points at) or the
     * `label` prop names it instead. An empty or blank `aria-label` or `aria-labelledby` is not a
     * name.
     */
    const singleAriaLabel = givenName(consumer['aria-label'])
        ? consumer['aria-label']
        : // Inside a field the field's id is the input's, so only the field's label names it.
          (
                field
                    ? Boolean(field.label) || givenName(consumer['aria-labelledby'])
                    : label || givenName(consumer['aria-labelledby']) || consumer.id !== undefined
            )
          ? undefined
          : text.pinFieldGroup;

    /**
     * What the focus handle reads, kept current after every render. The handle itself is built
     * once, so a callback `focusRef` is called once and not with `null` and a new handle each time
     * the tab stop moves with a digit.
     */
    const focusState = useRef({ interactive, disabled, isSingle, tabStop });
    useLayoutEffect(() => {
        focusState.current = { interactive, disabled, isSingle, tabStop };
    });

    useImperativeHandle(
        focusRef,
        () => ({
            focus() {
                const now = focusState.current;
                if (!now.interactive || now.disabled) return;
                if (now.isSingle) {
                    singleInput.current?.focus();
                } else {
                    inputs.current[now.tabStop]?.focus();
                }
            },
        }),
        [],
    );

    /**
     * The browser's own check on the one input. Only with `required`, so a field without it draws
     * what it drew; a consumer's `pattern` stands in for the one built from `length`.
     */
    const singleValidity: InputHTMLAttributes<HTMLInputElement> = required
        ? {
              required: true,
              pattern: pattern ?? `${characterPattern}{${length}}`,
              minLength: length,
          }
        : pattern === undefined
          ? {}
          : { pattern };
    /** The browser's own check on each box of the first row: one character, and none left empty. */
    const boxValidity: InputHTMLAttributes<HTMLInputElement> = required
        ? { required: true, pattern: characterPattern }
        : {};

    useEffect(() => {
        if (interactive && autofocus && !disabled) {
            if (isSingle) {
                singleInput.current?.focus();
            } else {
                inputs.current[tabStop]?.focus();
            }
        }
        // On mount only: autofocus is a first-render matter, not something to chase.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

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
    const BOX_SINGLE_INPUT =
        'peer absolute inset-0 size-full cursor-text text-base opacity-0 caret-transparent outline-none';
    /** Kept apart from the input's `opacity-0`, which hides it and is not a disabled fade. */
    const BOX_SINGLE_INPUT_DISABLED = 'disabled:cursor-not-allowed';

    /**
     * Inside a field with an error, each box draws the control-state recipe's invalid edge: the
     * destructive border at full strength and the halo. Restated one variant deeper under focus,
     * so the border stays destructive and the focus ring takes the halo's place in either rule
     * order.
     */
    const FIELD_INVALID_BOX =
        'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40';
    const FIELD_INVALID_FOCUS =
        'aria-invalid:focus-visible:border-destructive aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring';
    /** The same, for the drawn box the one input's focus lights. */
    const FIELD_INVALID_SINGLE_CURRENT =
        'aria-invalid:peer-focus-visible:border-destructive aria-invalid:peer-focus-visible:ring-2 aria-invalid:peer-focus-visible:ring-ring aria-invalid:peer-focus-visible:ring-offset-2 aria-invalid:peer-focus-visible:ring-offset-background dark:aria-invalid:peer-focus-visible:ring-ring';

    /**
     * The line that says the codes match, on the page (empty) before it speaks, so a screen reader
     * is already listening: the plain on-wash success ink, as a toned stat tile's value draws it,
     * held by the plain `--success-on-wash` pairs on the page, a card and a popover.
     */
    const CONFIRM_MATCH = 'text-success-on-wash flex items-center gap-1.5 text-sm';
    /** The tick beside it, decoration in the line's own ink. */
    const CONFIRM_MATCH_ICON = 'size-4 shrink-0';
    /** The mismatch message: a form field's error line, `--destructive` on the page, a card or a popover. */
    const CONFIRM_MISMATCH = 'text-destructive text-sm';

    const places = Array.from({ length }, (_, index) => index);

    return (
        // The field's wiring stops at this PIN field: nothing inside it reads the field.
        <FormFieldContext value={null}>
            <div
                data-slot="form-field"
                className={cn('grid grid-cols-[minmax(0,1fr)] content-start gap-1.5', className)}
                style={style}
            >
                {!field && label ? (
                    <Label id={labelId} htmlFor={isSingle ? singleId : undefined}>
                        {label}
                    </Label>
                ) : null}
                {isSingle ? (
                    <div ref={rowRef} className="relative flex w-fit gap-2">
                        <input
                            {...letterProps}
                            {...consumer}
                            {...fieldControlProps(true)}
                            {...singleValidity}
                            ref={singleInput}
                            id={singleId}
                            name={name}
                            type={masked ? 'password' : 'text'}
                            inputMode={inputMode}
                            maxLength={autoComplete !== 'off' ? undefined : length}
                            autoComplete={autoComplete}
                            spellCheck={false}
                            value={drawn('single', digits)}
                            disabled={disabled}
                            aria-label={singleAriaLabel}
                            className={cn(BOX_SINGLE_INPUT, BOX_SINGLE_INPUT_DISABLED)}
                            // `input`, not `change`, as the boxes do: a refused character is put back
                            // without a render. `onChange` only hands the event to a consumer's own,
                            // and satisfies React's check that a controlled field can be edited.
                            onChange={(event) => consumer.onChange?.(event)}
                            onInput={onSingleInput}
                            onKeyDown={onSingleKeyDown}
                            onPaste={onSinglePaste}
                            onFocus={onSingleFocus}
                            onClick={onSingleClick}
                            onKeyUp={onSingleKeyUp}
                            onSelect={onSingleSelect}
                            onBlur={(event) => {
                                consumer.onBlur?.(event);
                                onCompositionBlur('single');
                            }}
                            onCompositionStart={(event) => {
                                consumer.onCompositionStart?.(event);
                                onCompositionStart(event, 'single');
                            }}
                            onCompositionEnd={(event) => {
                                consumer.onCompositionEnd?.(event);
                                onCompositionEnd(event, takeSingle);
                            }}
                        />
                        {places.map((index) => (
                            <span
                                key={index}
                                data-pin-box
                                data-slot="input"
                                aria-hidden="true"
                                aria-invalid={field?.invalid ? 'true' : undefined}
                                className={cn(
                                    BOX_SINGLE,
                                    index === tabStop && BOX_SINGLE_CURRENT,
                                    disabled && 'opacity-50',
                                    field && FIELD_INVALID_BOX,
                                    field && index === tabStop && FIELD_INVALID_SINGLE_CURRENT,
                                )}
                            >
                                {digits[index] !== undefined
                                    ? masked
                                        ? '•'
                                        : digits[index]
                                    : null}
                            </span>
                        ))}
                    </div>
                ) : (
                    <div
                        {...rest}
                        // Inside a field the read-only group, which has no box to carry it, takes
                        // the field's description.
                        {...(field && !interactive
                            ? {
                                  'aria-describedby':
                                      [rest['aria-describedby'], field.describedBy]
                                          .filter(Boolean)
                                          .join(' ') || undefined,
                              }
                            : {})}
                        role="group"
                        aria-labelledby={
                            field ? field.attrs['aria-labelledby'] : label ? labelId : undefined
                        }
                        aria-label={(field ? field.label : label) ? undefined : text.pinFieldGroup}
                        className="flex gap-2"
                    >
                        {interactive ? (
                            places.map((index) => (
                                <input
                                    {...letterProps}
                                    {...fieldBoxProps(index)}
                                    {...boxValidity}
                                    key={index}
                                    ref={(el) => {
                                        inputs.current[index] = el;
                                    }}
                                    data-slot="input"
                                    type={masked ? 'password' : 'text'}
                                    inputMode={inputMode}
                                    autoComplete={index === 0 ? autoComplete : 'off'}
                                    maxLength={
                                        index === 0 && autoComplete !== 'off' ? undefined : 1
                                    }
                                    value={drawn(`first-${index}`, digits[index] ?? '')}
                                    disabled={disabled}
                                    tabIndex={index === tabStop ? 0 : -1}
                                    aria-label={boxName(index)}
                                    className={cn(
                                        BOX_INPUT,
                                        field && FIELD_INVALID_BOX,
                                        field && FIELD_INVALID_FOCUS,
                                    )}
                                    // `input`, not `change`: React drops a change whose value equals the
                                    // one it last saw, and typing the digit a box already holds must
                                    // still move on. The no-op `onChange` only satisfies React's check
                                    // that a controlled field can be edited.
                                    onChange={() => undefined}
                                    onInput={(event) => onInput(index, event)}
                                    onPaste={(event) => onPaste(index, event)}
                                    onKeyDown={(event) => onKeyDown(index, event)}
                                    onFocus={(event) => event.currentTarget.select()}
                                    onBlur={() => onCompositionBlur(`first-${index}`)}
                                    onCompositionStart={(event) =>
                                        onCompositionStart(event, `first-${index}`)
                                    }
                                    onCompositionEnd={(event) =>
                                        onCompositionEnd(event, (end) => onInput(index, end))
                                    }
                                />
                            ))
                        ) : (
                            <>
                                {places.map((index) => (
                                    <span
                                        key={index}
                                        data-pin-box
                                        data-slot="input"
                                        aria-hidden="true"
                                        className={cn(BOX_READOUT, disabled && 'opacity-50')}
                                    >
                                        {digits[index] !== undefined
                                            ? masked
                                                ? '•'
                                                : digits[index]
                                            : null}
                                    </span>
                                ))}
                                <span data-pin-readout className="sr-only">
                                    {readout}
                                </span>
                            </>
                        )}
                    </div>
                )}
                {confirming ? (
                    <div data-slot="pin-field-repeat" className="grid gap-1.5">
                        <Label id={repeatLabelId} htmlFor={isSingle ? repeatInputId : undefined}>
                            {text.pinFieldRepeat}
                        </Label>
                        {isSingle ? (
                            <div className="relative flex w-fit gap-2">
                                <input
                                    {...letterProps}
                                    {...repeatData}
                                    ref={repeatSingle}
                                    id={repeatInputId}
                                    type={masked ? 'password' : 'text'}
                                    inputMode={inputMode}
                                    maxLength={length}
                                    autoComplete="off"
                                    spellCheck={false}
                                    value={drawn('repeat-single', repeat)}
                                    disabled={repeatDisabled}
                                    aria-invalid={mismatched ? 'true' : undefined}
                                    className={cn(BOX_SINGLE_INPUT, BOX_SINGLE_INPUT_DISABLED)}
                                    // `input`, as the first row's: the no-op `onChange` only
                                    // satisfies React's check that a controlled field can be edited.
                                    onChange={() => undefined}
                                    onInput={onRepeatSingleInput}
                                    onKeyDown={onRepeatSingleKeyDown}
                                    onPaste={onRepeatSinglePaste}
                                    onFocus={onRepeatSingleCaret}
                                    onClick={onRepeatSingleCaret}
                                    onKeyUp={onRepeatSingleCaret}
                                    onSelect={onRepeatSingleCaret}
                                    onBlur={() => onCompositionBlur('repeat-single')}
                                    onCompositionStart={(event) =>
                                        onCompositionStart(event, 'repeat-single')
                                    }
                                    onCompositionEnd={(event) =>
                                        onCompositionEnd(event, onRepeatSingleInput)
                                    }
                                />
                                {places.map((index) => (
                                    <span
                                        key={index}
                                        data-pin-box
                                        data-slot="input"
                                        aria-hidden="true"
                                        aria-invalid={mismatched ? 'true' : undefined}
                                        className={cn(
                                            BOX_SINGLE,
                                            index === repeatTabStop && BOX_SINGLE_CURRENT,
                                            repeatDisabled && 'opacity-50',
                                            FIELD_INVALID_BOX,
                                            index === repeatTabStop && FIELD_INVALID_SINGLE_CURRENT,
                                        )}
                                    >
                                        {repeat[index] !== undefined
                                            ? masked
                                                ? '•'
                                                : repeat[index]
                                            : null}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <div
                                role="group"
                                aria-labelledby={repeatLabelId}
                                className="flex gap-2"
                            >
                                {places.map((index) => (
                                    <input
                                        {...letterProps}
                                        {...repeatData}
                                        key={index}
                                        ref={(el) => {
                                            repeatInputs.current[index] = el;
                                        }}
                                        data-slot="input"
                                        type={masked ? 'password' : 'text'}
                                        inputMode={inputMode}
                                        autoComplete="off"
                                        maxLength={1}
                                        value={drawn(`repeat-${index}`, repeat[index] ?? '')}
                                        disabled={repeatDisabled}
                                        tabIndex={index === repeatTabStop ? 0 : -1}
                                        aria-label={boxName(index)}
                                        aria-invalid={mismatched ? 'true' : undefined}
                                        className={cn(
                                            BOX_INPUT,
                                            FIELD_INVALID_BOX,
                                            FIELD_INVALID_FOCUS,
                                        )}
                                        // `input`, not `change`, as the first row's boxes.
                                        onChange={() => undefined}
                                        onInput={(event) => onInput(index, event, 'repeat')}
                                        onPaste={(event) => onPaste(index, event, 'repeat')}
                                        onKeyDown={(event) => onKeyDown(index, event, 'repeat')}
                                        onFocus={(event) => event.currentTarget.select()}
                                        onBlur={() => onCompositionBlur(`repeat-${index}`)}
                                        onCompositionStart={(event) =>
                                            onCompositionStart(event, `repeat-${index}`)
                                        }
                                        onCompositionEnd={(event) =>
                                            onCompositionEnd(event, (end) =>
                                                onInput(index, end, 'repeat'),
                                            )
                                        }
                                    />
                                ))}
                            </div>
                        )}
                        <p data-slot="pin-field-match" aria-live="polite" className={CONFIRM_MATCH}>
                            {matched ? (
                                <>
                                    <CheckIcon className={CONFIRM_MATCH_ICON} />
                                    {text.pinFieldMatch}
                                </>
                            ) : null}
                        </p>
                        {mismatched ? (
                            <p
                                data-slot="pin-field-mismatch"
                                role="alert"
                                className={CONFIRM_MISMATCH}
                            >
                                {text.pinFieldMismatch}
                            </p>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </FormFieldContext>
    );
}
