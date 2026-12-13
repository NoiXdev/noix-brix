import { foldSearch } from '@noix-dev/brix-core';
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { Dialog } from '../dialog';
import type { DialogProps } from '../dialog/Dialog';
import { Input } from '../input';

/**
 * What the caller reaches through `ref`: the Vue family's `defineExpose({ setTicked })`, which
 * types it with an `AutoFillDialogHandle` of the same name and members.
 */
export interface AutoFillDialogHandle {
    /** Ticks exactly these labels (trimmed, case-insensitive): a retry narrowed to what failed. */
    setTicked: (labels: string[]) => void;
}

export type AutoFillDialogProps = Omit<
    DialogProps,
    // A composing family reads the provided portal target only (`PortalTargetProvider`).
    | 'portalTarget'
    | 'title'
    | 'description'
    | 'footer'
    | 'children'
    | 'size'
    | 'edge'
    // The phone forms are the plain dialog's; this one draws as it always has.
    | 'fullscreenBelow'
    | 'sheet'
    | 'sheetHandle'
    | 'initialFocus'
    // The discard question is the plain dialog's; this one is answered with its own buttons.
    | 'confirmDiscard'
    | 'onDiscard'
    | 'persistent'
    | 'hideClose'
    | 'closeIcon'
    | 'closeLabel'
    | 'open'
    | 'defaultOpen'
    | 'onOpenChange'
    | 'ref'
> & {
    /** Whether the dialog is open. Give it and the caller owns it; leave it out and it keeps its own. */
    open?: boolean;
    /** Whether the dialog starts open while it keeps its own state. */
    defaultOpen?: boolean;
    /** Every request to open or close: a pick, Cancel, the X, Escape and a press outside ask for `false`. */
    onOpenChange?: (open: boolean) => void;
    /** Reaches `setTicked`. */
    ref?: Ref<AutoFillDialogHandle>;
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
    /** A single dialog: the clicked entry's label. Followed by `onOpenChange(false)`. */
    onPick?: (label: string) => void;
    /** A multiple dialog: the ticked labels in the list's order. The caller closes it. */
    onConfirm?: (labels: string[]) => void;
    /** Forwarded from the Dialog: the caller returns the focus to the button it opened from. */
    onCloseAutoFocus?: (event: Event) => void;
    /** Replaces the list and the buttons (an edit view in the same dialog). */
    children?: ReactNode;
    /** Beside the hint. */
    headerAction?: ReactNode;
    /** Between the search and the list, in a multiple dialog. */
    extra?: ReactNode;
    /** Beside each ticked entry of a multiple dialog, outside its label. */
    entry?: (state: { label: string; value: string }) => ReactNode;
};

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

/**
 * The one dialog behind every "take over" button: a searchable list of entries the person
 * picks from.
 *
 * It holds the search and the ticks and knows nothing about where the entries come from or what
 * becomes of them. A single dialog reports the clicked label and asks to close; a multiple one
 * reports the ticked labels on confirm and leaves the closing to the caller, so a refusal can
 * keep it open with the rest still ticked.
 *
 * Every string comes in as a prop, so an app that translates passes its own. `children` replaces
 * the list and the buttons (an edit view in the same dialog), `headerAction` sits beside the hint,
 * `extra` between the search and the list, and `entry` (a render function of `{ label, value }`)
 * beside each ticked entry of a multiple dialog.
 *
 * GIVEN OR NOT. `children` and `headerAction` count as given only when they hold content
 * (`hasContent`): `null`, `''` or only whitespace draws as if the prop were absent, so a
 * `headerAction=""` draws no header row, where the Vue family counts any slot it is handed and
 * draws an empty one. `hint=""` hands the dialog no description, where the Vue family passes the
 * empty string on.
 *
 * `open` in, `onOpenChange` out (or `defaultOpen` and its own state). `ref` reaches
 * `{ setTicked }`, which ticks exactly the labels given. Opening starts with nothing ticked, so a
 * call made while closed, or in the same tick as the opening, is dropped when the dialog opens;
 * call it once the dialog is open. Attributes and `className` land on the
 * dialog's panel, as the Vue family's fallthrough does.
 *
 * A FRESH START. Opening empties the search and the ticks; closing leaves them as they were, so a
 * dialog the caller keeps shut and opens again never shows the abandoned draft. Cancel, Escape,
 * a press outside and the X all ask for `false`, and none of them reports a pick or a confirm.
 *
 * WHILE BUSY a request to close is refused: the X, Escape and a press outside report nothing, so
 * a save's failure report has somewhere to land. A pick or Cancel is not routed through that
 * refusal, but both are disabled while `busy`.
 *
 * A DOUBLE PRESS. A press of an entry (single mode), of confirm or of Cancel that reports shuts out
 * the next one for 500 ms (`CONFIRM_GUARD_MS`), or until the dialog closes or is opened again,
 * whichever comes first. Two presses in one tick are one report because `busy` is the caller's and
 * cannot lock the buttons between them (React draws after the tick), and a real double click is
 * one report whatever the parent draws in between: a redraw does not end the window. Cancel is held
 * too, since two presses asked to close twice (probed in the Vue family). A press that reports
 * nothing (confirm with nothing ticked, or while `busy`) opens no window. After the window a press
 * reports again, so the buttons are never dead; anything that has to hold longer is the caller's
 * `busy`.
 *
 * AN EMPTY LIST. No entries, or a search that leaves none, draws `emptyLabel` in place of the
 * rows. Entries that are all taken are still drawn, each disabled, and no empty line is shown.
 * In every case confirm stays disabled while nothing is ticked, and nothing is reported.
 *
 * FOCUS. Typing is what one does here first: when the list is drawn, the search field takes the
 * focus on opening in place of the close button. A consumer's `onOpenAutoFocus` runs first.
 *
 * `onCloseAutoFocus` is handed on to the Dialog as it is, so the caller can return the focus to
 * the button it opened from.
 *
 * The single-mode entry row draws the control-state recipe's inset ring (`ring-2 ring-inset`,
 * no offset) because it sits in a scrolling list, and fades as the recipe says
 * (`opacity-50`, `cursor-not-allowed`).
 */
export function AutoFillDialog({
    open,
    defaultOpen = false,
    onOpenChange,
    ref,
    title,
    hint,
    entries,
    multiple,
    disabledLabels,
    limitLeft,
    busy,
    confirmDisabled,
    error,
    searchPlaceholder,
    cancelLabel,
    confirmLabel,
    alreadyLabel,
    emptyLabel,
    closeLabel,
    onPick,
    onConfirm,
    onOpenAutoFocus,
    children,
    headerAction,
    extra,
    entry,
    ...rest
}: AutoFillDialogProps) {
    const [current, setCurrent] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });

    const [search, setSearch] = useState('');
    /** The values the person ticked. What counts is `chosen`: a tick on a taken entry does not. */
    const [ticked, setTicked] = useState<string[]>([]);
    const searchField = useRef<HTMLInputElement>(null);

    // Opening starts empty. Derived during render, so the first frame of a reopened dialog is
    // already clean and never shows the abandoned draft.
    const [wasOpen, setWasOpen] = useState(current);
    if (current !== wasOpen) {
        setWasOpen(current);
        if (current) {
            setSearch('');
            setTicked([]);
        }
    }

    const taken = new Set((disabledLabels ?? []).map(normalize));
    const isTaken = (label: string): boolean => taken.has(normalize(label));

    const needle = searchKey(search);
    const shown = entries.filter((e) => needle === '' || searchKey(e.label).includes(needle));

    /** In the list's order, without entries that are gone or have been taken meanwhile. */
    const chosen = entries
        .filter((e) => ticked.includes(e.value) && !isTaken(e.label))
        .map((e) => e.value);
    const full = limitLeft !== undefined && chosen.length >= limitLeft;

    function isOff(e: { value: string; label: string }): boolean {
        if (isTaken(e.label)) return true;
        return multiple === true && full && !chosen.includes(e.value);
    }

    function toggle(value: string, on: boolean): void {
        setTicked(on ? [...chosen, value] : chosen.filter((v) => v !== value));
    }

    /** A close (X, Escape, outside press) is refused while a save runs: its failure report must land. */
    function requestOpen(next: boolean): void {
        if (!next && busy) return;
        setCurrent(next);
    }

    const [guard] = useState(createConfirmGuard);

    // Closing, and opening again, end the window early.
    useEffect(() => {
        guard.release();
    }, [guard, current]);

    function cancel(): void {
        if (guard.take()) setCurrent(false);
    }

    function pick(label: string): void {
        if (!guard.take()) return;
        onPick?.(label);
        setCurrent(false);
    }

    function confirm(): void {
        if (chosen.length === 0 || busy || confirmDisabled || !guard.take()) return;
        onConfirm?.(entries.filter((e) => chosen.includes(e.value)).map((e) => e.label));
    }

    useImperativeHandle(ref, () => ({
        setTicked(labels: string[]): void {
            const wanted = new Set(labels.map(normalize));
            setTicked(entries.filter((e) => wanted.has(normalize(e.label))).map((e) => e.value));
        },
    }));

    /** Typing is what one does here first: the search gets the focus, not the close X. */
    function focusSearch(event: Event): void {
        onOpenAutoFocus?.(event);
        const field = searchField.current;
        if (field) {
            event.preventDefault();
            field.focus();
        }
    }

    const replaced = hasContent(children);

    return (
        <Dialog
            {...rest}
            open={current}
            onOpenChange={requestOpen}
            title={title}
            description={hint || undefined}
            closeLabel={closeLabel}
            size="md"
            onOpenAutoFocus={focusSearch}
            footer={
                multiple && !replaced ? (
                    <>
                        <Button
                            type="button"
                            variant="outline"
                            data-testid="autofill-cancel"
                            disabled={busy}
                            onClick={cancel}
                        >
                            {cancelLabel}
                        </Button>
                        <Button
                            type="button"
                            data-testid="autofill-confirm"
                            disabled={chosen.length === 0 || busy || confirmDisabled}
                            onClick={confirm}
                        >
                            {confirmLabel(chosen.length)}
                        </Button>
                    </>
                ) : undefined
            }
        >
            <div className="flex flex-col gap-2.5">
                {hint || hasContent(headerAction) ? (
                    <div className="flex items-start gap-3">
                        {/* The Dialog reads the hint out as its description: the visible one stays silent. */}
                        {hint ? (
                            <p
                                data-testid="autofill-hint"
                                aria-hidden="true"
                                className="text-muted-foreground text-xs"
                            >
                                {hint}
                            </p>
                        ) : null}
                        {hasContent(headerAction) ? (
                            <div className="ml-auto shrink-0">{headerAction}</div>
                        ) : null}
                    </div>
                ) : null}

                {replaced ? (
                    children
                ) : (
                    <>
                        <Input
                            ref={searchField}
                            value={search}
                            onValueChange={setSearch}
                            data-testid="autofill-search"
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                            autoComplete="off"
                        />
                        {multiple ? extra : null}

                        <div className="flex max-h-[45vh] flex-col gap-0.5 overflow-y-auto">
                            {shown.length === 0 ? (
                                <p
                                    data-testid="autofill-empty"
                                    className="text-muted-foreground px-2 py-1.5 text-xs"
                                >
                                    {emptyLabel}
                                </p>
                            ) : null}
                            {shown.map((e) =>
                                multiple ? (
                                    // The entry slot sits outside the label: a click on its control
                                    // (a rating) must not toggle the tick.
                                    <div
                                        key={`e:${e.value}`}
                                        className={cn(
                                            'hover:bg-muted flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px]',
                                            isOff(e) && 'text-muted-foreground',
                                        )}
                                    >
                                        <label className="flex flex-1 items-center gap-2">
                                            <Checkbox
                                                data-testid={`autofill-entry-${e.value}`}
                                                value={chosen.includes(e.value)}
                                                disabled={isOff(e) || busy}
                                                onValueChange={(on) => toggle(e.value, on)}
                                            />
                                            <span>{e.label}</span>
                                            {isTaken(e.label) ? (
                                                <span className="text-[11px]">{alreadyLabel}</span>
                                            ) : null}
                                        </label>
                                        {chosen.includes(e.value)
                                            ? entry?.({ label: e.label, value: e.value })
                                            : null}
                                    </div>
                                ) : (
                                    <button
                                        key={`e:${e.value}`}
                                        type="button"
                                        data-testid={`autofill-entry-${e.value}`}
                                        disabled={isTaken(e.label) || busy}
                                        className="hover:bg-muted focus-visible:ring-ring flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                                        onClick={() => pick(e.label)}
                                    >
                                        <span>{e.label}</span>
                                        {isTaken(e.label) ? (
                                            <span className="text-[11px]">{alreadyLabel}</span>
                                        ) : null}
                                    </button>
                                ),
                            )}
                        </div>

                        {error ? (
                            <p
                                role="alert"
                                data-testid="autofill-error"
                                className="text-destructive text-xs"
                            >
                                {error}
                            </p>
                        ) : null}
                    </>
                )}
            </div>
        </Dialog>
    );
}
