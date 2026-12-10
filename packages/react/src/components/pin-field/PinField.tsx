import { useEffect, useId, useRef, useState } from 'react';
import type {
    ClipboardEvent,
    ComponentPropsWithRef,
    FocusEvent,
    FormEvent,
    InputHTMLAttributes,
    KeyboardEvent,
    MouseEvent,
    SyntheticEvent,
} from 'react';
import { formatLabel } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import {
    FormFieldContext,
    useFormFieldContext,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
import { Label } from '../label';

interface PinFieldLabels {
    pinFieldGroup: string;
    pinFieldDigit: string;
    pinFieldFilled: string;
}

export type PinFieldProps = Omit<
    ComponentPropsWithRef<'div'>,
    'defaultValue' | 'onChange' | 'children'
> & {
    /** The digits, as a string. */
    value?: string | null;
    /** The digits the field starts with while it keeps its own. */
    defaultValue?: string | null;
    /** Called with the digits the boxes show after every edit, a paste or a deletion. */
    onValueChange?: (value: string) => void;
    /**
     * A person finished a code by typing or pasting: called with the whole code. Never for a value
     * set from outside.
     */
    onComplete?: (value: string) => void;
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
    autoComplete?: string;
    /**
     * `'boxes'` (one input per digit, the default) or `'single'` (one input under drawn boxes,
     * which a password manager can see as one field). Ignored when not interactive.
     */
    variant?: 'boxes' | 'single';
    /** The name of the one input with `variant="single"`; not drawn with boxes. */
    name?: string;
};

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
 * (`maxlength` the length, `inputmode="numeric"`, a password input when masked) lying over the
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
        length = 6,
        interactive = true,
        masked = true,
        autofocus = false,
        disabled: ownDisabled = false,
        label,
        labels,
        autoComplete = 'off',
        variant = 'boxes',
        name,
        className,
        style,
        ...rest
    } = withoutFieldWiring(props, field);
    const contract = useUiLabels();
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
        // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
        ...Object.fromEntries(Object.entries(labels ?? {}).filter(([, v]) => v !== undefined)),
    };

    const labelId = useId();
    const fallbackInputId = useId();
    /** One input under the boxes: only for a field a person types into. */
    const isSingle = interactive && variant === 'single';

    const onlyDigits = (raw: string): string => raw.replace(/[^0-9]/g, '');
    /** An attribute given as an empty or blank string names nothing, so it counts as not given. */
    const givenName = (value: string | undefined): value is string =>
        value !== undefined && value.trim() !== '';

    /** The model as it was stored, whatever it is. */
    const stored = model;
    /** The digits the boxes can show: the stored digits, closed up, as many as there are boxes. */
    const digits = onlyDigits(stored).slice(0, length);
    /** The one box in the tab order: the first empty one, or the last when the code is whole. */
    const tabStop = Math.min(digits.length, length - 1);

    const readout =
        !masked && digits
            ? digits
            : formatLabel(text.pinFieldFilled, { filled: digits.length, total: length });

    const inputs = useRef<(HTMLInputElement | null)[]>([]);
    // Where focus goes once the render this change causes is on the page: the box may not exist
    // or be enabled before it. Every request is a new object, so a parent that refuses the change
    // (and so changes nothing) still gets the focus moved, as the Vue twin does.
    const [focusRequest, setFocusRequest] = useState<{ at: number } | null>(null);

    useEffect(() => {
        if (focusRequest !== null) {
            inputs.current[focusRequest.at]?.focus();
        }
    }, [focusRequest]);

    function focusBox(index: number): void {
        setFocusRequest({ at: Math.max(0, Math.min(index, length - 1)) });
    }

    /** A person changed the digits: say so, and say `onComplete` if it made a whole code. */
    function commit(next: string, focusAt: number): void {
        if (next !== stored) {
            setModel(next);
            if (next.length === length) {
                onComplete?.(next);
            }
        }
        focusBox(focusAt);
    }

    /** Puts `pasted` over the digits from the box `index`, keeping what follows it. */
    function spread(pasted: string, index: number): void {
        const at = Math.min(index, digits.length);
        const next = (digits.slice(0, at) + pasted + digits.slice(at + pasted.length)).slice(
            0,
            length,
        );
        commit(next, at + pasted.length);
    }

    function onInput(index: number, event: FormEvent<HTMLInputElement>): void {
        if (disabled) {
            return;
        }
        const box = event.currentTarget;
        const typed = onlyDigits(box.value);
        if (box.value !== '' && typed === '') {
            // Not a digit: put back what the box held. The model did not change, so nothing
            // re-renders the box, and the letter would stay standing in it.
            box.value = digits[index] ?? '';
            return;
        }
        if (typed.length > 1) {
            spread(typed, index);
            return;
        }
        const at = Math.min(index, digits.length);
        if (typed === '') {
            // A box emptied: its digit goes and the ones after it close up.
            commit(digits.slice(0, index) + digits.slice(index + 1), index);
            return;
        }
        const next = digits.slice(0, at) + typed + digits.slice(at + 1);
        commit(next, at + 1);
    }

    function onPaste(index: number, event: ClipboardEvent<HTMLInputElement>): void {
        if (disabled) {
            return;
        }
        event.preventDefault();
        const pasted = onlyDigits(event.clipboardData.getData('text'));
        if (pasted !== '') {
            spread(pasted, index);
        }
    }

    function onKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>): void {
        if (disabled) {
            return;
        }
        if (event.key === 'Backspace' || event.key === 'Delete') {
            if (digits[index] !== undefined) {
                return; // A filled box: the input event takes its digit out.
            }
            // An empty box. A stored value that draws as less than it holds (or as nothing at
            // all) is put right here, because there is no other keystroke that reaches it.
            if (stored !== digits) {
                setModel(digits);
            }
            if (event.key === 'Backspace' && index > 0) {
                event.preventDefault();
                focusBox(index - 1);
            }
            return;
        }
        if (event.key === 'ArrowLeft' && index > 0) {
            event.preventDefault();
            focusBox(index - 1);
        } else if (event.key === 'ArrowRight' && index < length - 1) {
            event.preventDefault();
            focusBox(index + 1);
        }
    }

    // --- One input under the boxes (`variant="single"`). ---

    const singleInput = useRef<HTMLInputElement | null>(null);
    const { ref: rowRef, ...forwarded } = rest;
    // The consumer's props are typed for the group; on the one input they are the same names.
    const consumer = forwarded as unknown as InputHTMLAttributes<HTMLInputElement>;
    const singleId = field?.id ?? consumer.id ?? fallbackInputId;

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
        const input = event.currentTarget;
        if (disabled) {
            return;
        }
        const typed = onlyDigits(input.value).slice(0, length);
        // Anything that is not a digit is put back: the model may not change, and then nothing
        // re-renders the input.
        if (input.value !== typed) {
            input.value = typed;
        }
        if (typed !== stored && typed !== digits) {
            setModel(typed);
            if (typed.length === length) {
                onComplete?.(typed);
            }
        }
        caretToEnd(input);
    }

    function onSingleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        consumer.onKeyDown?.(event);
        if (disabled) {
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
        if (disabled) {
            return;
        }
        event.preventDefault();
        const input = event.currentTarget;
        const pasted = onlyDigits(event.clipboardData.getData('text'));
        const next = (pasted.length >= length ? pasted : digits + pasted).slice(0, length);
        input.value = next;
        if (pasted !== '' && next !== stored && next !== digits) {
            setModel(next);
            if (next.length === length) {
                onComplete?.(next);
            }
        }
        caretToEnd(input);
    }

    function onSingleFocus(event: FocusEvent<HTMLInputElement>): void {
        consumer.onFocus?.(event);
        caretToEnd(event.currentTarget);
    }

    /*
     * A press, a released key (an arrow, Home, a Shift selection) and a selection put the caret
     * back at the end as focus does. The caret is invisible, so the next digit must always
     * append; a press places the caret after the focus event, and an arrow fires no focus at all.
     */
    function onSingleClick(event: MouseEvent<HTMLInputElement>): void {
        consumer.onClick?.(event);
        caretToEnd(event.currentTarget);
    }

    function onSingleKeyUp(event: KeyboardEvent<HTMLInputElement>): void {
        consumer.onKeyUp?.(event);
        caretToEnd(event.currentTarget);
    }

    function onSingleSelect(event: SyntheticEvent<HTMLInputElement>): void {
        consumer.onSelect?.(event);
        caretToEnd(event.currentTarget);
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

    const places = Array.from({ length }, (_, index) => index);

    return (
        // The field's wiring stops at this PIN field: nothing inside it reads the field.
        <FormFieldContext value={null}>
            <div data-slot="form-field" className={cn('grid gap-1.5', className)} style={style}>
                {!field && label ? (
                    <Label id={labelId} htmlFor={isSingle ? singleId : undefined}>
                        {label}
                    </Label>
                ) : null}
                {isSingle ? (
                    <div ref={rowRef} className="relative flex w-fit gap-2">
                        <input
                            {...consumer}
                            {...fieldControlProps(true)}
                            ref={singleInput}
                            id={singleId}
                            name={name}
                            type={masked ? 'password' : 'text'}
                            inputMode="numeric"
                            maxLength={length}
                            autoComplete={autoComplete}
                            spellCheck={false}
                            value={digits}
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
                                    {...fieldBoxProps(index)}
                                    key={index}
                                    ref={(el) => {
                                        inputs.current[index] = el;
                                    }}
                                    data-slot="input"
                                    type={masked ? 'password' : 'text'}
                                    inputMode="numeric"
                                    autoComplete={index === 0 ? autoComplete : 'off'}
                                    maxLength={
                                        index === 0 && autoComplete !== 'off' ? undefined : 1
                                    }
                                    value={digits[index] ?? ''}
                                    disabled={disabled}
                                    tabIndex={index === tabStop ? 0 : -1}
                                    aria-label={formatLabel(text.pinFieldDigit, {
                                        position: index + 1,
                                        total: length,
                                    })}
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
            </div>
        </FormFieldContext>
    );
}
