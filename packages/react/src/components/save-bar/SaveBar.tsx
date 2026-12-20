import { formatLabel, SAVE_BAR_LABELS } from '@noix-dev/brix-core';
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type FocusEvent,
    type Ref,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useComposedRef } from '../../lib/Slot';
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
    /**
     * The bar could not keep the focus: the root, or the element it would focus, draws no box.
     * Called once, with no argument; move the focus to a place of your own.
     */
    onFocusLost?: () => void;
};

const BAR =
    'border-border bg-card sticky bottom-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-b-xl border-t px-[18px] pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] outline-none shadow-[0_-6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';
const STATUS = 'text-muted-foreground inline-flex items-center gap-1.5 text-[12.5px]';
const STATUS_ERROR = 'text-destructive';
const DOT = 'bg-warning size-[7px] shrink-0 rounded-full';
const TICK = 'text-success size-3.5';
const ALERT = 'size-3.5 shrink-0';
const BUTTONS = 'ms-auto flex flex-wrap justify-end gap-2';

/** Whether `element` draws a box: a client rect and a height above zero. */
function drawsBox(element: HTMLElement): boolean {
    return element.getClientRects().length > 0 && element.getBoundingClientRect().height > 0;
}

/**
 * The bar at the foot of a form that says its changes are not saved and offers to save them. Put
 * it last in a `SettingsCard`'s `footer`, inside the `<form>`: it is `sticky` to the viewport's
 * bottom edge (layer 10) while the card runs past it, and rounds the card's lower corners.
 *
 * **`state`** says what the form is doing, and the application owns it:
 *
 * - `clean` draws nothing.
 * - `dirty` draws "Unsaved changes", Discard and Save (and "Save and close" with `saveAndClose`).
 * - `saving` draws a spinner and "Saving…"; Discard is disabled and the submits are busy
 *   (`Button`'s `loading`: full strength, `aria-busy`, presses ignored), so the one pressed keeps
 *   the focus.
 * - `saved` draws "Saved" for `savedFor` ms (2000), then the bar leaves until the state changes
 *   again; any change of state clears that timer.
 * - `error` keeps the changes and says "Could not save: {error}", with Discard and Try again.
 *
 * **The buttons.** Discard is `type="button"` and calls `onDiscard`. Save and Try again are
 * `type="submit"` with `name="intent"` and the value `save`, and Save is the form's first submit
 * button, so **Enter in a field presses Save**, never "Save and close". "Save and close" is drawn
 * between them as `type="button"` and asks the form to submit (`requestSubmit`) with a hidden
 * submit button of the value `save-close` as the submitter, so the form's submit event says which
 * was pressed (`event.submitter.value`) and the tab order is the drawn order. Outside a `<form>`
 * the submits do nothing. Ctrl/Cmd+S is not bound, and leaving the page with unsaved changes is
 * the application's guard.
 *
 * **Focus.** Nothing is focused when the bar appears. When the button that holds the focus leaves,
 * the bar keeps the focus where it can: after a failed save on Try again ("Save and close" is not
 * drawn on error), and otherwise (Saved draws no button) on the bar's root (`tabindex="-1"`). **It
 * never moves the focus onto an element that draws no box**: before it focuses, the root and the
 * element it picks must each have a client rect and a height above zero. While the bar draws
 * nothing its root still holds the empty status line, which keeps about one line of height, so it
 * is focused as before. A root you collapse while clean (no height and `overflow-hidden`, so the
 * status line is there before it speaks) is not focused, and nor is anything inside it. When the
 * bar cannot keep the focus it calls `onFocusLost`, once and with no argument. It looks only when
 * it renders: when the leaving button leaves the focus nowhere a box can show, and when the root
 * holds the focus and has lost its box by the time the bar next renders; then the focus stays on
 * the root. The bar moves the focus nowhere else itself, so put it where your page wants it. While
 * the root draws a box the focus behaves as above and nothing is called.
 *
 * **What is announced.** The root (`data-slot="save-bar"`) is always rendered, and so is the
 * polite status line (`role="status"`) inside it, empty while there is nothing to say: a live
 * region announces reliably only a change inside a region that was already there. While the bar is
 * drawn the root is a `region` named "Unsaved changes" (`saveBarLabel`), and "Saved"
 * (`saveBarSaved`) while it says so, so a focus left on the root hears the state it is in; an
 * `aria-label` you pass replaces that name in every state, which a page with several cards wants.
 * All the words come from the label contract.
 *
 * **Docking.** The bar is `sticky` at the bottom, so it can cover a field the keyboard moves to at
 * the fold: give the scroll container a `scroll-padding-bottom` of the bar's height (about 56px)
 * so the browser scrolls a focused field clear of it. The bar pads its foot by
 * `env(safe-area-inset-bottom)`, which a page reaches only with `viewport-fit=cover`.
 *
 * The other props and `className` land on the root.
 */
export function SaveBar({
    state,
    error,
    saveAndClose = false,
    savedFor = 2000,
    onDiscard,
    onFocusLost,
    className,
    'aria-label': ariaLabel,
    onFocus,
    onBlur,
    ref,
    ...rest
}: SaveBarProps) {
    const labels = useFamilyLabels(SAVE_BAR_LABELS);
    const root = useRef<HTMLDivElement | null>(null);
    const rootRef = useComposedRef(root, ref as Ref<HTMLElement> | undefined);
    const closeSubmitter = useRef<HTMLButtonElement | null>(null);
    // Whether the focus is inside the bar. A focused button that leaves the document takes no
    // blur with it in every engine, so a blur only counts while its target is still there.
    const focusInside = useRef(false);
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

    // Whether `onFocusLost` was called for the focus the bar holds now, so it is called once.
    const reported = useRef(false);

    // When the focused button leaves, the focus stays in the bar: on Try again after a failure
    // ("Save and close" is not drawn then), otherwise on the bar's root (Saved draws no button). It
    // never goes onto an element that draws no box; the bar calls `onFocusLost` instead, once.
    useLayoutEffect(() => {
        const element = root.current;
        if (!focusInside.current || !element) {
            reported.current = false;
            return;
        }
        const active = document.activeElement;
        if (active !== element && element.contains(active)) {
            reported.current = false;
            return;
        }
        if (active === element) {
            // The root holds the focus: it stays while the root has a box, reported once if not.
            if (drawsBox(element)) reported.current = false;
            else if (!reported.current) {
                reported.current = true;
                onFocusLost?.();
            }
            return;
        }
        const retry =
            state === 'error'
                ? element.querySelector<HTMLButtonElement>('button[type="submit"][value="save"]')
                : null;
        const target = retry ?? element;
        // The root is checked as well as the target: a root with no height clips what is inside.
        if (drawsBox(element) && drawsBox(target)) {
            reported.current = false;
            target.focus({ preventScroll: true });
            return;
        }
        // The focus is on the page now, and no blur says so: the bar no longer holds it.
        focusInside.current = false;
        reported.current = false;
        onFocusLost?.();
    });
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
            ref={rootRef}
            data-slot="save-bar"
            tabIndex={-1}
            role={shown ? 'region' : undefined}
            aria-label={
                shown
                    ? (ariaLabel ?? (state === 'saved' ? labels.saveBarSaved : labels.saveBarLabel))
                    : undefined
            }
            className={cn(shown && BAR, className) || undefined}
            onFocus={(event: FocusEvent<HTMLDivElement>) => {
                onFocus?.(event);
                focusInside.current = true;
            }}
            onBlur={(event: FocusEvent<HTMLDivElement>) => {
                onBlur?.(event);
                const next = event.relatedTarget;
                if (next instanceof Node && event.currentTarget.contains(next)) return;
                if (next === null && !event.target.isConnected) return;
                focusInside.current = false;
            }}
        >
            <span
                data-slot="save-bar-status"
                role="status"
                className={cn(STATUS, failed && shown && STATUS_ERROR)}
            >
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
                            type="button"
                            variant="outline"
                            size="sm"
                            loading={busy}
                            onClick={() => {
                                const submitter = closeSubmitter.current;
                                submitter?.form?.requestSubmit(submitter);
                            }}
                        >
                            {labels.saveBarSaveClose}
                        </Button>
                    ) : null}
                    <Button type="submit" name="intent" value="save" size="sm" loading={busy}>
                        {failed ? labels.saveBarRetry : labels.saveBarSave}
                    </Button>
                    {saveAndClose && !failed ? (
                        <button
                            ref={closeSubmitter}
                            type="submit"
                            name="intent"
                            value="save-close"
                            hidden
                            tabIndex={-1}
                            aria-hidden="true"
                        />
                    ) : null}
                </span>
            ) : null}
        </div>
    );
}
