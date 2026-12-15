import {
    COPY_LABELS,
    copyShortcutKeys,
    selectElementText,
    selectsWholeText,
} from '@noix-dev/brix-core';
import { useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, ComponentPropsWithRef, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { buttonVariants } from '../button';
import { EyeIcon, EyeOffIcon, TriangleAlertIcon } from '../icon';
import { Tooltip } from '../tooltip';
import { CopyButton } from './CopyButton';
import { CopyHint } from './CopyHint';
import {
    COPY_FIELD_BOX,
    COPY_FIELD_BOX_ONCE,
    COPY_FIELD_BOX_ONCE_WRAP,
    COPY_FIELD_BOX_WRAP,
    COPY_FIELD_BUTTON,
    COPY_FIELD_ONCE,
    COPY_FIELD_STRIP,
    COPY_FIELD_STRIP_ICON,
    COPY_FIELD_VALUE,
    COPY_FIELD_VALUE_WRAP,
    COPY_SR_ONLY,
} from './copyClasses';

export type CopyFieldProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The value shown and copied. */
    value: string;
    /**
     * The text drawn in place of `value`, which stays what is copied and what `onCopied`
     * receives. Not given, `value` is drawn; any string, the empty one too, is drawn as given.
     */
    display?: string;
    /** The copy button's name. */
    label?: string;
    /** Shows bullets in place of the value until it is revealed. */
    masked?: boolean;
    /** Draws the shown-once warning strip. */
    once?: boolean;
    /** Lets the value wrap onto more lines instead of being cut with an ellipsis. */
    wrap?: boolean;
    /** Whether a masked value is shown. Give it and the caller owns it. */
    revealed?: boolean;
    /** Whether a masked value starts shown while the field keeps its own state. */
    defaultRevealed?: boolean;
    /** Called with what the toggle asks for. */
    onRevealedChange?: (revealed: boolean) => void;
    /** The value is on the clipboard: what was copied. */
    onCopied?: (value: string) => void;
    /** The value could not be copied. */
    onCopyFailed?: () => void;
    /** The shown-once strip's text, in place of the default two sentences. */
    warning?: ReactNode;
};

const MASK = '•'.repeat(24);

/**
 * A read-only field that shows one value in monospace, with a copy button attached. The value is
 * on one line with an ellipsis where it does not fit; the whole value is what is copied.
 *
 * `masked` shows 24 bullets instead of the value, always 24 so the length does not leak, and the
 * real value is not in the document until it is revealed (the toggle before the copy button;
 * `revealed`, `defaultRevealed` and `onRevealedChange`, not timed out). Copying works without
 * revealing. When the clipboard refuses, a shown value is selected and a hint names the keys to
 * press; a masked, hidden one selects nothing and the hint says to show it first.
 *
 * `display` is drawn in place of the value, such as a key in groups of four (`groupText`); the
 * value is still what the button copies and what `onCopied` receives. A copy by hand of the whole
 * displayed text puts the plain value on the clipboard as well; a copy of part of it copies what
 * the browser copies, because a part of a displayed string cannot be mapped back to the value.
 *
 * `once` joins a warning strip to the field's top edge for a value that can never be read again:
 * `warning` replaces the strip's text. The frame has no `overflow-hidden`, because that would clip
 * the buttons' focus rings.
 *
 * `wrap` lets the value, or `display`, wrap onto as many lines as it needs, broken anywhere a run
 * without spaces would overflow, instead of being cut: the box grows from its one-line height
 * (36px at the normal size, 50px at the touch size) and the buttons stay at its top end. A
 * one-line value sits where it sits without `wrap`. A masked value keeps one line while it is
 * hidden and wraps once it is revealed. A copy by hand of the whole wrapped display still puts
 * the plain value on the clipboard. While it wraps, the box and the value carry `data-wrap`,
 * which the touch size reads to keep a one-line value where it is.
 */
export function CopyField({
    value,
    display,
    label,
    masked = false,
    once = false,
    wrap = false,
    revealed,
    defaultRevealed = false,
    onRevealedChange,
    onCopied,
    onCopyFailed,
    warning,
    className,
    ...rest
}: CopyFieldProps) {
    const labels = useFamilyLabels(COPY_LABELS);
    const [shown, setShown] = useControllableState({
        value: revealed,
        defaultValue: defaultRevealed,
        onChange: onRevealedChange,
    });
    const valueEl = useRef<HTMLElement | null>(null);
    const hidden = masked && !shown;
    /** A hidden masked value keeps one line, so the box wraps only what is shown. */
    const wrapping = wrap && !hidden;

    // What the hint line says, and the value it was shown for: a hint belongs to that value. The
    // reveal hint reads as the keys once the value is shown, and then selects it.
    const [asked, setAsked] = useState<{ kind: 'press' | 'reveal'; value: string } | null>(null);
    const [keys, setKeys] = useState<string[]>([]);
    const hint =
        asked && asked.value === value
            ? asked.kind === 'reveal' && !hidden
                ? 'press'
                : asked.kind
            : null;

    const select = (): void => {
        if (valueEl.current) selectElementText(valueEl.current);
    };

    // A copy by hand of the whole displayed text carries the plain value: only while a display
    // that differs from the value is shown and has text, and the selection is one range that is
    // not collapsed, touches the value and whose text, trimmed, is all of the value's text,
    // trimmed. That takes a range ending just past the value, as a triple-click leaves it. A part
    // of the value, or the value with other text beside it, is left to the browser.
    const onCopyByHand = (event: ClipboardEvent<HTMLElement>): void => {
        const el = valueEl.current;
        if (!el || display === undefined || display === value || hidden) return;
        if (!event.clipboardData) return;
        if (!selectsWholeText(el, el.ownerDocument.defaultView?.getSelection() ?? null)) return;
        event.clipboardData.setData('text/plain', value);
        event.preventDefault();
    };

    useEffect(() => {
        if (asked?.kind === 'reveal' && asked.value === value && !hidden) select();
    }, [asked, value, hidden]);

    return (
        <div {...rest} data-slot="copy-field" className={cn(once && COPY_FIELD_ONCE, className)}>
            {once ? (
                <div data-slot="copy-field-warning" className={COPY_FIELD_STRIP}>
                    <TriangleAlertIcon className={COPY_FIELD_STRIP_ICON} />
                    <span>
                        {warning ?? (
                            <>
                                <b>{labels.copyOnceTitle}</b> {labels.copyOnceText}
                            </>
                        )}
                    </span>
                </div>
            ) : null}
            <div
                data-slot="copy-field-box"
                data-wrap={wrapping ? '' : undefined}
                className={cn(
                    wrapping ? COPY_FIELD_BOX_WRAP : COPY_FIELD_BOX,
                    once && COPY_FIELD_BOX_ONCE,
                    once && wrapping && COPY_FIELD_BOX_ONCE_WRAP,
                )}
            >
                <code
                    ref={valueEl}
                    data-slot="copy-field-value"
                    data-wrap={wrapping ? '' : undefined}
                    className={wrapping ? COPY_FIELD_VALUE_WRAP : COPY_FIELD_VALUE}
                    onCopy={onCopyByHand}
                >
                    {hidden ? (
                        <>
                            <span aria-hidden="true">{MASK}</span>
                            <span className={COPY_SR_ONLY}>{labels.copyMasked}</span>
                        </>
                    ) : (
                        (display ?? value)
                    )}
                </code>
                {masked ? (
                    <Tooltip
                        as="label"
                        trigger={
                            <button
                                data-slot="copy-field-reveal"
                                data-variant="ghost"
                                data-size="icon-sm"
                                type="button"
                                aria-pressed={shown}
                                className={cn(
                                    buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
                                    COPY_FIELD_BUTTON,
                                )}
                                onClick={() => setShown(!shown)}
                            >
                                {shown ? <EyeOffIcon /> : <EyeIcon />}
                            </button>
                        }
                        content={labels.copyReveal}
                    />
                ) : null}
                <CopyButton
                    value={value}
                    label={label}
                    size="sm"
                    failedLabel={hidden ? labels.copyRevealFirst : labels.copyPressKeys}
                    className={COPY_FIELD_BUTTON}
                    onCopied={(copied) => {
                        setAsked(null);
                        onCopied?.(copied);
                    }}
                    onCopyFailed={() => {
                        setKeys(copyShortcutKeys());
                        if (hidden) {
                            setAsked({ kind: 'reveal', value });
                        } else {
                            setAsked({ kind: 'press', value });
                            select();
                        }
                        onCopyFailed?.();
                    }}
                />
            </div>
            {hint ? (
                <CopyHint
                    template={hint === 'reveal' ? labels.copyRevealFirst : labels.copyPressKeys}
                    keys={keys}
                />
            ) : null}
        </div>
    );
}
