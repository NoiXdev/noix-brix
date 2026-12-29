import type { BreakpointName } from '@noix-dev/brix-core';
import {
    useEffect,
    useRef,
    useState,
    type ComponentProps,
    type FocusEvent,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
    type RefObject,
} from 'react';
import { cn } from '../../lib/cn';
import { SearchIcon } from '../icon';
import { Keycap } from '../keycap';
import { Tooltip } from '../tooltip';
import {
    RESULT_WINDOW_TRIGGER,
    RESULT_WINDOW_TRIGGER_CAP,
    RESULT_WINDOW_TRIGGER_COMPACT,
    RESULT_WINDOW_TRIGGER_TIP,
    RESULT_WINDOW_TRIGGER_TIP_KEYS,
    resultWindowTriggerBelow,
    resultWindowTriggerCapBelow,
    resultWindowTriggerFloor,
    resultWindowTriggerLabelBelow,
} from './resultWindowTriggerClasses';

/**
 * Whether the main pointer is a finger, as the keycaps' own media query asks it. Asked as the
 * tooltip opens, never while rendering.
 */
function isFinger(): boolean {
    return (
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(hover: none) and (pointer: coarse)').matches
    );
}

export type ResultWindowTriggerProps = Omit<ComponentProps<'button'>, 'children' | 'type'> & {
    /** The button's text and its accessible name ("Search"). */
    label: string;
    /** The shortcut to show, one cap per key (`['⌘', 'K']`). None by default. */
    keys?: string[];
    /**
     * Whether the trigger is the square with the glyph alone, at every width; the label stays its
     * name. `true` wins over `compactBelow`; `false` leaves the breakpoint in charge. Give it a
     * boolean from the start where it changes, so that the button is never drawn anew.
     */
    compact?: boolean;
    /**
     * The breakpoint of the window under which the trigger is the square, decided in CSS (`'lg'` is
     * narrower than 1024px). Unset, the full form at every width. Going from unset to a name, with
     * `compact` unset too, draws the button anew.
     */
    compactBelow?: BreakpointName;
};

/**
 * The button a result window opens from: drawn like the outline button, in the placeholder ink,
 * with a search glyph, its `label` and the keycaps of the caller's shortcut. Under the pointer it
 * takes a muted fill and the full ink. Its name is its label; the glyph and the keycaps are hidden
 * from assistive technology. A consumer's `ref` and DOM props land on the native button.
 *
 * Restated from the Vue family (`ResultWindowTrigger.vue`). It opens nothing itself and binds no
 * key: the caller sets the window's `open` from its own `onClick`, and wires the shortcut it shows
 * (the window's docblock has a recipe for Ctrl/Cmd+K). To have the shortcut announced as well, pass
 * `aria-keyshortcuts="Control+K"`, which lands on the button: the attribute takes fixed words, so
 * the component does not guess it from `keys`.
 *
 * ITS WIDTH. 240px where there is room; in a flex row it gives way down to 160px, cutting the
 * label. A width class of the caller's (`w-`, `size-` or `max-w-`, at any breakpoint) is taken as it
 * is, with no floor.
 *
 * IN A NARROW BAR. `compactBelow` names a breakpoint of the window under which the trigger is a
 * 32px square with the glyph, and `compact` makes it one at every width. The square is the same
 * button in the same colours, and a caller's class sizes the full form only. The breakpoint
 * is decided in CSS; it follows the window, not the bar, so a bar beside a navigation column names
 * the next breakpoint up. The label stays the button's text, hidden from sight.
 *
 * WHAT THE SQUARE DROPPED comes back in a tooltip under it, the label and the keycaps, on hover
 * and on keyboard focus, and only while the button really is the square. It is for the eye: it is
 * no part of the button's name or description, so the label is read once. It is the shipped
 * `Tooltip`, so it also opens when a window that closes hands the focus back to the square, and
 * closes as the focus moves on, on Escape and on a press. Where the main pointer is a finger it
 * stays shut then: after a press on the square no focus opens it, until Tab leaves the square.
 *
 * DISABLED. Natively disabled it fades by half and answers no pointer, as a `Button` does.
 *
 * ON A TOUCH SCREEN. The touch control size draws the square 48 by 48 with a 20px glyph and the
 * full form 48px high. The keycaps are dropped there and wherever the main pointer is a finger, in
 * the button and in the tooltip.
 */
export function ResultWindowTrigger({
    label,
    keys,
    compact,
    compactBelow,
    className,
    ...rest
}: ResultWindowTriggerProps) {
    // A trigger given neither prop is the bare button. One given `compact`, true or false, stays
    // inside its tooltip, so turning it does not draw the button anew and take the focus from it.
    const canCompact = compact !== undefined || compactBelow !== undefined;
    /** The breakpoint that decides, while `compact` does not. */
    const below = compact ? undefined : compactBelow;

    const labelRef = useRef<HTMLSpanElement | null>(null);
    const [open, setOpen] = useState(false);
    /** A press opened the window, and Tab has not left the square since: a focus is its return. */
    const pressedRef = useRef(false);

    /**
     * Whether the button is the square now. Under a breakpoint the stylesheet decides, so the
     * drawn label is asked rather than the window's width: it is out of the flow exactly while it
     * is hidden from sight, whatever the application's breakpoints or the reader's font size are.
     */
    const isSquare = (): boolean => {
        if (compact) return true;
        const el = labelRef.current;
        return Boolean(below && el && getComputedStyle(el).position === 'absolute');
    };
    const latest = useRef(isSquare);
    useEffect(() => {
        latest.current = isSquare;
    });

    // An open tooltip goes as the button turns into the full form, which says all of it itself.
    useEffect(() => {
        if (!open) return;
        const ask = () => {
            if (!latest.current()) setOpen(false);
        };
        ask();
        window.addEventListener('resize', ask);
        return () => window.removeEventListener('resize', ask);
    }, [open, compact, below]);

    const drawn = (
        <TriggerButton
            {...rest}
            label={label}
            keys={keys}
            compact={compact}
            below={below}
            canCompact={canCompact}
            className={className}
            labelRef={labelRef}
            consumer={rest}
            asks={isSquare}
            pressedRef={pressedRef}
        />
    );
    if (!canCompact) return drawn;

    return (
        <Tooltip
            side="bottom"
            aria-hidden="true"
            open={open}
            onOpenChange={(next) =>
                setOpen(next && isSquare() && !(pressedRef.current && isFinger()))
            }
            trigger={drawn}
            content={
                <span data-slot="result-window-trigger-tip" className={RESULT_WINDOW_TRIGGER_TIP}>
                    <span>{label}</span>
                    {keys?.length ? (
                        <span
                            data-slot="result-window-trigger-keys"
                            className={RESULT_WINDOW_TRIGGER_TIP_KEYS}
                        >
                            {keys.map((key, index) => (
                                <Keycap key={index} keys={[key]} />
                            ))}
                        </span>
                    ) : null}
                </span>
            }
        />
    );
}

/**
 * The button itself, on its own so that the tooltip's wiring reaches it as props, with the caller's
 * own beside it (`consumer`). The library adds the open tooltip to whatever description its trigger
 * has, so the button writes the caller's own and leaves the wired one behind: the tooltip repeats
 * the name, which is read once. And as the full form it hands the pointer and the focus to the
 * caller's handlers only, never to the library's, which would close every other open tooltip before
 * it asked whether this one may open.
 */
function TriggerButton({
    label,
    keys,
    compact,
    below,
    canCompact,
    className,
    labelRef,
    consumer,
    asks,
    pressedRef,
    ...rest
}: Omit<ResultWindowTriggerProps, 'compactBelow'> & {
    below: BreakpointName | undefined;
    canCompact: boolean;
    labelRef: RefObject<HTMLSpanElement | null>;
    consumer: ComponentProps<'button'>;
    asks: () => boolean;
    pressedRef: RefObject<boolean>;
}) {
    const wired = canCompact
        ? {
              onPointerMove: (event: PointerEvent<HTMLButtonElement>) =>
                  (asks() ? rest : consumer).onPointerMove?.(event),
              onFocus: (event: FocusEvent<HTMLButtonElement>) =>
                  (asks() ? rest : consumer).onFocus?.(event),
              onClick: (event: MouseEvent<HTMLButtonElement>) => {
                  rest.onClick?.(event);
                  pressedRef.current = true;
              },
              onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
                  rest.onKeyDown?.(event);
                  if (event.key === 'Tab') pressedRef.current = false;
              },
          }
        : {};
    return (
        <button
            {...rest}
            {...wired}
            aria-describedby={consumer['aria-describedby']}
            type="button"
            data-slot="result-window-trigger"
            data-compact={compact ? '' : undefined}
            data-compact-below={below}
            className={cn(
                RESULT_WINDOW_TRIGGER,
                resultWindowTriggerFloor(cn(className)),
                // The label hidden from sight is placed against the button, or it could widen the
                // page from inside a header that clips.
                canCompact && 'relative',
                compact && RESULT_WINDOW_TRIGGER_COMPACT,
                resultWindowTriggerBelow({ compactBelow: below }),
                className,
            )}
        >
            <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
            <span
                ref={labelRef}
                data-slot="result-window-trigger-label"
                className={cn(
                    'truncate',
                    compact && 'sr-only',
                    resultWindowTriggerLabelBelow({ compactBelow: below }),
                )}
            >
                {label}
            </span>
            {(keys ?? []).map((key, index) => (
                <Keycap
                    // The caps are positions in one shortcut; a key may repeat.
                    key={index}
                    keys={[key]}
                    aria-hidden="true"
                    className={cn(
                        index === 0 ? 'ms-auto' : 'ms-0.5',
                        RESULT_WINDOW_TRIGGER_CAP,
                        compact && 'hidden',
                        resultWindowTriggerCapBelow({ compactBelow: below }),
                    )}
                />
            ))}
        </button>
    );
}
