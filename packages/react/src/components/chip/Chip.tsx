import { CHIP_LABELS, formatLabel } from '@noix-dev/brix-core';
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent, MouseEvent, ReactNode, Ref } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { LockIcon, XIcon } from '../icon';
import { Spinner } from '../spinner';
import {
    CHIP_BASE,
    CHIP_COUNT,
    CHIP_DISABLED,
    CHIP_FILLED,
    CHIP_ICON,
    CHIP_LABEL,
    CHIP_LOCK,
    CHIP_LOCKED_REASON,
    CHIP_REMOVE,
    CHIP_REMOVE_ICON,
    CHIP_TOGGLE,
    CHIP_TOGGLE_PRESSED,
} from './chipClasses';
import { chipTone, type ChipTone } from '../../lib/chipTone';

export type ChipProps = Omit<ComponentPropsWithRef<'span'>, 'children' | 'color'> & {
    /** The visible text, and the base of the remove button's name. */
    label: string;
    /** `static`, `removable` (with a remove button) or `toggle` (a pressed-or-not button). */
    kind?: 'static' | 'removable' | 'toggle';
    /**
     * Static and removable chips only: a toggle ignores any tone, without a word. One of the
     * badge's five semantic tones; or a consumer's own pair,
     * `{ wash: '--rental', ink: '--rental-on-wash' }`, the names of two custom properties starting
     * with `--`, drawn as a 10% wash; or a colour, `{ colour: '#f97316' }` (hex, `rgb()`, `oklch()`
     * or `oklab()`), drawn as its 10% wash under an ink derived from it: the colour moved in OKLCH
     * lightness, hue kept, until it reads 4.5:1 on the wash in light and in dark
     * (`@noix-dev/brix-tokens/tone`). The colour is never announced. A tone the chip cannot use (a
     * name that is no tone, a pair that is not two such names, a colour the maths cannot read or a
     * translucent one) draws the neutral tone and is said once in development; a colour outside
     * sRGB is mapped into it, said once too. The derived ink is measured against the shipped
     * themes' grounds; for a theme of your own pass a `DerivedTone` made with
     * `toneFromColour(colour, { grounds })`, and hold its `readings` in your own test, as you add a
     * pair to your own run of the exported theme check.
     */
    tone?: ChipTone;
    /** A number drawn after the label. */
    count?: number;
    /** Fades the chip and takes its button out of use. */
    disabled?: boolean;
    /** Draws a lock and no remove button, at full strength. */
    locked?: boolean;
    /** Why the chip is locked, read by assistive technology after "Locked". */
    lockedReason?: string;
    /** The remove button's whole name, in place of "Remove {label}". */
    removeLabel?: string;
    /**
     * The id of an element that describes the remove button, such as the hint naming the keys that
     * move the chip.
     */
    removeDescribedBy?: string;
    /**
     * A removal under way. The remove button stays, and keeps focus, but draws an 11px spinner in
     * place of its cross, is `aria-disabled` and ignores its presses. Nothing fades: busy is not
     * unavailable. Removable chips only.
     */
    busy?: boolean;
    /**
     * Whether a toggle chip is pressed. Toggle only. Once a value has been given the caller owns
     * it, and a later `undefined` is drawn as not pressed.
     */
    pressed?: boolean;
    /** Whether a toggle chip starts pressed while it keeps its own state. Toggle only. */
    defaultPressed?: boolean;
    /** Called with the value a press asks for. Toggle only. */
    onPressedChange?: (pressed: boolean) => void;
    /** Called when the remove button is pressed, or Delete or Backspace is pressed on it. */
    onRemove?: () => void;
    /** A leading glyph, drawn at 13px. A locked chip draws a lock in its place. */
    icon?: ReactNode;
};

/** The control a chip offers focus: its remove button, or itself when it is a toggle. */
function controlOf(chip: Element): HTMLElement | null {
    if (chip.getAttribute('data-kind') === 'toggle') {
        return (chip as HTMLButtonElement).disabled ? null : (chip as HTMLElement);
    }
    const button = chip.querySelector<HTMLButtonElement>('[data-slot="chip-remove"]');
    return button && !button.disabled ? button : null;
}

function setRef<T>(ref: Ref<T> | undefined, value: T | null): void {
    if (typeof ref === 'function') ref(value);
    else if (ref) (ref as { current: T | null }).current = value;
}

/**
 * A small rounded label in one of three kinds. `static` is a value to read, `removable` adds a
 * remove button, `toggle` is a pressed-or-not filter. The first two take a `tone`: one of the
 * badge's five semantic tones, a consumer's pair, or a colour; a toggle has no tone, it is
 * outlined at rest and filled when pressed.
 *
 * A removable chip never removes itself: the remove button (a press, Delete or Backspace) calls
 * `onRemove` and the parent drops the chip. When a chip goes while its remove button holds focus,
 * focus moves on to the next chip beside it, else the previous one. A `locked` chip has no remove
 * button and says why, to assistive technology, in its own text.
 */
export function Chip({
    label,
    kind = 'static',
    tone = 'neutral',
    count,
    disabled = false,
    locked = false,
    lockedReason,
    removeLabel,
    removeDescribedBy,
    busy = false,
    pressed,
    defaultPressed = false,
    onPressedChange,
    onRemove,
    icon,
    className,
    style,
    ref,
    onClick,
    ...rest
}: ChipProps) {
    const labels = useFamilyLabels(CHIP_LABELS);
    const isToggle = kind === 'toggle';
    const showRemove = kind === 'removable' && !locked;
    // A toggle ignores its tone, so it is never resolved, and never said.
    const toneParts = isToggle ? undefined : chipTone(tone);
    const [held, setPressed] = useControllableState<boolean | undefined>({
        value: pressed,
        defaultValue: defaultPressed,
        onChange: onPressedChange as ((next: boolean | undefined) => void) | undefined,
        // Once given a value, the caller keeps it: a later `undefined` is not pressed.
        latch: true,
    });
    const isPressed = held === true;

    const node = useRef<HTMLElement | null>(null);
    const attach = useCallback(
        (element: HTMLElement | null) => {
            node.current = element;
            setRef(ref as Ref<HTMLElement> | undefined, element);
        },
        [ref],
    );

    // The chip goes while its remove button holds focus: hand the focus to a neighbour while the
    // node is still in the document (React runs this before it detaches the host node), or it
    // falls to the body and a keyboard user loses their place.
    useLayoutEffect(
        () => () => {
            const self = node.current;
            if (!self) return;
            const held = self.querySelector('[data-slot="chip-remove"]');
            if (!held || document.activeElement !== held) return;
            for (const direction of ['nextElementSibling', 'previousElementSibling'] as const) {
                for (let sibling = self[direction]; sibling; sibling = sibling[direction]) {
                    if (sibling.getAttribute('data-slot') !== 'chip') continue;
                    const control = controlOf(sibling);
                    if (control) {
                        control.focus();
                        return;
                    }
                }
            }
        },
        [],
    );

    const remove = (): void => {
        if (disabled || busy) return;
        onRemove?.();
    };
    const onRemoveKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
        if (event.key !== 'Delete' && event.key !== 'Backspace') return;
        event.preventDefault();
        remove();
    };

    const content = (
        <>
            {locked ? (
                <LockIcon data-slot="chip-lock" className={CHIP_LOCK} />
            ) : icon ? (
                <span data-slot="chip-icon" className={CHIP_ICON}>
                    {icon}
                </span>
            ) : null}
            <span data-slot="chip-label" className={CHIP_LABEL}>
                {label}
            </span>
            {count !== undefined ? (
                <span data-slot="chip-count" className={CHIP_COUNT}>
                    {count}
                </span>
            ) : null}
            {showRemove ? (
                <button
                    type="button"
                    data-slot="chip-remove"
                    aria-label={removeLabel ?? formatLabel(labels.chipRemove, { label })}
                    aria-describedby={removeDescribedBy}
                    aria-disabled={busy ? true : undefined}
                    disabled={disabled}
                    className={CHIP_REMOVE}
                    onClick={remove}
                    onKeyDown={onRemoveKeyDown}
                >
                    {busy ? (
                        <Spinner size="sm" className={CHIP_REMOVE_ICON} />
                    ) : (
                        <XIcon className={CHIP_REMOVE_ICON} strokeWidth="2.6" />
                    )}
                </button>
            ) : null}
            {locked ? (
                <span data-slot="chip-locked-reason" className={CHIP_LOCKED_REASON}>
                    {lockedReason ? `${labels.chipLocked}: ${lockedReason}` : labels.chipLocked}
                </span>
            ) : null}
        </>
    );

    // A toggle is a button and the other kinds are spans; one element, so the class string is
    // written once, as the Vue template writes it.
    const Tag = (isToggle ? 'button' : 'span') as 'button';

    return (
        <Tag
            {...(rest as ComponentPropsWithRef<'button'>)}
            ref={attach}
            style={toneParts?.style ? { ...toneParts.style, ...style } : style}
            type={isToggle ? 'button' : undefined}
            data-slot="chip"
            data-kind={kind}
            data-tone={toneParts?.name}
            data-disabled={disabled ? '' : undefined}
            aria-pressed={isToggle ? isPressed : undefined}
            disabled={isToggle ? disabled : undefined}
            className={cn(
                CHIP_BASE,
                isToggle
                    ? [CHIP_TOGGLE, isPressed && CHIP_TOGGLE_PRESSED]
                    : [CHIP_FILLED, toneParts?.classes, disabled && CHIP_DISABLED],
                className,
            )}
            onClick={
                isToggle
                    ? (event: MouseEvent<HTMLButtonElement>) => {
                          onClick?.(event as unknown as MouseEvent<HTMLSpanElement>);
                          setPressed(!isPressed);
                      }
                    : onClick
            }
        >
            {content}
        </Tag>
    );
}
