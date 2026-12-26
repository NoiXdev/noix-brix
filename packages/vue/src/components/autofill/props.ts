// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface AutoFillDialogProps {
    /** Whether the dialog is open. */
    open: boolean;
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
}
