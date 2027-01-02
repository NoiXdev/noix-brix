import { COLOUR_PICKER_LABELS, normaliseHex, resolvePalette, spellHex } from '@noix-dev/brix-core';
import type { ColourSwatch, HexCase } from '@noix-dev/brix-core';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentPropsWithRef, CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { ChevronDownIcon, ChevronUpIcon, XIcon } from '../icon';
import {
    FormFieldContext,
    useFormFieldContext,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
import { Label } from '../label';
import { PopoverPanel } from '../popover-panel';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

interface ColourPickerLabels {
    colourPickerChoose: string;
    colourPickerNone: string;
    colourPickerCustom: string;
    colourPickerMix: string;
}

export type ColourPickerProps = Omit<
    ComponentPropsWithRef<'button'>,
    'value' | 'defaultValue' | 'children' | 'className' | 'style' | 'disabled' | 'onChange' | 'type'
> & {
    /** `'#RRGGBB'`; `''` for no colour. */
    value?: string;
    /** The colour the field starts on while it keeps its own. */
    defaultValue?: string;
    /**
     * The chosen colour, spelled as `hexCase` says (`'#RRGGBB'` by default), or `''` when no
     * colour is chosen.
     */
    onValueChange?: (value: string) => void;
    /**
     * The visible label. It also names the trigger, so two pickers on one form can be told apart.
     */
    label?: string;
    /**
     * Marks the field as required, and takes the "No colour" entry out of the panel: a required
     * field offers no way to empty it. The caller can still set `''`.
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
    /** Lands on the outer element. */
    className?: string;
    /** Lands on the outer element. */
    style?: CSSProperties;
    /**
     * The field's arrow. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an
     * empty or whitespace-only string, an empty fragment) draws the package's own chevron, as a
     * Vue slot that renders nothing falls back to its default; `0` is content.
     */
    chevronIcon?: ReactNode;
    /** The custom row's disclosure while it is closed. Falls back to the chevron as `chevronIcon` does. */
    expandIcon?: ReactNode;
    /** The custom row's disclosure while it is open. Falls back to the chevron as `chevronIcon` does. */
    collapseIcon?: ReactNode;
    /** The glyph on the "No colour" entry. Falls back to the cross as `chevronIcon` does. */
    clearIcon?: ReactNode;
};

const COLUMNS = 10;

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

/**
 * Inside a field the box carries `aria-invalid` itself, and a focused invalid box draws the focus
 * ring in place of the error's halo: one variant deeper than the halo's `has-[…]` (and its `dark:`
 * twin), so it wins in either rule order, with the recipe's gap restated beside it, while the
 * halo's destructive border stays.
 */
const FIELD_FOCUS_OVER_HALO =
    'aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring aria-invalid:focus-within:ring-offset-2 aria-invalid:focus-within:ring-offset-background dark:aria-invalid:focus-within:ring-ring';

/** A swatch's label, trimmed; undefined when it has none or only blanks. */
function labelOf(swatch: { label?: string } | undefined): string | undefined {
    return swatch?.label?.trim() || undefined;
}

/**
 * A colour field: a round swatch and the hex beside it, and a panel of fifty swatches, a
 * disclosure for typing a hex of one's own, and an entry for no colour at all. The model is
 * `'#RRGGBB'` and `''` for none, as `value`, `onValueChange` and `defaultValue`. It replaces the
 * native colour input, which cannot be empty: it always holds a colour, so "no colour chosen"
 * and "black" are the same value there, and a form that must tell them apart has no way to.
 * Here empty is a real value and the field says so ("No colour", dashed swatch), and it is not
 * black. Once a defined `value` has been given the caller keeps owning it, and a later
 * `undefined` reads as no colour.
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
 * Arrows move one swatch (Left and Right) or one row (Up and Down) and stop at the ends, Home
 * and End go to the ends, and Enter or Space picks the active one. Moving picks nothing. The
 * panel has no focus trap and does not close on Tab: the engine's focus loop takes Tab from the
 * last control round to the listbox and Shift+Tab from the listbox to the last control, and the
 * panel stays open (the Vue family does the same). Escape closes the panel and nothing behind
 * it, and focus returns to the trigger.
 *
 * A COLOUR THE PALETTE DOES NOT HOLD (typed by someone, or stored by an older version) is shown
 * as chosen, through the custom row: the row is open when the panel is, and its field carries
 * the hex. No swatch is marked, because none is it. A stored colour is compared in its
 * normalised form, so `#0d4f4f` marks the same swatch as `#0D4F4F`. A stored value that is not a
 * hex at all (`red`) is shown as it is stored, with no swatch painted, and "No colour" replaces
 * it.
 *
 * THE CUSTOM ROW commits on Enter, and only on Enter: `#abc` is a whole colour on the way to
 * `#abcdef`, so committing as typed would change the model under the fingers, and leaving the
 * field commits nothing either, because a blur is not a decision (a click on blank space in the
 * panel, or on a button in a browser that does not focus buttons, blurs it with the panel still
 * open). The draft lives as long as the panel is open and nothing that happens meanwhile touches
 * it, except that the parent giving the field another colour replaces it; closing the panel any
 * other way (Escape, a click outside) discards it, and the next opening starts from the held
 * colour. Text that is not a hex (spaces inside it, the wrong length, any other character) is
 * marked invalid on Enter, is not committed, and the mark goes at the next change of the text.
 * Spaces round a hex are ignored.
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
 * THE GLYPHS are node props (ADR 0013): `chevronIcon` (the field's), `expandIcon` and
 * `collapseIcon` (the custom row's disclosure, closed and open) and `clearIcon` (the "No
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
 * MIXING YOUR OWN. With `mixable` the custom row's dot is the system's own colour picker (a
 * native `input type="color"`, 20px, named by `colourPickerMix`), a tab stop before the hex field.
 * While the system picker is open it writes the hex field (its `input`); when it closes the
 * component reports once (its native `change`, which React's `onChange` does not tell apart from
 * `input`), through the same path as a typed hex, in `hexCase`. Typing a hex sets the well. The
 * native control cannot be styled and differs from one system to the next, which is why it is
 * opt-in. It holds no alpha, as the family stores none.
 *
 * WORDING comes from the labels contract (`colourPickerChoose`, `colourPickerNone`,
 * `colourPickerCustom`, `colourPickerMix`); `labels` overrides member by member and the rest keep
 * the contract's.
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
 * Attributes (`id`, `name`, `data-testid`, `aria-*`, handlers, the ref) land on the trigger;
 * `className` and `style` on the outer element. The trigger's own `type`, `aria-label`,
 * `aria-required`, `aria-describedby` and `aria-invalid` come after the consumer's props (a
 * consumer's `aria-describedby` is kept in front of the family's ids, and its `aria-invalid`
 * stands until an `error` is given), and the shell takes `aria-expanded`, `aria-controls` and
 * `data-state` off the trigger: a consumer value for one of those three never reaches it, as in
 * the Vue shell. The outer element, its label and the field box carry the
 * `form-field`, `label` and `input` slots, so a page's density settings reach this field as they
 * reach every other.
 */
export function ColourPicker(props: ColourPickerProps) {
    // The surrounding `FormField`; the picker renders its own parts outside it (below). Inside it,
    // what the field supplies is taken out of the consumer's props, so spreading it too is harmless.
    const field = useFormFieldContext();
    const {
        value,
        defaultValue,
        onValueChange,
        label: ownLabel,
        required: ownRequired = false,
        disabled: ownDisabled = false,
        error,
        hint,
        labels,
        palette,
        hexCase = 'upper',
        mixable = false,
        className,
        style,
        chevronIcon,
        expandIcon,
        collapseIcon,
        clearIcon,
        id,
        'aria-describedby': consumerDescribedBy,
        'aria-invalid': consumerInvalid,
        ...rest
    } = withoutFieldWiring(props, field);
    const contract = useFamilyLabels(COLOUR_PICKER_LABELS);
    // Inside a field its label, required and disabled hold; the picker's own label and required
    // do not.
    const label = field ? field.label : ownLabel;
    const required = field ? field.required : ownRequired;
    const disabled = ownDisabled || Boolean(field?.disabled);
    const warnedInField = useRef(false);
    const ownGiven = Boolean(ownLabel || hint || error || ownRequired);
    useEffect(() => {
        if (warnedInField.current || !field || !ownGiven || process.env.NODE_ENV === 'production')
            return;
        warnedInField.current = true;
        console.warn(
            'Warning: a `ColourPicker` inside a `FormField` was given its own `label`, ' +
                '`hint`, `error` or `required`.\n\nThe field draws those; the picker ignores ' +
                'its own. Give them to the field.',
        );
    }, [field, ownGiven]);
    const text: ColourPickerLabels = {
        colourPickerChoose: contract.colourPickerChoose,
        colourPickerNone: contract.colourPickerNone,
        colourPickerCustom: contract.colourPickerCustom,
        colourPickerMix: contract.colourPickerMix,
        // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
        ...(Object.fromEntries(
            Object.entries(labels ?? {}).filter(([, v]) => v !== undefined),
        ) as Partial<ColourPickerLabels>),
    };

    const [model, setModel] = useControllableState<string | undefined>({
        value,
        defaultValue: defaultValue ?? '',
        onChange: onValueChange as ((next: string | undefined) => void) | undefined,
        // Once given a value, the caller keeps it: a later `undefined` shows no colour.
        latch: true,
    });
    const stored = model ?? '';

    const generated = useId();
    const fieldId = field?.id ?? id ?? generated;
    const hintId = `${generated}-hint`;
    const errorId = `${generated}-error`;
    const valueId = `${generated}-value`;
    const listId = `${generated}-list`;
    const customId = `${generated}-custom`;

    /** The swatches drawn: the consumer's palette, or the built-in one, each with its normal form. */
    const swatches = resolvePalette(palette);
    /** A hex as `hexCase` spells it; `preserve` keeps what is given, with the hash and six digits. */
    const spell = (text: string) => spellHex(text, hexCase);

    /** The model in its normalised form; null when it is empty or not a colour at all. */
    const colour = normaliseHex(stored);
    /**
     * What the field shows: the colour in `hexCase` (under `preserve`, exactly as stored), or
     * whatever is stored when that is not a hex.
     */
    const shown =
        colour === null ? stored : hexCase === 'preserve' ? stored : (spell(colour) ?? colour);
    const isEmpty = shown.trim() === '';
    const isCustom = colour !== null && !swatches.some((s) => s.normal === colour);
    /** The label of the palette swatch the value is, when that swatch has one; else undefined. */
    const swatchLabel =
        colour === null ? undefined : labelOf(swatches.find((s) => s.normal === colour));

    /**
     * The trigger's name is the panel's name (the shell names the panel after it), so on a form
     * with two of these it carries the field as well as the action. It is the trigger's own
     * `aria-label`, not an `aria-labelledby` pointing at the label: see the docblock.
     */
    const triggerName = [text.colourPickerChoose, label, swatchLabel].filter(Boolean).join(', ');
    /** The custom row's text for the held colour: as the field shows it, or empty. */
    const heldText = colour === null ? '' : shown;

    // --- The panel. ---

    const [open, setOpen] = useState(false);
    const [customOpen, setCustomOpen] = useState(false);
    const [active, setActive] = useState(0);
    const list = useRef<HTMLDivElement | null>(null);
    const customToggle = useRef<HTMLButtonElement | null>(null);

    const [typed, setTyped] = useState(heldText);
    const [typedInvalid, setTypedInvalid] = useState(false);
    // The parent giving the field another colour replaces the draft. Adjusted while rendering,
    // from the colour last seen, so no frame draws the old draft beside the new colour.
    const [seenColour, setSeenColour] = useState(colour);
    if (seenColour !== colour) {
        setSeenColour(colour);
        setTyped(heldText);
        setTypedInvalid(false);
    }

    function changeOpen(next: boolean): void {
        if (next) {
            setCustomOpen(isCustom);
            setTyped(heldText);
            setTypedInvalid(false);
            const chosen = swatches.findIndex((s) => s.normal === colour);
            setActive(chosen >= 0 ? chosen : 0);
        }
        setOpen(next);
    }

    function pick(next: string): void {
        // Clearing is judged against what is stored, not against what parses: a stored value that is
        // not a hex (`red`) has no colour, yet it is not empty, and "No colour" must still replace it.
        // A colour is compared in its normal form, so a pick spelled differently from what is
        // stored, but the same colour, is not a change and rewrites nothing.
        const changed = next === '' ? stored !== '' : normaliseHex(next) !== colour;
        if (changed) setModel(next);
        setOpen(false);
    }

    /**
     * The value a swatch emits: in `hexCase`, or under `preserve` its `value` exactly as the palette
     * spells it (`abc` stays `abc`), so a stored value can be checked against the palette's strings.
     */
    const swatchValue = (swatch: { value: string; normal: string }) =>
        hexCase === 'preserve' ? swatch.value : (spell(swatch.value) ?? swatch.normal);
    /** A swatch's accessible name: its label, or its hex as it would be emitted. */
    const swatchName = (swatch: { value: string; normal: string; label?: string }) =>
        labelOf(swatch) ?? swatchValue(swatch);

    function onListKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const last = swatches.length - 1;
        if (last < 0) return;
        switch (event.key) {
            case 'ArrowLeft':
                setActive((current) => Math.max(current - 1, 0));
                break;
            case 'ArrowRight':
                setActive((current) => Math.min(current + 1, last));
                break;
            case 'ArrowUp':
                setActive((current) => Math.max(current - COLUMNS, 0));
                break;
            case 'ArrowDown':
                setActive((current) => Math.min(current + COLUMNS, last));
                break;
            case 'Home':
                setActive(0);
                break;
            case 'End':
                setActive(last);
                break;
            case 'Enter':
            case ' ':
                pick(swatchValue(swatches[active]!));
                break;
            default:
                return;
        }
        event.preventDefault();
    }

    function onCustomKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        // An Enter an input method composes with ends the composition, not the colour.
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.key !== 'Enter') return;
        event.preventDefault();
        const spelled = spell(typed);
        if (spelled === null) {
            setTypedInvalid(true);
            return;
        }
        setTypedInvalid(false);
        setTyped(spelled);
        pick(spelled);
    }

    const describedBy =
        (field
            ? [consumerDescribedBy, valueId, field.describedBy]
            : [consumerDescribedBy, valueId, hint ? hintId : null, error ? errorId : null]
        )
            .filter(Boolean)
            .join(' ') || undefined;

    const typedColour = normaliseHex(typed);

    // The system picker closing on a colour is the native `change`, which React does not surface
    // apart from `input`; the listener reads the latest render's `pick` through a ref.
    const well = useRef<HTMLInputElement | null>(null);
    const onMixChange = useRef<(value: string) => void>(() => {});
    useEffect(() => {
        onMixChange.current = (value: string) => {
            const spelled = spell(value);
            if (spelled === null) return;
            setTyped(spelled);
            pick(spelled);
        };
    });
    const wellShown = mixable && open && customOpen;
    useEffect(() => {
        const input = well.current;
        if (!wellShown || input === null) return;
        const listener = () => onMixChange.current(input.value);
        input.addEventListener('change', listener);
        return () => input.removeEventListener('change', listener);
    }, [wellShown]);

    return (
        // The field's wiring stops at this picker: nothing inside it reads the field.
        <FormFieldContext value={null}>
            <div
                data-slot="form-field"
                className={cn('grid grid-cols-[minmax(0,1fr)] content-start gap-1.5', className)}
                style={style}
            >
                {!field && label ? (
                    <Label htmlFor={fieldId}>
                        {label}
                        {required ? (
                            <span
                                data-slot="form-field-required"
                                aria-hidden="true"
                                className="font-semibold"
                            >
                                *
                            </span>
                        ) : null}
                    </Label>
                ) : null}
                {/* The field box is the `input` slot: it is what a page's density settings size. */}
                <div
                    data-slot="input"
                    aria-invalid={field?.invalid ? 'true' : undefined}
                    className={cn(
                        'border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors',
                        'focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2',
                        'has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3',
                        disabled && 'bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50',
                        field && FIELD_FOCUS_OVER_HALO,
                    )}
                >
                    <PopoverPanel
                        open={open}
                        onOpenChange={changeOpen}
                        disabled={disabled}
                        // The grid owns focus while the panel is open: the listbox, not the panel.
                        onOpenAutoFocus={(event) => {
                            event.preventDefault();
                            // With no swatch there is no grid, and the custom row's disclosure is the
                            // first stop.
                            (list.current ?? customToggle.current)?.focus();
                        }}
                        trigger={
                            <button
                                {...rest}
                                id={fieldId}
                                type="button"
                                aria-label={triggerName}
                                aria-required={required || undefined}
                                aria-describedby={describedBy}
                                aria-invalid={
                                    (field ? field.invalid : error) ? 'true' : consumerInvalid
                                }
                                className="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm"
                            >
                                <span
                                    data-testid="colour-dot"
                                    className={cn(
                                        DOT,
                                        isEmpty && 'border-muted-foreground border-dashed',
                                    )}
                                    style={colour ? { backgroundColor: colour } : undefined}
                                />
                                {swatchLabel ? (
                                    <span className="flex-1 truncate tabular-nums">
                                        {`${swatchLabel} `}
                                        <span className="text-muted-foreground">
                                            <span aria-hidden="true">{'· '}</span>
                                            <span id={valueId}>{shown}</span>
                                        </span>
                                    </span>
                                ) : (
                                    <span
                                        id={valueId}
                                        className={cn(
                                            'flex-1 truncate tabular-nums',
                                            isEmpty && 'text-muted-foreground',
                                        )}
                                    >
                                        {isEmpty ? text.colourPickerNone : shown}
                                    </span>
                                )}
                                {nodeOr(
                                    chevronIcon,
                                    <ChevronDownIcon className="text-muted-foreground" />,
                                )}
                            </button>
                        }
                        panel={
                            <div className="w-[262px] max-w-full">
                                {swatches.length > 0 ? (
                                    <div
                                        id={listId}
                                        ref={list}
                                        role="listbox"
                                        tabIndex={0}
                                        aria-label={text.colourPickerChoose}
                                        aria-activedescendant={`${listId}-${active}`}
                                        className="grid grid-cols-10 gap-1.5 rounded-sm p-1 outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset"
                                        onKeyDown={onListKeyDown}
                                    >
                                        {swatches.map((swatch, index) => (
                                            <div
                                                id={`${listId}-${index}`}
                                                key={swatch.normal}
                                                role="option"
                                                aria-label={swatchName(swatch)}
                                                aria-selected={colour === swatch.normal}
                                                data-active={index === active ? 'true' : undefined}
                                                style={{ backgroundColor: swatch.normal }}
                                                className="border-foreground/15 size-5 cursor-pointer rounded-full border aria-selected:outline-ring aria-selected:outline-2 aria-selected:outline-offset-2 data-active:ring-2 data-active:ring-foreground data-active:ring-offset-2 data-active:ring-offset-popover"
                                                onClick={() => pick(swatchValue(swatch))}
                                            />
                                        ))}
                                    </div>
                                ) : null}
                                <button
                                    ref={customToggle}
                                    type="button"
                                    aria-expanded={customOpen}
                                    aria-controls={customId}
                                    className="text-muted-foreground hover:bg-muted hover:text-foreground mt-2 flex w-full items-center gap-2 rounded-[calc(var(--radius)-6px)] px-2 py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset"
                                    onClick={() => setCustomOpen(!customOpen)}
                                >
                                    <span className="flex-1">{text.colourPickerCustom}</span>
                                    {customOpen
                                        ? nodeOr(collapseIcon, <ChevronUpIcon className="size-3" />)
                                        : nodeOr(
                                              expandIcon,
                                              <ChevronDownIcon className="size-3" />,
                                          )}
                                </button>
                                {customOpen ? (
                                    <div
                                        id={customId}
                                        className="border-muted-foreground bg-background mx-0.5 mt-1 flex items-center gap-2 rounded-[calc(var(--radius)-6px)] border px-2 py-1.5"
                                    >
                                        {mixable ? (
                                            <>
                                                <span
                                                    data-slot="colour-picker-well"
                                                    className={WELL}
                                                >
                                                    <input
                                                        ref={well}
                                                        type="color"
                                                        value={
                                                            typedColour?.toLowerCase() ?? UNSET_WELL
                                                        }
                                                        aria-label={text.colourPickerMix}
                                                        className="absolute -inset-2 size-9 cursor-pointer border-0 bg-transparent p-0"
                                                        onChange={(event) => {
                                                            const next = event.target.value;
                                                            setTyped(spell(next) ?? next);
                                                            setTypedInvalid(false);
                                                        }}
                                                    />
                                                </span>
                                                <span
                                                    aria-hidden="true"
                                                    className="bg-border h-4 w-px flex-none"
                                                />
                                            </>
                                        ) : (
                                            <span
                                                className={DOT}
                                                style={
                                                    typedColour
                                                        ? { backgroundColor: typedColour }
                                                        : undefined
                                                }
                                            />
                                        )}
                                        <input
                                            value={typed}
                                            type="text"
                                            spellCheck={false}
                                            autoComplete="off"
                                            aria-label={text.colourPickerCustom}
                                            aria-invalid={typedInvalid ? 'true' : undefined}
                                            className={cn(
                                                'min-w-0 flex-1 bg-transparent text-sm tabular-nums outline-none',
                                                hexCase === 'upper' && 'uppercase',
                                                typedInvalid && 'text-destructive',
                                            )}
                                            onChange={(event) => {
                                                setTyped(event.target.value);
                                                setTypedInvalid(false);
                                            }}
                                            onKeyDown={onCustomKeyDown}
                                        />
                                    </div>
                                ) : null}
                                {required ? null : (
                                    <button
                                        type="button"
                                        aria-pressed={isEmpty}
                                        className="text-muted-foreground hover:bg-muted hover:text-foreground mt-2 flex w-full items-center gap-2 rounded-[calc(var(--radius)-6px)] px-2 py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset aria-pressed:text-foreground aria-pressed:font-semibold"
                                        onClick={() => pick('')}
                                    >
                                        <span className="border-muted-foreground grid size-5 flex-none place-items-center rounded-full border border-dashed">
                                            {nodeOr(clearIcon, <XIcon className="size-3" />)}
                                        </span>
                                        {text.colourPickerNone}
                                    </button>
                                )}
                            </div>
                        }
                    />
                </div>
                {!field && hint ? (
                    <p
                        id={hintId}
                        data-testid="colour-picker-hint"
                        className="text-muted-foreground text-xs"
                    >
                        {hint}
                    </p>
                ) : null}
                {!field && error ? (
                    <p id={errorId} role="alert" className="text-destructive text-sm">
                        {error}
                    </p>
                ) : null}
            </div>
        </FormFieldContext>
    );
}
