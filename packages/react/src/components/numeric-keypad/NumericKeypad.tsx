import {
    NUMERIC_KEYPAD_LABELS,
    claimHardwareKeys,
    formatLabel,
    keypadKeyOf,
} from '@noix-dev/brix-core';
import type { NumericKeypadLabels } from '@noix-dev/brix-core';
import {
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
    type Ref,
    type SyntheticEvent,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { buttonVariants } from '../button';
import { reasonButtonClass, refuseKey, refusePointer, refusePress } from '../button/busy';
import { Spinner } from '../spinner';
import {
    NUMERIC_KEYPAD,
    NUMERIC_KEYPAD_ACTION,
    NUMERIC_KEYPAD_GLYPH,
    NUMERIC_KEYPAD_KEY,
    NUMERIC_KEYPAD_PRESSED,
    NUMERIC_KEYPAD_SPINNER,
    NUMERIC_KEYPAD_STATUS,
    NUMERIC_KEYPAD_SUBMIT,
} from './numericKeypadClasses';

/**
 * What the caller reaches through `ref`: the Vue family's `defineExpose({ focus })`. Not exported,
 * as the Vue family exports no name for it; a caller types its ref with
 * `ComponentProps<typeof NumericKeypad>['ref']`.
 */
interface NumericKeypadHandle {
    /** Focuses the pad's tab stop. Does nothing while the pad is disabled. */
    focus(): void;
}

export type NumericKeypadProps = Omit<
    ComponentProps<'div'>,
    'children' | 'role' | 'dir' | 'onSubmit' | 'defaultValue' | 'ref'
> & {
    /** The digits typed so far. Give it and the caller owns it. */
    value?: string;
    /** The starting value while the pad keeps its own. `''` by default. */
    defaultValue?: string;
    /** Called with the value after a digit key or backspace changed it. */
    onValueChange?: (value: string) => void;
    /** Digits that would make the value longer than this are refused. No limit when left out. */
    maxLength?: number;
    /** OK stays unavailable while the value is shorter than this. 1 by default. */
    minLength?: number;
    /** Disables every key: faded, out of the tab order, taking nothing. Wins over `busy`. */
    disabled?: boolean;
    /** The caller is working: every press refused, keys at full strength, OK a spinner. */
    busy?: boolean;
    /**
     * Take digits, Backspace, Delete and Enter from a hardware keyboard while the pad is mounted
     * (the last pad mounted takes them). On by default.
     */
    hardwareKeys?: boolean;
    /** Overrides the five phrases member by member; the rest keep the contract's. */
    labels?: Partial<NumericKeypadLabels>;
    /** OK was pressed at `minLength` digits or more: called with the value. */
    onSubmit?: (value: string) => void;
    /**
     * Drawn in OK's cell instead of OK: the caller's own control, which then owns the submit. A
     * node, or a function given `{ value, ready }` (`ready` once the value reaches `minLength`).
     */
    action?: ReactNode | ((scope: { value: string; ready: boolean }) => ReactNode);
    /** The pad's handle: `focus()`. */
    ref?: Ref<NumericKeypadHandle>;
};

/** The keys in their drawn order: three to a row. */
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'backspace', '0', 'submit'] as const;
type Key = (typeof KEYS)[number];

/** How long a pressed key keeps its look at the least, so a quick tap still shows. */
const PRESS_MS = 120;

function given(name: unknown): boolean {
    return typeof name === 'string' && name.trim() !== '';
}

/**
 * An on-screen number pad: twelve keys in a 3 x 4 grid, 1 to 9, then backspace, 0 and OK, that
 * type a string of digits, for a touch screen with no keyboard. It has no display of its own:
 * pair it with an `Input` (with `inputMode="none"`) or a `PinField` with `interactive` off on the
 * same value.
 *
 * THE VALUE. A digit key appends its digit to the value as it stands, letters and all (the caller
 * validates), and backspace takes the last character; nothing else rewrites the value. With
 * `maxLength`, a digit that would make the value longer is refused: the key still flashes
 * pressed and nothing is reported. A value longer than `maxLength` given from outside is left
 * alone. OK calls `onSubmit` with the value; below `minLength` (1 by default) it is unavailable:
 * `aria-disabled`, focusable and in the arrow order, faded as a button disabled with a reason is,
 * its ring whole, and described by a hidden `numericKeypadMinimum` (no tooltip: the caller's
 * visible copy says it for sight).
 *
 * THE PRESS. A key under a primary pointer, or the focused key under Enter or Space, takes
 * `data-pressed`: it inverts (`--background` on `--foreground`) and settles 2% smaller where
 * motion is allowed, for as long as it is held and for at least 120ms, so a quick tap still shows.
 * It acts on the click. A held Enter presses once; backspace does not repeat.
 *
 * KEYBOARD. The pad is one tab stop: the key focused last, `1` at first. The arrows move between
 * the keys in the drawn grid and clamp at its edges; Home and End go to the first and the last key
 * of the row, with Ctrl to `1` and to the last key. An arrow, Home or End with Alt or Meta is left
 * to the browser. The grid is drawn left to right in every reading direction (`dir="ltr"`).
 *
 * BUSY AND DISABLED. `busy` keeps every key at full strength and focusable with `aria-disabled`,
 * refuses every press (a click, a middle click, Enter, Space, the pointer going down) and draws a
 * `Spinner` on OK, which carries `aria-busy` as the group does. `disabled` disables every key
 * natively (the recipe's fade, out of the tab order) and wins over `busy`.
 *
 * NAME AND ANNOUNCEMENT. The group is named `numericKeypadGroup` unless the caller gives an
 * `aria-label` or an `aria-labelledby` (name it after the field it fills). A polite live region
 * inside it says `numericKeypadCount` after every change of the value, never the digit, and
 * nothing at mount.
 *
 * HARDWARE KEYS. With `hardwareKeys` (on by default) the pad takes a keyboard's keys while it is
 * mounted, enabled and not busy, by core's `keypadKeyOf`: a digit (a separate number pad's with
 * Num Lock on) appends and flashes its key, Backspace takes the last digit and flashes backspace,
 * Delete clears the value, and Enter presses OK when it is available. A key pressed in a field, on
 * a button or a link elsewhere, on a focused widget elsewhere (a tree's row, a grid's cell, an
 * option, a menu's row, anything in the tab order by its `tabindex`), with Ctrl, Meta or Alt,
 * while a modal the pad is not in is open, or already prevented is left alone, and so is every key
 * while nobody can see the pad (`hidden`, `display: none`, or out of the document); a key the pad
 * acts on, a refused digit included, is prevented. Of several pads on a page, the one that began
 * to take keys last takes them: mounted, switched on, enabled or no longer busy, last. A disabled
 * or busy pad holds no claim and gives the keys back to the pad before it.
 *
 * THE ACTION. `action` is drawn in OK's cell instead of OK; the pad then calls no `onSubmit`.
 *
 * Other props land on the group, before its own `role`, `dir`, `aria-busy` and `data-slot`; the
 * keys' own handlers are on the keys.
 */
export function NumericKeypad({
    value: valueProp,
    defaultValue = '',
    onValueChange,
    maxLength,
    minLength = 1,
    disabled = false,
    busy = false,
    hardwareKeys = true,
    labels,
    onSubmit,
    action,
    ref,
    className,
    ...rest
}: NumericKeypadProps) {
    const [value, setValue] = useControllableState({
        value: valueProp,
        defaultValue,
        onChange: onValueChange,
    });
    const contract = useFamilyLabels(NUMERIC_KEYPAD_LABELS);
    const text: NumericKeypadLabels = {
        ...contract,
        ...Object.fromEntries(Object.entries(labels ?? {}).filter(([, v]) => v !== undefined)),
    };

    const current = value ?? '';
    const ready = current.length >= minLength;
    const busyNow = busy && !disabled;
    const hasAction = action !== undefined && action !== null && action !== false;
    const below = !ready && !disabled;
    const ownKeys: Key[] = hasAction ? KEYS.filter((key) => key !== 'submit') : [...KEYS];

    const named = given(rest['aria-label']) || given(rest['aria-labelledby']);
    const reasonId = useId();
    const root = useRef<HTMLDivElement>(null);

    // THE TAB STOP. One key is in the tab order: the one focused last, `1` at first.
    const [tabStop, setTabStop] = useState<Key>('1');
    const stop: Key = ownKeys.includes(tabStop) ? tabStop : '1';

    // THE PRESS. A key's look while held, kept until PRESS_MS after it was set even when it is
    // let go sooner. `held` is what is down now; a key's timer runs for the first PRESS_MS.
    const [pressed, setPressedKeys] = useState<ReadonlySet<Key>>(() => new Set());
    const held = useRef(new Set<Key>());
    const timers = useRef(new Map<Key, ReturnType<typeof setTimeout>>());

    useEffect(() => {
        const own = timers.current;
        return () => {
            for (const timer of own.values()) clearTimeout(timer);
            own.clear();
        };
    }, []);

    // A press showing when the pad turns disabled or busy is let go: the pad takes no press then,
    // and a key whose keyup went elsewhere would otherwise keep its look after it is enabled again.
    // The look is dropped while rendering, what is held and the timers in the effect after it.
    const blocked = disabled || busyNow;
    const [wasBlocked, setWasBlocked] = useState(blocked);
    if (wasBlocked !== blocked) {
        setWasBlocked(blocked);
        if (blocked && pressed.size > 0) setPressedKeys(new Set());
    }
    useEffect(() => {
        if (!blocked) return;
        for (const timer of timers.current.values()) clearTimeout(timer);
        timers.current.clear();
        held.current.clear();
    }, [blocked]);

    function withPressed(key: Key, on: boolean): void {
        setPressedKeys((prev) => {
            if (prev.has(key) === on) return prev;
            const next = new Set(prev);
            if (on) next.add(key);
            else next.delete(key);
            return next;
        });
    }

    function mayPress(key: Key): boolean {
        if (disabled || busyNow) return false;
        return !(key === 'submit' && !ready);
    }

    function setPressed(key: Key): void {
        if (!mayPress(key)) return;
        const timer = timers.current.get(key);
        if (timer !== undefined) clearTimeout(timer);
        withPressed(key, true);
        held.current.add(key);
        timers.current.set(
            key,
            setTimeout(() => {
                timers.current.delete(key);
                if (!held.current.has(key)) withPressed(key, false);
            }, PRESS_MS),
        );
    }

    function release(key: Key): void {
        held.current.delete(key);
        if (!timers.current.has(key)) withPressed(key, false);
    }

    /** Shows a key pressed for PRESS_MS, as a forwarded key does. */
    function flash(key: Key): void {
        setPressed(key);
        release(key);
    }

    // THE VALUE.
    function act(key: Key): void {
        if (disabled || busyNow) return;
        if (key === 'submit') {
            if (ready && !hasAction) onSubmit?.(current);
            return;
        }
        if (key === 'backspace') {
            if (current !== '') setValue(current.slice(0, -1));
            return;
        }
        if (maxLength !== undefined && current.length >= maxLength) return;
        setValue(current + key);
    }

    /** Whether a key refuses its presses now: every key while busy, OK below the minimum. */
    function refusing(key: Key): boolean {
        return busyNow || (key === 'submit' && below);
    }

    function onClickCapture(key: Key, event: SyntheticEvent): void {
        if (refusing(key)) refusePress(event);
    }

    function onKeyDownCapture(key: Key, event: KeyboardEvent<HTMLButtonElement>): void {
        // Enter and Space only: the arrows still move between the keys while the pad is busy.
        if (refusing(key) && (event.key === 'Enter' || event.key === ' ')) refuseKey(event);
    }

    function onPointerDownCapture(key: Key, event: SyntheticEvent): void {
        if (refusing(key)) refusePointer(event);
    }

    function onPointerDown(key: Key, event: PointerEvent<HTMLButtonElement>): void {
        // A primary press only: a secondary or middle button presses nothing.
        if ((event.button ?? 0) !== 0) return;
        setTabStop(key);
        setPressed(key);
    }

    // THE ARROWS. The grid as drawn, clamped at its edges.
    function target(key: Key, event: KeyboardEvent): Key | null {
        const at = KEYS.indexOf(key);
        const row = Math.floor(at / 3);
        const own = (index: number): Key | null => {
            const found = KEYS[index];
            return found !== undefined && ownKeys.includes(found) ? found : null;
        };
        switch (event.key) {
            case 'ArrowLeft':
                return at % 3 === 0 ? key : (own(at - 1) ?? key);
            case 'ArrowRight':
                return at % 3 === 2 ? key : (own(at + 1) ?? key);
            case 'ArrowUp':
                return own(at - 3) ?? key;
            case 'ArrowDown':
                return own(at + 3) ?? key;
            case 'Home':
                return event.ctrlKey ? '1' : (own(row * 3) ?? key);
            case 'End':
                if (event.ctrlKey) return ownKeys[ownKeys.length - 1] ?? key;
                return own(row * 3 + 2) ?? own(row * 3 + 1) ?? key;
            default:
                return null;
        }
    }

    function focusKey(key: Key): void {
        root.current
            ?.querySelector<HTMLElement>(`[data-slot="numeric-keypad-key"][data-key="${key}"]`)
            ?.focus();
        setTabStop(key);
    }

    function onKeyDown(key: Key, event: KeyboardEvent<HTMLButtonElement>): void {
        if (event.key === 'Enter' || event.key === ' ') {
            // A held Enter presses once.
            if (event.key === 'Enter' && event.repeat) {
                event.preventDefault();
                return;
            }
            if (!event.repeat) setPressed(key);
            return;
        }
        if (event.altKey || event.metaKey) return;
        const next = target(key, event);
        if (next === null) return;
        event.preventDefault();
        focusKey(next);
    }

    function onKeyUp(key: Key, event: KeyboardEvent<HTMLButtonElement>): void {
        if (event.key === 'Enter' || event.key === ' ') release(key);
    }

    // THE ANNOUNCEMENT. Empty at mount; the count after every change of the value.
    const [status, setStatus] = useState('');
    const previous = useRef(current);
    const countTemplate = text.numericKeypadCount;
    useEffect(() => {
        if (previous.current === current) return;
        previous.current = current;
        setStatus(formatLabel(countTemplate, { count: current.length }));
    }, [current, countTemplate]);

    // HARDWARE KEYS. A claim and a window listener in the bubble phase, so a field's own handlers
    // and React's run first. The listener reads the latest render through a ref.
    const onWindowKeydown = (event: globalThis.KeyboardEvent): void => {
        const pad = root.current;
        if (pad === null || disabled || busyNow) return;
        const taken = keypadKeyOf(event, pad);
        if (taken === null) return;
        if (taken.kind === 'submit') {
            if (hasAction || !ready) return;
            event.preventDefault();
            flash('submit');
            onSubmit?.(current);
            return;
        }
        event.preventDefault();
        if (taken.kind === 'clear') {
            if (current !== '') setValue('');
            return;
        }
        if (taken.kind === 'backspace') {
            flash('backspace');
            act('backspace');
            return;
        }
        flash(taken.digit as Key);
        act(taken.digit as Key);
    };
    const latestKeydown = useRef(onWindowKeydown);
    // A layout effect, so a key that lands between a commit and the passive effects already reads
    // the render just committed.
    useLayoutEffect(() => {
        latestKeydown.current = onWindowKeydown;
    });
    // The claim is held only while the pad can act on a key: `hardwareKeys` on, enabled and not
    // busy. A pad that turns disabled or busy gives the keys back to the pad claimed before it, and
    // claims them again, on top, when it is enabled.
    useEffect(() => {
        const pad = root.current;
        if (!hardwareKeys || blocked || pad === null) return;
        const unclaim = claimHardwareKeys(pad);
        const listener = (event: globalThis.KeyboardEvent) => latestKeydown.current(event);
        window.addEventListener('keydown', listener);
        return () => {
            unclaim();
            window.removeEventListener('keydown', listener);
        };
    }, [hardwareKeys, blocked]);

    useImperativeHandle(
        ref,
        () => ({
            focus() {
                if (disabled) return;
                root.current
                    ?.querySelector<HTMLElement>(
                        `[data-slot="numeric-keypad-key"][data-key="${stop}"]`,
                    )
                    ?.focus();
            },
        }),
        [disabled, stop],
    );

    function keyClass(key: Key): string {
        if (key === 'submit') {
            return cn(
                buttonVariants({ variant: 'default' }),
                NUMERIC_KEYPAD_KEY,
                NUMERIC_KEYPAD_SUBMIT,
                NUMERIC_KEYPAD_PRESSED,
                below && reasonButtonClass('default'),
            );
        }
        return cn(
            buttonVariants({ variant: 'outline' }),
            NUMERIC_KEYPAD_KEY,
            NUMERIC_KEYPAD_PRESSED,
        );
    }

    const minimum = formatLabel(text.numericKeypadMinimum, { min: minLength });

    return (
        <div
            {...rest}
            {...(named ? {} : { 'aria-label': text.numericKeypadGroup })}
            ref={root}
            role="group"
            dir="ltr"
            aria-busy={busyNow ? true : undefined}
            data-slot="numeric-keypad"
            className={cn(NUMERIC_KEYPAD, className)}
        >
            {KEYS.map((key) => {
                if (key === 'submit' && hasAction) {
                    return (
                        <div
                            key={key}
                            data-slot="numeric-keypad-action"
                            className={NUMERIC_KEYPAD_ACTION}
                        >
                            {typeof action === 'function'
                                ? action({ value: current, ready })
                                : action}
                        </div>
                    );
                }
                return (
                    <button
                        key={key}
                        type="button"
                        data-slot="numeric-keypad-key"
                        data-key={key}
                        className={keyClass(key)}
                        disabled={disabled || undefined}
                        tabIndex={!disabled && key === stop ? 0 : -1}
                        aria-label={key === 'backspace' ? text.numericKeypadBackspace : undefined}
                        aria-disabled={!disabled && refusing(key) ? true : undefined}
                        aria-busy={key === 'submit' && busyNow ? true : undefined}
                        aria-describedby={key === 'submit' && below ? reasonId : undefined}
                        data-disabled-reason={key === 'submit' && below ? '' : undefined}
                        data-pressed={pressed.has(key) ? '' : undefined}
                        onClickCapture={(event) => onClickCapture(key, event)}
                        onAuxClickCapture={(event) => onClickCapture(key, event)}
                        onKeyDownCapture={(event) => onKeyDownCapture(key, event)}
                        onPointerDownCapture={(event) => onPointerDownCapture(key, event)}
                        onClick={() => act(key)}
                        onPointerDown={(event) => onPointerDown(key, event)}
                        onPointerUp={() => release(key)}
                        onPointerCancel={() => release(key)}
                        onPointerLeave={() => release(key)}
                        onLostPointerCapture={() => release(key)}
                        onBlur={() => release(key)}
                        onKeyDown={(event) => onKeyDown(key, event)}
                        onKeyUp={(event) => onKeyUp(key, event)}
                        onFocus={() => setTabStop(key)}
                    >
                        {key === 'backspace' ? (
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                                className={NUMERIC_KEYPAD_GLYPH}
                            >
                                <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z" />
                                <path d="M17 9l-6 6M11 9l6 6" />
                            </svg>
                        ) : key === 'submit' ? (
                            <>
                                {busyNow && <Spinner className={NUMERIC_KEYPAD_SPINNER} />}
                                {text.numericKeypadSubmit}
                                {below && (
                                    <span id={reasonId} hidden data-slot="numeric-keypad-reason">
                                        {minimum}
                                    </span>
                                )}
                            </>
                        ) : (
                            key
                        )}
                    </button>
                );
            })}
            <span data-slot="numeric-keypad-status" role="status" className={NUMERIC_KEYPAD_STATUS}>
                {status}
            </span>
        </div>
    );
}
