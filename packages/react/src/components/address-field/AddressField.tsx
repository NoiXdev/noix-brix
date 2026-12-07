import { useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
    addressPart,
    blankAddress,
    isEmptyAddress,
    joinAddress,
    POSTAL_ADDRESS_PARTS,
} from '@noix-dev/brix-core';
import type { PostalAddress, PostalAddressPart } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { PenLineIcon } from '../icon';
import { Input } from '../input';
import { Label } from '../label';

/** The words the field draws; `labels` overrides them member by member. */
export interface AddressFieldLabels {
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
}

export type AddressFieldProps = Omit<ComponentProps<'div'>, 'children' | 'defaultValue'> & {
    /** The address, or `null` for none. Once a defined value has been given, `undefined` reads as `null`. */
    value?: PostalAddress | null;
    /** The address the field starts on while it keeps its own. */
    defaultValue?: PostalAddress | null;
    /** The one report: the saved address, or `null` when nothing is left in any part. */
    onValueChange?: (value: PostalAddress | null) => void;
    /** The address as the consumer rendered it, one line per line of text. It wins while given. */
    summary?: string | null;
    /** Disables the edit button; a dialog that is open when this turns on closes without saving. */
    disabled?: boolean;
    /** The refusal of the address as a whole. */
    error?: string;
    /** The refusal of single parts, each shown beside its own input. */
    fieldErrors?: Partial<Record<PostalAddressPart, string>>;
    /** The field's heading and its dialog's title; the contract's `addressFieldTitle` when not given. */
    label?: string;
    /** Overrides the contract's wording member by member; the rest keep the contract's. */
    labels?: Partial<AddressFieldLabels>;
    // A node prop in place of a slot, ADR 0013.

    /** The glyph on the edit button, in place of the package's pen. */
    editIcon?: ReactNode;
};

/**
 * One row per part: its label, the grid span the approved layout gives it, and where it lives in
 * the contract. Six columns, so a row sets its own proportions: a street name is long and a
 * house number short, a postcode is five digits and a town name is not. The first draft had the
 * postcode in the wide cell and the town in the narrow one, which is backwards, and the owner
 * swapped them: 4 + 2, then 2 + 4, then the country across. `AddressField.test.tsx` asserts the
 * span each part carries, since a proportion nobody asserts is one that regresses.
 */
const GRID: Record<PostalAddressPart, { span: string; label: keyof AddressFieldLabels }> = {
    street: { span: 'col-span-4', label: 'addressFieldStreet' },
    houseNumber: { span: 'col-span-2', label: 'addressFieldHouseNumber' },
    postalCode: { span: 'col-span-2', label: 'addressFieldPostalCode' },
    city: { span: 'col-span-4', label: 'addressFieldCity' },
    country: { span: 'col-span-full', label: 'addressFieldCountry' },
};

/**
 * A postal address as one field. READING IS THE NORMAL STATE: the address is drawn as lines in
 * a summary box with one button, and the parts are edited in brix's own `Dialog`, which brings
 * the focus trap, the dismiss behaviour and the close button. Six inputs sitting open in a form
 * are six inputs of noise for a value that changes once a year.
 *
 * THE MODEL is a `PostalAddress` (five strings) or `null`: `value`, `onValueChange` and
 * `defaultValue`. Saving reports one value: every part a string, trimmed, or `null` when nothing
 * is left in any of them. It is the field's own shape and only that: a design system cannot know
 * a consumer's request body, so a host that writes `house_number` maps it itself, once, where it
 * builds the request. Once a defined `value` has been given the parent keeps owning it, and a
 * later `undefined` reads as `null`, a cleared address.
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
 * until a person acts. Parts missing or not strings read as empty, an unknown extra part is never
 * read, and parts of only whitespace read as empty; an address with nothing in it reads as no
 * address, and so does `null`. Nothing is reported on mount. Saving an address that came out the
 * same as it went in reports nothing, so opening the dialog and pressing Save does not make a
 * form dirty or turn a partial stored value into a whole one; once a part changes, the whole
 * value is reported. Clearing every part reports `null`, so a stored address can be removed. A
 * `summary` with no parts behind it is shown and offers Edit, the dialog opening on empty parts.
 * The dialog shows each stored part as it is stored, untrimmed.
 *
 * AN ABANDONED DIALOG. The draft is seeded from the value at every opening, so Cancel, Escape,
 * a press outside and the close button discard it and report nothing, and a reopen starts from
 * the value. A value the parent changes while the dialog is open does not touch the draft: the
 * person's text stays theirs until the next opening, and Save compares against the value as it
 * is then.
 *
 * A DOUBLE PRESS. Two presses in one tick (or two Enters) report once, whether the address changed
 * or was cleared to `null`: a Save that reports shuts out the next one for 500 ms
 * (`CONFIRM_GUARD_MS`), or until the dialog is opened again, whichever comes first. The dialog
 * closes after the tick, so the second press still meets a Save. A press with nothing changed
 * reports nothing however often it comes and opens no window. After the window a press reports
 * again. Nothing in the field is required, so a confirm with one part empty reports the address
 * with that part empty.
 *
 * THE GLYPH on the edit button is `editIcon`, a node prop (ADR 0013): nothing, `null`, `false`
 * or whitespace draws the package's pen.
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
 * `disabled` opens nothing; a dialog that is open when it turns on closes without handing
 * anything back. The wording is the labels contract's (`addressField*`, with `cancel` for the
 * dialog's other button), and `labels` overrides it member by member. `labels` has no `cancel`: the dialog's Cancel is the
 * contract's own `cancel`, so it changes only through a provided contract, not through this prop.
 *
 * FOCUS. The dialog has no trigger of its own for the engine to return the focus to, so on close
 * `onCloseAutoFocus` puts it on the edit button and takes the default of the event, which would
 * otherwise send it to whatever held it when the dialog opened. When `disabled` turns on while
 * the dialog is open, the dialog closes with the edit button already disabled, so the focus falls
 * to the document body, as it does in the Vue family.
 *
 * Attributes and `className` land on the outer element, which this family gives no `data-slot`.
 * The inputs are `Input` and the parts sit in `FormField`, so a page's density settings reach
 * them as they reach every field. The dialog's own buttons are `type="button"` and Enter in a
 * part takes its default, so a surrounding form is never submitted from here.
 */
export function AddressField({
    value,
    defaultValue,
    onValueChange,
    summary,
    disabled = false,
    error,
    fieldErrors,
    label,
    labels,
    editIcon,
    className,
    ...rest
}: AddressFieldProps) {
    const contract = useUiLabels();
    const [model, setModel] = useControllableState<PostalAddress | null | undefined>({
        value,
        defaultValue: defaultValue ?? null,
        onChange: onValueChange as ((next: PostalAddress | null | undefined) => void) | undefined,
        // Once given a value, the parent keeps it: a later `undefined` clears the address.
        latch: true,
    });
    const current = model ?? null;

    const text: AddressFieldLabels = {
        addressFieldTitle: contract.addressFieldTitle,
        addressFieldEmpty: contract.addressFieldEmpty,
        addressFieldEdit: contract.addressFieldEdit,
        addressFieldAdd: contract.addressFieldAdd,
        addressFieldStreet: contract.addressFieldStreet,
        addressFieldHouseNumber: contract.addressFieldHouseNumber,
        addressFieldPostalCode: contract.addressFieldPostalCode,
        addressFieldCity: contract.addressFieldCity,
        addressFieldCountry: contract.addressFieldCountry,
        addressFieldSave: contract.addressFieldSave,
        // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
        ...Object.fromEntries(Object.entries(labels ?? {}).filter(([, v]) => v !== undefined)),
    };

    const heading = label ?? text.addressFieldTitle;
    const headingId = useId();

    // --- Reading. ---

    /** True once a person has saved an address and the consumer has not yet sent a summary for it. */
    const [summaryOutdated, setSummaryOutdated] = useState(false);
    // A new `summary` ends the outdated state. Adjusted while rendering, from the summary last seen,
    // so no frame draws the old text beside the new one.
    const [seenSummary, setSeenSummary] = useState(summary);
    if (seenSummary !== summary) {
        setSeenSummary(summary);
        setSummaryOutdated(false);
    }

    const given = summaryOutdated ? '' : (summary ?? '');
    const fromSummary = given
        .split('\n')
        // The trim also takes the carriage return off a CRLF break.
        .map((line) => line.trim())
        .filter((line) => line !== '');
    const lines = fromSummary.length > 0 ? fromSummary : joinAddress(current);
    const hasAddress = lines.length > 0;
    const buttonText = hasAddress ? text.addressFieldEdit : text.addressFieldAdd;

    // --- Errors. ---

    const partErrors = POSTAL_ADDRESS_PARTS.map((name) => ({
        name,
        label: text[GRID[name].label],
        message: fieldErrors?.[name],
    })).filter((entry): entry is typeof entry & { message: string } => !!entry.message);

    // --- The dialog. ---

    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<PostalAddress>(blankAddress);
    const editButton = useRef<HTMLButtonElement>(null);

    // A dialog that is open when `disabled` turns on closes, handing nothing back.
    if (disabled && open) setOpen(false);

    function seed(): PostalAddress {
        const seeded = blankAddress();
        for (const name of POSTAL_ADDRESS_PARTS) {
            const raw: unknown = current?.[name];
            seeded[name] = typeof raw === 'string' ? raw : '';
        }
        return seeded;
    }

    /** The window a Save that reported opens; a timestamp, so a second press in the tick reads it. */
    const [guard] = useState(createConfirmGuard);

    function openDialog(): void {
        if (disabled) return;
        setDraft(seed());
        guard.release();
        setOpen(true);
    }

    function save(): void {
        const next = blankAddress();
        for (const name of POSTAL_ADDRESS_PARTS) {
            next[name] = draft[name].trim();
        }
        const unchanged = isEmptyAddress(next)
            ? isEmptyAddress(current)
            : POSTAL_ADDRESS_PARTS.every((name) => addressPart(current, name) === next[name]);
        if (unchanged) {
            setOpen(false);
            return;
        }
        if (!guard.take()) return;
        setOpen(false);
        setSummaryOutdated(true);
        setModel(isEmptyAddress(next) ? null : next);
    }

    function onEnter(event: { key: string; nativeEvent: KeyboardEvent; preventDefault(): void }) {
        if (event.key !== 'Enter') return;
        // Enter that confirms an input-method choice is not a request to save.
        if (!event.nativeEvent.isComposing) {
            event.preventDefault();
            save();
        }
    }

    /**
     * The dialog has no trigger of its own for the engine to return the focus to, so it would fall to
     * the page; it goes back to the button that opened it. The default is taken, or the surface
     * would send it to whatever held it when the dialog opened.
     */
    function returnFocus(event: Event): void {
        event.preventDefault();
        editButton.current?.focus();
    }

    return (
        <div {...rest} className={cn('grid gap-1.5', className)}>
            <Label id={headingId} as="span">
                {heading}
            </Label>
            {/* The lines are a group named by the heading, so a screen reader announces them as the
                address and not as loose text. */}
            <div
                role="group"
                aria-labelledby={headingId}
                className="border-border bg-background flex items-start gap-3 rounded-lg border p-3"
            >
                <div className="min-w-0 text-sm leading-snug">
                    {hasAddress ? (
                        lines.map((line, index) => (
                            <p key={`l:${index}`} data-testid="address-line">
                                {line}
                            </p>
                        ))
                    ) : (
                        <p className="text-muted-foreground">{text.addressFieldEmpty}</p>
                    )}
                </div>
                <Button
                    ref={editButton}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="ml-auto"
                    data-testid="address-edit"
                    disabled={disabled}
                    aria-label={`${buttonText}, ${heading}`}
                    onClick={openDialog}
                >
                    {nodeOr(editIcon, <PenLineIcon />)}
                    {buttonText}
                </Button>
            </div>
            {/* One alert for the whole refusal. It leaves while the dialog is open, where the same
                messages stand beside their inputs. */}
            {!open && (error || partErrors.length > 0) ? (
                <div role="alert" className="text-destructive grid gap-0.5 text-sm">
                    {error ? <p>{error}</p> : null}
                    {partErrors.map((entry) => (
                        <p key={`p:${entry.name}`}>
                            {entry.label}: {entry.message}
                        </p>
                    ))}
                </div>
            ) : null}

            <Dialog
                open={open}
                onOpenChange={setOpen}
                title={heading}
                size="md"
                onCloseAutoFocus={returnFocus}
                footer={
                    <>
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            {contract.cancel}
                        </Button>
                        <Button type="button" onClick={save}>
                            {text.addressFieldSave}
                        </Button>
                    </>
                }
            >
                {error ? (
                    <p role="alert" className="text-destructive mb-3 text-sm">
                        {error}
                    </p>
                ) : null}
                <div className="grid grid-cols-6 gap-3">
                    {POSTAL_ADDRESS_PARTS.map((name) => (
                        <FormField
                            key={name}
                            label={text[GRID[name].label]}
                            error={fieldErrors?.[name]}
                            data-part={name}
                            className={GRID[name].span}
                        >
                            {({ id, describedBy }) => (
                                <Input
                                    id={id}
                                    value={draft[name]}
                                    aria-describedby={describedBy}
                                    aria-invalid={fieldErrors?.[name] ? 'true' : undefined}
                                    onValueChange={(next) =>
                                        setDraft((previous) => ({ ...previous, [name]: next }))
                                    }
                                    onKeyDown={onEnter}
                                />
                            )}
                        </FormField>
                    ))}
                </div>
            </Dialog>
        </div>
    );
}
