import { COPY_LABELS } from '@noix-dev/brix-core';
import { useState } from 'react';
import type { ComponentPropsWithRef, MouseEvent } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { buttonVariants } from '../button';
import { CheckIcon, CopyIcon } from '../icon';
import { Tooltip } from '../tooltip';
import { COPY_SR_ONLY, COPY_SURFACE_CODE, COPY_TICK } from './copyClasses';
import { useCopy } from './useCopy';

export type CopyButtonProps = Omit<
    ComponentPropsWithRef<'button'>,
    'children' | 'value' | 'type' | 'aria-label'
> & {
    /** What is copied. */
    value?: string;
    /** Where the text comes from instead of `value`: awaited; a throw or rejection is a failure. */
    getValue?: () => string | Promise<string>;
    /** The button's name. It never changes. */
    label?: string;
    /** Draws the label as text beside the glyph, in an outlined small button. */
    labelled?: boolean;
    /** The icon-only button's size. A labelled button is always small. */
    size?: 'default' | 'sm' | 'xs';
    /** `code` re-inks the button for the code surface. */
    surface?: 'default' | 'code';
    /**
     * The wording of a failure in place of "Copying did not work.", with `{keys}` where the
     * shortcut goes. Give it only where the caller has selected the text for the user, as the
     * field and the snippet do. It is what is announced and what a sighted user is shown for two
     * seconds.
     */
    failedLabel?: string;
    /** Takes the button out of use. */
    disabled?: boolean;
    /** The text is on the clipboard: what was copied. */
    onCopied?: (value: string) => void;
    /** The text could not be copied. */
    onCopyFailed?: () => void;
};

const SIZES = { default: 'icon', sm: 'icon-sm', xs: 'icon-xs' } as const;

/**
 * A button that copies a value to the clipboard and says so for two seconds. Its name never
 * changes ("Copy job link"): the confirmation is a polite announcement in a live region, the
 * glyph turning into a tick, and, on the icon-only form, a tooltip reading "Copied" that the
 * button holds open for the window. `getValue` wins over `value` and may be asynchronous; a throw
 * or a rejection is a failure, like a clipboard that refuses.
 *
 * A failure copies nothing and claims nothing: the live region, the tooltip and the labelled form's
 * text say only that copying did not work, and `onCopyFailed` is called. They name no keys, because
 * a lone button has selected nothing and pressing them would copy nothing. There is no fallback
 * through `execCommand`. The field and the snippet of this family select their text and name the
 * keys through `failedLabel`.
 *
 * The icon-only button is named through `Tooltip as="label"`, so its name is the tooltip's hidden
 * copy of the label. During the copied window the tooltip's content is `Copied` drawn as
 * `aria-hidden` beside the label as screen-reader-only text, meant to keep the name what it was:
 * the suites' name helper computes it so, and no browser or screen reader has confirmed that an
 * `aria-hidden` child of a hidden naming target is left out (`docs/residuals.md`). The
 * labelled form draws the label as text, names itself with `aria-label` and has no tooltip: its
 * visible text reads "Copied" for the window while the name stays (a label-in-name mismatch for
 * two seconds, recorded in `docs/residuals.md`).
 *
 * `surface="code"` re-inks the button for `--code-surface`: its ink, its hover wash and its focus
 * ring are `--code-foreground`, the tick keeps that ink (no `--success` reading exists there).
 *
 * A handler given to the button runs before the copy, and `className` lands on the button.
 */
export function CopyButton({
    value,
    getValue,
    label,
    labelled = false,
    size = 'default',
    surface = 'default',
    failedLabel,
    disabled = false,
    onCopied,
    onCopyFailed,
    className,
    onClick,
    ...rest
}: CopyButtonProps) {
    const labels = useFamilyLabels(COPY_LABELS);
    const name = label ?? labels.copy;
    const { copied, failed, status, copy } = useCopy({
        value,
        getValue,
        onCopied,
        onCopyFailed,
        failedLabel,
    });
    // What the user asked of the tooltip by pointing at the button or leaving it.
    const [asked, setAsked] = useState(false);

    const buttonClass = cn(surface === 'code' && COPY_SURFACE_CODE, className);
    const press = (event: MouseEvent<HTMLButtonElement>): void => {
        onClick?.(event);
        void copy();
    };

    return (
        <>
            {labelled ? (
                <button
                    {...rest}
                    data-slot="copy-button"
                    data-variant="outline"
                    data-size="sm"
                    type="button"
                    disabled={disabled}
                    aria-label={name}
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), buttonClass)}
                    onClick={press}
                >
                    {copied ? (
                        <CheckIcon className={surface === 'code' ? undefined : COPY_TICK} />
                    ) : (
                        <CopyIcon />
                    )}
                    {failed ? status : copied ? labels.copied : name}
                </button>
            ) : (
                <Tooltip
                    as="label"
                    open={copied || failed || asked}
                    onOpenChange={setAsked}
                    trigger={
                        <button
                            {...rest}
                            aria-label={undefined}
                            data-slot="copy-button"
                            data-variant="ghost"
                            data-size={SIZES[size]}
                            type="button"
                            disabled={disabled}
                            className={cn(
                                buttonVariants({ variant: 'ghost', size: SIZES[size] }),
                                buttonClass,
                            )}
                            onClick={press}
                        >
                            {copied ? (
                                <CheckIcon className={surface === 'code' ? undefined : COPY_TICK} />
                            ) : (
                                <CopyIcon />
                            )}
                        </button>
                    }
                    content={
                        copied || failed ? (
                            <>
                                <span aria-hidden="true">{copied ? labels.copied : status}</span>
                                <span className={COPY_SR_ONLY}>{` ${name}`}</span>
                            </>
                        ) : (
                            name
                        )
                    }
                />
            )}
            <span role="status" data-slot="copy-status" className={COPY_SR_ONLY}>
                {status}
            </span>
        </>
    );
}
