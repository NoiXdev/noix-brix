// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface ConfirmDialogProps {
    /** Whether the dialog is open. */
    open: boolean;
    /**
     * The question, as a question: "Delete the repair job?" The `title` slot draws it with
     * elements; the string still names the progress line.
     */
    title: string;
    /** What is acted on, named. Never "this item". The `subject` slot wins over it. */
    subject?: string;
    /** One line on what happens. */
    description?: string;
    /**
     * A consequence the title cannot carry, set off in its own band. The `warning` slot wins over
     * it.
     */
    warning?: string;
    /**
     * Neutral advice after the warning: one paragraph for a string, one per string for a
     * list, behind an info glyph. Empty strings and an empty list draw nothing.
     */
    note?: string | readonly string[];
    /**
     * Says the note, politely, each time its words change while the dialog is open. It is silent on
     * opening, where the note is part of the description. Off by default: a fixed note needs none.
     */
    announceNote?: boolean;
    /** Defaults to the `confirm` label of the contract. */
    confirmLabel?: string;
    /** Defaults to the `cancel` label of the contract. */
    cancelLabel?: string;
    /** `danger` paints the confirm button destructive and makes the dialog an alert dialog. */
    tone?: 'default' | 'danger';
    /**
     * A request the confirmation started is running. The confirm button turns busy (`Button`'s
     * `loading`: a spinner, `aria-busy` and `aria-disabled`, focusable, at full strength) and
     * refuses a second press; it is not natively disabled, so match it with `[data-loading]` or
     * `[aria-busy=true]`, not `:disabled`. Cancel is disabled, and Escape and a press outside do
     * nothing, unless `cancelWhileBusy` is set.
     */
    busy?: boolean;
    /**
     * While `busy`, Cancel stays live and Escape and a press outside close the dialog again, each
     * asking for `false` as Cancel does when nothing runs. The confirm button stays busy. The
     * caller abandons the request when the dialog closes. Off by default.
     */
    cancelWhileBusy?: boolean;
    /**
     * What confirming affects is still being looked up. The confirm button is held (`Button`'s
     * `disabledReason`: focusable, never natively disabled) and says why, `confirm` is not
     * emitted, and a placeholder stands in the warning's place, over a `warning` already given.
     * Cancel, Escape and a press outside stay live. `busy` beside it wins.
     */
    pending?: boolean;
    /** Why the button is held while `pending`. Defaults to the `confirmPending` label. */
    pendingLabel?: string;
    /** A refusal from the server. Shown in place; the dialog stays open. */
    error?: string | null;
    /**
     * While `busy`: a fraction from 0 to 1 draws a measured bar, `null` an indeterminate one,
     * `undefined` no line. Out of range is clamped; `NaN` is indeterminate.
     */
    progress?: number | null;
    /** Text under the bar, for "12 of 38". Only drawn with a `progress`. */
    progressLabel?: string;
}
