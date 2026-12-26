import { UPDATE_NOTICE_LABELS } from '@noix-dev/brix-core';
import type { ComponentProps, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { XIcon } from '../icon';

export type UpdateNoticeProps = Omit<ComponentProps<'div'>, 'children' | 'role'> & {
    /** Whether a newer build is known and not dismissed. False draws nothing. */
    available: boolean;
    /** The reader asked for the reload. Nothing has been reloaded. */
    onReload?: () => void;
    /** The reader waved the notice away. */
    onDismiss?: () => void;
    /**
     * The dismiss glyph. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an
     * empty or whitespace-only string, an empty fragment) draws the default `XIcon`, as a Vue
     * slot that renders nothing falls back to its default; `0` is content.
     */
    closeIcon?: ReactNode;
};

/**
 * Tells the reader a newer build is deployed. It takes one boolean and calls two callbacks, and it
 * never reloads the page itself: the page may hold unsaved input, so what a reload means is the
 * application's call. `onReload` and `onDismiss` are what to pass; pair them with
 * `createUpdateCheck`, whose `available` is this component's prop and whose `dismiss` answers
 * the second callback.
 *
 * Bottom-left, `z-40`: above the page and below `Dialog` (`z-50`) and the toast stack. Absent
 * until `available`, like a toast, so a page that has to look at it declares an open state.
 *
 * A consumer places it with `className`, as in `<UpdateNotice className="left-60" />`. The class is merged
 * with `cn()`, so it replaces `left-4` rather than sitting beside it, where the stylesheet's order
 * would pick the winner. A move to the **opposite edge** of either axis has to clear the default
 * itself, because `bottom-*` and `top-*` are different merge groups (as are `left-*` and
 * `right-*`) and a bare `top-4` therefore leaves the notice pinned bottom *and* top, stretched
 * the height of the viewport: `<UpdateNotice className="bottom-auto top-4" />` is the working form.
 * Position stays an attribute (ADR 0017).
 *
 * The consumer's spread sits **before** the component's own attributes, so a consumer cannot
 * overwrite `role="status"`, the live region this family exists to announce from. Class, style
 * and listeners still flow.
 *
 * The close glyph is a node prop, `closeIcon` (ADR 0013), and the default is the drawn
 * `XIcon`, where the upstream had the literal character.
 *
 * COLOUR. The ground is solid `--primary`. The title is `--primary-foreground` at full strength,
 * the second line and the dismiss glyph are the same ink at 85%, and the reload button inverts
 * the pair: a `--primary-foreground` ground with `--primary` ink.
 *
 * The 85% is the measured floor, not a taste. The upstream drew 75% and 60%; over the themes'
 * declared values 75% fails 4.5:1 in three of six readings and 60% fails it in all six. 85% is
 * the last share whose worst reading clears it (noix, dark, 4.54), and `contract.json` holds it
 * as an `indicators` entry whose site is this file. It is an sRGB alpha, a class of the form
 * `text-primary-foreground/85`, because the gate measures an sRGB composite: a perceptual
 * `color-mix` is a different colour, and in dark it can read further from the ground than the
 * pure ink does. The test holds the class and refuses the mix.
 *
 * The reload button needs no entry of its own. Contrast is symmetric, so the full-strength pair
 * the gate already holds (`--primary-foreground` on `--primary`) is its reading backwards. The
 * shadow is a mix of `--primary` in sRGB, never a hex, so it follows the theme.
 */
export function UpdateNotice({
    available,
    onReload,
    onDismiss,
    closeIcon,
    className,
    ...rest
}: UpdateNoticeProps) {
    const labels = useFamilyLabels(UPDATE_NOTICE_LABELS);

    if (!available) {
        return null;
    }

    return (
        <div
            {...rest}
            role="status"
            data-testid="update-notice"
            className={cn(
                'bg-primary text-primary-foreground ring-primary-foreground/15 fixed bottom-4 left-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-[10px] py-2.5 pr-3 pl-3.5 text-[13px] shadow-[0_8px_24px_color-mix(in_srgb,var(--primary)_30%,transparent)] ring-1',
                className,
            )}
        >
            <div className="min-w-0">
                <b data-testid="update-title" className="block font-bold">
                    {labels.updateTitle}
                </b>
                <span
                    data-testid="update-text"
                    className="text-primary-foreground/85 block text-xs"
                >
                    {labels.updateText}
                </span>
            </div>
            <button
                type="button"
                data-testid="update-reload"
                className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 focus-visible:ring-primary-foreground focus-visible:ring-offset-primary flex-none cursor-pointer rounded-md px-3 py-1.5 text-[13px] font-semibold focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                onClick={() => onReload?.()}
            >
                {labels.updateReload}
            </button>
            <button
                type="button"
                data-testid="update-dismiss"
                aria-label={labels.dismiss}
                className="text-primary-foreground/85 hover:text-primary-foreground focus-visible:ring-primary-foreground grid size-5 flex-none cursor-pointer place-items-center rounded focus-visible:ring-2 focus-visible:outline-none"
                onClick={() => onDismiss?.()}
            >
                {nodeOr(closeIcon, <XIcon className="size-3.5" strokeWidth="2.4" />)}
            </button>
        </div>
    );
}
