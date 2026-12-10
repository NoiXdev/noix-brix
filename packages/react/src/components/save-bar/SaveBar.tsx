import { formatLabel } from '@noix-dev/brix-core';
import { useEffect, useState, type ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { useUiLabels } from '../../labels';
import { Button } from '../button';
import { CheckIcon, CircleAlertIcon } from '../icon';
import { Spinner } from '../spinner';

export type SaveBarState = 'clean' | 'dirty' | 'saving' | 'saved' | 'error';

export type SaveBarProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** What the form is doing. */
    state: SaveBarState;
    /** Why saving failed, read after "Could not save:". */
    error?: string;
    /** Draws "Save and close" beside Save. */
    saveAndClose?: boolean;
    /** How long, in ms, the bar says "Saved" before it leaves. */
    savedFor?: number;
    /** Discard was pressed. */
    onDiscard?: () => void;
};

const BAR =
    'border-border bg-card sticky bottom-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-b-xl border-t px-[18px] py-2.5 shadow-[0_-6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';
const STATUS = 'text-muted-foreground inline-flex items-center gap-1.5 text-[12.5px]';
const STATUS_ERROR = 'text-destructive';
const DOT = 'bg-warning size-[7px] shrink-0 rounded-full';
const TICK = 'text-success size-3.5';
const ALERT = 'size-3.5 shrink-0';
const BUTTONS = 'ms-auto flex gap-2';

/**
 * The bar at the foot of a form that says its changes are not saved and offers to save them. Put
 * it last in a `SettingsCard`'s `footer`, inside the `<form>`: it is `sticky` to the viewport's
 * bottom edge (layer 10) while the card runs past it, and rounds the card's lower corners.
 *
 * **`state`** says what the form is doing, and the application owns it:
 *
 * - `clean` draws nothing.
 * - `dirty` draws "Unsaved changes", Discard and Save (and "Save and close" with `saveAndClose`).
 * - `saving` draws a spinner and "Saving…", every button disabled.
 * - `saved` draws "Saved" for `savedFor` ms (2000), then the bar leaves until the state changes
 *   again; any change of state clears that timer.
 * - `error` keeps the changes and says "Could not save: {error}", with Discard and Try again.
 *
 * **The buttons.** Discard is `type="button"` and calls `onDiscard`. Save, Save and close and Try
 * again are `type="submit"` with `name="intent"` and the values `save` and `save-close`, so the
 * form's submit event says which was pressed (`event.nativeEvent.submitter`); Try again is a Save.
 * Ctrl/Cmd+S is not bound, and leaving the page with unsaved changes is the application's guard.
 *
 * **What is announced.** The root (`data-slot="save-bar"`) is always rendered, and so is the
 * polite status line (`role="status"`) inside it, empty while there is nothing to say: a live
 * region announces reliably only a change inside a region that was already there. While the bar is
 * drawn the root is a `region` named "Unsaved changes" (`saveBarLabel`). All the words come from
 * the label contract.
 *
 * The other props and `className` land on the root.
 */
export function SaveBar({
    state,
    error,
    saveAndClose = false,
    savedFor = 2000,
    onDiscard,
    className,
    ...rest
}: SaveBarProps) {
    const labels = useUiLabels();
    // Each state the bar is given is a visit; a `saved` visit whose time is up is not drawn.
    const [visit, setVisit] = useState(0);
    const [lastState, setLastState] = useState(state);
    const [expiredVisit, setExpiredVisit] = useState<number | null>(null);
    if (state !== lastState) {
        setLastState(state);
        setVisit((count) => count + 1);
    }

    useEffect(() => {
        if (state !== 'saved') return;
        const timer = setTimeout(() => setExpiredVisit(visit), savedFor);
        return () => clearTimeout(timer);
    }, [state, visit, savedFor]);

    const expired = state === 'saved' && expiredVisit === visit;
    const shown = state !== 'clean' && !expired;
    const busy = state === 'saving';
    const failed = state === 'error';

    let status = '';
    if (shown) {
        if (state === 'dirty') status = labels.saveBarLabel;
        else if (state === 'saving') status = labels.saveBarSaving;
        else if (state === 'saved') status = labels.saveBarSaved;
        // Without a reason the line keeps the words before the reason and drops the rest.
        else if (error) status = formatLabel(labels.saveBarError, { error });
        else status = formatLabel(labels.saveBarError, { error: '' }).replace(/[\s:]+$/, '');
    }

    return (
        <div
            {...rest}
            data-slot="save-bar"
            role={shown ? 'region' : undefined}
            aria-label={shown ? labels.saveBarLabel : undefined}
            className={cn(shown && BAR, className) || undefined}
        >
            <span role="status" className={cn(STATUS, failed && shown && STATUS_ERROR)}>
                {shown &&
                    (state === 'dirty' ? (
                        <span className={DOT} aria-hidden="true" />
                    ) : busy ? (
                        <Spinner size="sm" />
                    ) : state === 'saved' ? (
                        <CheckIcon className={TICK} />
                    ) : (
                        <CircleAlertIcon className={ALERT} />
                    ))}
                {status}
            </span>
            {shown && state !== 'saved' ? (
                <span className={BUTTONS}>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => onDiscard?.()}
                    >
                        {labels.saveBarDiscard}
                    </Button>
                    {saveAndClose && !failed ? (
                        <Button
                            type="submit"
                            name="intent"
                            value="save-close"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                        >
                            {labels.saveBarSaveClose}
                        </Button>
                    ) : null}
                    <Button type="submit" name="intent" value="save" size="sm" disabled={busy}>
                        {failed ? labels.saveBarRetry : labels.saveBarSave}
                    </Button>
                </span>
            ) : null}
        </div>
    );
}
