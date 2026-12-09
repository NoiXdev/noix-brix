import {
    useCallback,
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    type ChangeEvent,
    type ComponentPropsWithoutRef,
    type CSSProperties,
    type FocusEvent,
    type KeyboardEvent,
    type ReactNode,
    type Ref,
} from 'react';
import { Dialog as DialogPrimitive, Popover as PopoverPrimitive } from 'radix-ui';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { portalBoundaryProps } from '../../lib/portalBoundary';
import { nodeOr } from '../../lib/slotContent';
import { CalendarDaysIcon, XIcon } from '../icon';

/** What a picker reaches through the field's `ref`. */
export interface DateFieldHandle {
    /** The text input, for the picker's native validity. */
    readonly input: HTMLInputElement | null;
}

export type DateFieldProps = Omit<
    ComponentPropsWithoutRef<'input'>,
    'className' | 'style' | 'children' | 'value' | 'defaultValue' | 'placeholder' | 'disabled'
> & {
    /** `data-slot` of the outer element. */
    slotName: string;
    text: string;
    onTextChange?: (text: string) => void;
    placeholder: string;
    open: boolean;
    onOpenChange?: (open: boolean) => void;
    /** Below the picker's breakpoint: the calendar opens as a bottom sheet. */
    narrow: boolean;
    /** The picker's own parse or bounds error; a parent's aria-invalid is separate. */
    error?: boolean;
    disabled?: boolean;
    /**
     * The input's `inputMode`: the number pad for dates, the text keyboard where `:` and a
     * space are typed. Not named `inputMode`, so a caller's forwarded `inputMode` stays an
     * attribute and this value still wins over it.
     */
    keyboard?: 'numeric' | 'text';
    /**
     * Rewrites the text while it is typed at its end (the date pickers put in the dots).
     * Deleting, typing in the middle and pasting are left alone.
     */
    mask?: (text: string) => string;
    /** The error paragraph's text; the `dateInvalid` label when not given. */
    errorText?: string;
    className?: string;
    style?: CSSProperties;
    onCommit?: () => void;
    onClear?: () => void;
    /** The layer is up and focus may move into it. */
    onOpened?: () => void;
    /** The open button's glyph; anything that draws nothing draws the package's calendar. */
    calendarIcon?: ReactNode;
    /** The clear button's glyph; anything that draws nothing draws the package's cross. */
    clearIcon?: ReactNode;
    /** What the layer holds: the picker's calendar. */
    children?: ReactNode;
    ref?: Ref<DateFieldHandle>;
    /** The picker's consumer `ref`, which lands on the text input beside the field's own. */
    inputRef?: Ref<HTMLInputElement>;
};

/** Hands `node` to a ref of any kind; `setInput` hands it `null` again when the input goes. */
function assign(ref: Ref<HTMLInputElement> | undefined, node: HTMLInputElement | null): void {
    if (typeof ref === 'function') {
        ref(node);
    } else if (ref) {
        ref.current = node;
    }
}

// The resting edge, the full-strength focus ring on a background gap and the invalid edge are
// the Input's own control-state recipe, moved to the wrapper so the two buttons sit inside it.
const iconButton =
    'text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none';

/**
 * The shell every date picker shares: the text input with its clear and open-calendar
 * buttons, the layer the calendar sits in (a popover, or a bottom sheet when `narrow`), and
 * the component's own error text. The calendar is `children`. It owns no date: the picker holds
 * the value and the open state, passes the text and its error in, and handles `onTextChange`,
 * `onCommit` (blur, Enter), `onClear` and `onOpened` (the layer is up and focus may move into
 * it).
 *
 * The picker forwards its other props here: everything but `className` and `style` lands on the
 * input, before the field's own attributes, so `type`, `inputMode`, `autoComplete`, `value`,
 * `placeholder`, `disabled`, `aria-invalid` (while the field's own error shows) and the merged
 * `aria-describedby` are the field's. A consumer's `onChange`, `onKeyDown` and `onBlur` run first
 * and the field's own work after them, whatever they do. A `readOnly` input locks the buttons
 * like `disabled` does. The glyphs are the `calendarIcon` and `clearIcon` props (ADR 0013).
 *
 * The layer is the engine's popover and dialog, imported here directly, as the Vue field imports
 * its engine's: the field anchors the popover on the whole box and triggers it from the calendar
 * button, and draws its own panel. Each layer's outermost element in the portal ends React's
 * dispatch there (ADR 0024).
 *
 * The error's native validity is the picker's to set (see `useDateField`): a prop reaches this
 * component only on the next render, too late for an Enter's implicit submit.
 */
export function DateField({
    slotName,
    text,
    onTextChange,
    placeholder,
    open,
    onOpenChange,
    narrow,
    error = false,
    disabled = false,
    keyboard = 'numeric',
    mask,
    errorText,
    className,
    style,
    onCommit,
    onClear,
    onOpened,
    calendarIcon,
    clearIcon,
    children,
    ref,
    inputRef,
    onChange: consumerOnChange,
    onKeyDown: consumerOnKeyDown,
    onBlur: consumerOnBlur,
    ...rest
}: DateFieldProps) {
    const labels = useUiLabels();

    const readonly = rest.readOnly !== undefined && rest.readOnly !== false;
    const locked = disabled || readonly;

    const inputEl = useRef<HTMLInputElement | null>(null);
    const fieldEl = useRef<HTMLDivElement>(null);

    const errorId = `${useId()}-error`;

    // One callback for the field's life, so the consumer's ref is not handed null and the input
    // again on every render.
    const setInput = useCallback(
        (node: HTMLInputElement | null) => {
            inputEl.current = node;
            assign(inputRef, node);
            return () => {
                inputEl.current = null;
                assign(inputRef, null);
            };
        },
        [inputRef],
    );

    useImperativeHandle(
        ref,
        () => ({
            get input() {
                return inputEl.current;
            },
        }),
        [],
    );

    // --- The layer: a popover, or a bottom sheet on a phone. ---

    /** Set when the layer closes because of a click or focus elsewhere: focus stays there. */
    const closedFromOutside = useRef(false);

    useEffect(() => {
        if (open) {
            closedFromOutside.current = false;
        }
    }, [open]);

    /**
     * The open state as last asked for, so one gesture asks once. One Escape in the input reaches
     * the layer's own document listener first and then the field's keydown handler, with no
     * render between them: the second would otherwise ask the owner to close a second time (a
     * range picker that commits a pending start on close would commit it twice). Written by each
     * request and after every commit, never in render. `defaultPrevented` is not the signal: a
     * consumer's handler runs first and could veto the field's own close with it.
     */
    const openNow = useRef(open);
    useLayoutEffect(() => {
        openNow.current = open;
    });

    function setOpen(value: boolean): void {
        const next = value && !locked;
        if (next === openNow.current) {
            return;
        }
        openNow.current = next;
        onOpenChange?.(next);
    }

    function onInput(event: ChangeEvent<HTMLInputElement>): void {
        consumerOnChange?.(event);
        const el = event.target;
        const native = event.nativeEvent;
        const typedAtEnd =
            typeof InputEvent !== 'undefined' &&
            native instanceof InputEvent &&
            native.inputType === 'insertText' &&
            el.selectionStart === el.value.length;
        if (mask && typedAtEnd) {
            // Written to the element as well: when the mask swallows a keystroke (a dot after an
            // automatic one) the text does not change, so nothing else would touch the input.
            el.value = mask(el.value);
        }
        onTextChange?.(el.value);
    }

    function clear(): void {
        onClear?.();
        inputEl.current?.focus();
    }

    function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        consumerOnKeyDown?.(event);
        if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
        } else if (event.key === 'Escape' && open) {
            // Claimed, so a surrounding dialog does not take the same Escape: in a browser the
            // popover layer is gone before the key reaches the document. A closed popover leaves
            // Escape alone, for the dialog to close. Where the layer has already asked to close
            // for this key, `setOpen` asks no second time.
            event.preventDefault();
            setOpen(false);
        } else if (event.key === 'Enter') {
            // No preventDefault: the surrounding form still submits, with the committed value.
            onCommit?.();
        }
    }

    function onBlur(event: FocusEvent<HTMLInputElement>): void {
        consumerOnBlur?.(event);
        onCommit?.();
    }

    // Opening hands focus to the calendar (onto the selected day), so the arrow keys walk the
    // grid. A microtask later, as the Vue field waits a tick: the layer's content is in place.
    function onOpenAutoFocus(event: Event): void {
        event.preventDefault();
        queueMicrotask(() => onOpened?.());
    }

    function onCloseAutoFocus(event: Event): void {
        event.preventDefault();
        if (!closedFromOutside.current) {
            inputEl.current?.focus();
        }
    }

    // The field itself (input, clear, open) is not "outside": typing on while the calendar is
    // open is fine, and the open button toggles it itself.
    function onInteractOutside(event: Event): void {
        const target = event.target;
        if (target instanceof Node && fieldEl.current?.contains(target)) {
            event.preventDefault();
            return;
        }
        closedFromOutside.current = true;
    }

    const describedBy =
        [rest['aria-describedby'], error ? errorId : null].filter(Boolean).join(' ') || undefined;

    return (
        <div data-slot={slotName} className={cn('w-full', className)} style={style}>
            <PopoverPrimitive.Root open={open && !narrow} onOpenChange={setOpen}>
                <PopoverPrimitive.Anchor asChild>
                    <div
                        ref={fieldEl}
                        className={cn(
                            'border-muted-foreground dark:bg-input/30 flex h-8 w-full min-w-0 items-center rounded-lg border bg-transparent pr-0.5 transition-colors',
                            'focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2',
                            'has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3',
                            disabled &&
                                'bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50',
                        )}
                    >
                        <input
                            {...rest}
                            ref={setInput}
                            type="text"
                            inputMode={keyboard}
                            autoComplete="off"
                            value={text}
                            placeholder={placeholder}
                            disabled={disabled}
                            aria-invalid={error ? 'true' : rest['aria-invalid']}
                            aria-describedby={describedBy}
                            className="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm"
                            onChange={onInput}
                            onBlur={onBlur}
                            onKeyDown={onKeyDown}
                        />
                        <button
                            type="button"
                            tabIndex={-1}
                            data-testid="date-field-clear"
                            aria-label={labels.dateClear}
                            disabled={locked}
                            className={cn(iconButton, text === '' && 'invisible')}
                            onClick={clear}
                        >
                            {nodeOr(clearIcon, <XIcon className="size-3.5" />)}
                        </button>
                        <PopoverPrimitive.Trigger asChild>
                            <button
                                type="button"
                                data-testid="date-field-open"
                                aria-label={labels.dateOpen}
                                disabled={locked}
                                className={iconButton}
                            >
                                {nodeOr(calendarIcon, <CalendarDaysIcon />)}
                            </button>
                        </PopoverPrimitive.Trigger>
                    </div>
                </PopoverPrimitive.Anchor>
                <PopoverPrimitive.Portal>
                    <PopoverPrimitive.Content
                        align="start"
                        sideOffset={4}
                        collisionPadding={8}
                        className="border-border bg-popover z-50 rounded-xl border p-2.5 shadow-lg outline-none"
                        onOpenAutoFocus={onOpenAutoFocus}
                        onCloseAutoFocus={onCloseAutoFocus}
                        onInteractOutside={onInteractOutside}
                        {...portalBoundaryProps()}
                    >
                        {children}
                    </PopoverPrimitive.Content>
                </PopoverPrimitive.Portal>
            </PopoverPrimitive.Root>

            {/* Phone: the same content as a sheet from the bottom. */}
            <DialogPrimitive.Root open={open && narrow} onOpenChange={setOpen}>
                <DialogPrimitive.Portal>
                    {/* The scrim is the one fixed swatch, as in Dialog: no role exists for it. */}
                    <DialogPrimitive.Overlay
                        className="fixed inset-0 z-50 bg-black/40"
                        {...portalBoundaryProps()}
                    />
                    <DialogPrimitive.Content
                        data-testid="date-field-sheet"
                        aria-describedby={undefined}
                        className="bg-popover ring-foreground/10 fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-[18px] px-4 pt-3 pb-4 shadow-xl ring-1 outline-none"
                        onOpenAutoFocus={onOpenAutoFocus}
                        onCloseAutoFocus={onCloseAutoFocus}
                        {...portalBoundaryProps()}
                    >
                        <DialogPrimitive.Title className="sr-only">
                            {labels.dateCalendar}
                        </DialogPrimitive.Title>
                        <div
                            aria-hidden="true"
                            className="bg-border mx-auto mb-2.5 h-1 w-10 rounded-full"
                        />
                        {children}
                    </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>

            {error ? (
                <p
                    id={errorId}
                    data-testid="date-field-error"
                    className="text-destructive mt-1 text-[11px]"
                >
                    {errorText ?? labels.dateInvalid}
                </p>
            ) : null}
        </div>
    );
}
