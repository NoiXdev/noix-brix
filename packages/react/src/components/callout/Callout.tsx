import { CALLOUT_LABELS } from '@noix-dev/brix-core';
import { useEffect, useRef } from 'react';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { hasContent, nodeOr } from '../../lib/slotContent';
import { CALLOUT_SIZE } from './sizes';
import { stateToneClasses, stateToneEdgeClasses, type StateTone } from '../badge';
import {
    CircleAlertIcon,
    CircleCheckIcon,
    FileTextIcon,
    InfoIcon,
    TriangleAlertIcon,
    XIcon,
} from '../icon';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type CalloutProps = Omit<ComponentProps<'div'>, 'title'> & {
    /** Which of the five states the notice is in. */
    tone?: StateTone;
    /** `inline` is a box; `banner` is a full-width strip with one edge. */
    variant?: 'inline' | 'banner';
    /** The title, as words. */
    title?: ReactNode;
    /** The element the title is drawn as. The look does not depend on it. */
    titleAs?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** The glyph, in place of the tone's own. */
    icon?: ReactNode;
    /** Draw no glyph, not even a given one. */
    hideIcon?: boolean;
    /** Buttons or links drawn under the body (beside it, in a banner). */
    actions?: ReactNode;
    /** Draw a dismiss control. The family holds no state: it only calls `onDismiss`. */
    dismissible?: boolean;
    /** The reader pressed the dismiss control. Nothing has been hidden. */
    onDismiss?: (event: MouseEvent<HTMLButtonElement>) => void;
    /**
     * `md` (default), `lg` for a page's lead message, `display` for a screen read from
     * afar. A banner takes no size and is drawn at `md`; `display` draws no actions and
     * no dismiss control.
     */
    size?: 'md' | 'lg' | 'display';
};

const GLYPH = {
    neutral: FileTextIcon,
    info: InfoIcon,
    success: CircleCheckIcon,
    warning: TriangleAlertIcon,
    danger: CircleAlertIcon,
} as const;

/**
 * A notice inside a page, in the five state tones the badge draws: a 10% wash of the state role
 * under that role's on-wash ink, with an edge of the role at 40% (`neutral`: the muted ground
 * under `--foreground` and the plain border). Every word in it is that one ink, which is one
 * gated pairing per tone; the title is set apart by weight. The tone is never colour alone: each
 * has its own glyph (`info` an `i`, `success` a tick, `warning` a triangle, `danger` a circle
 * with a mark, `neutral` a page) and the title is words. Class strings for the colour come from
 * the badge's maps, so the two families cannot drift apart.
 *
 * Two shapes. `inline` (the default) is a rounded box on a page or a card. `banner` is a strip
 * for the space between a top bar and the page: no radius, one edge (the bottom) and the whole
 * width; its text, action and dismiss sit on one row and wrap under each other when the strip
 * is narrow. Washed only: a solid banner cannot be drawn for `danger`, which has no foreground
 * role.
 *
 * Every part is optional: the glyph (`hideIcon`, or `icon` for another), the title, the body
 * (`children`), the `actions` (an outline small `Button`, or a link, which takes the callout's own
 * ink) and the dismiss control (`dismissible`). A part given nothing (`null`, `false`, an empty
 * string) is not drawn. The title is a `div` unless `titleAs` names a heading level.
 *
 * It has NO ROLE of its own: a notice that is on the page from the start is content and a
 * region role would announce nothing useful. A notice that appears later is the caller's to
 * announce, by passing `role="status"` or `role="alert"`, which lands on the root with every
 * other prop; `className` replaces what it collides with. Announcement is not promised: a region
 * that is already on the page when its text changes is announced; one inserted already filled is
 * announced unreliably (`alert` is the reliable one), and no screen reader was tried.
 *
 * It holds NO DISMISSED STATE. The dismiss control only calls `onDismiss`, with the click event;
 * hiding the callout (and remembering that it was hidden) is the caller's, who stops rendering it.
 * The control holds the focus when it is pressed, so removing the callout drops focus to the
 * document: the caller moves it somewhere sensible. The control is named by the label contract's
 * `dismiss` key.
 *
 * Three sizes. `md` (the default) is 13px type and an 18px glyph. `lg` is 15px, a 20px glyph and
 * 8px between paragraphs: a page's lead message. `display` is for a screen read from a distance:
 * the title at 28px in the heading face, the body at 22px, a 32px glyph and 12px between
 * paragraphs; it draws no actions and no dismiss control (a wall screen is not touched), with a
 * development warning when either is given. The banner takes no size: it is drawn at `md`, with a
 * development warning. The inks do not change with the size.
 *
 * Paragraphs that are the body's own children are 6px apart (`[:where(&>p+p)]:mt-1.5`); a body
 * of one paragraph is unchanged. The rule has no specificity, so a margin the consumer puts on a
 * paragraph wins, and it reaches no paragraph inside a block the consumer draws.
 *
 * A link in the body or the actions takes the callout's ink. The rule skips what `Button` draws
 * (`data-slot="button"`); an anchor styled with `buttonVariants` has to carry that attribute too.
 */
export function Callout({
    tone = 'info',
    variant = 'inline',
    title,
    titleAs: Title = 'div',
    icon,
    hideIcon = false,
    actions,
    dismissible = false,
    onDismiss,
    size: askedSize = 'md',
    className,
    children,
    ...rest
}: CalloutProps) {
    const labels = useFamilyLabels(CALLOUT_LABELS);
    const banner = variant === 'banner';
    // The size drawn: a banner takes none.
    const size = banner ? 'md' : askedSize;
    const display = size === 'display';
    const Glyph = GLYPH[tone];
    const withActions = hasContent(actions);

    // StrictMode runs a mount effect twice on one instance; the ref keeps it to one warning.
    const warned = useRef(false);
    useEffect(() => {
        if (process.env.NODE_ENV === 'production' || warned.current) return;
        warned.current = true;
        if (banner && askedSize !== 'md') {
            console.warn(
                'Warning: `Callout` takes no size in the `banner` variant.\n\n' +
                    'The banner is drawn at `md`. Leave `size` out, or use the `inline` variant.',
            );
        }
        if (display && (withActions || dismissible)) {
            console.warn(
                'Warning: `Callout` draws no actions and no dismiss control at the `display` size.\n\n' +
                    'A screen read from a distance is not touched: remove them, or use `lg`.',
            );
        }
        // Once per mount, as the Vue family's `onMounted`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div
            {...rest}
            data-slot="callout"
            data-tone={tone}
            data-variant={variant}
            className={cn(
                'flex items-start gap-3 border text-[13px] leading-[1.45] [&_a:not([data-slot=button])]:font-semibold [&_a:not([data-slot=button])]:text-current [&_a:not([data-slot=button])]:underline [&_a:not([data-slot=button])]:underline-offset-3',
                stateToneClasses[tone],
                stateToneEdgeClasses[tone],
                banner
                    ? 'items-center rounded-none border-x-0 border-t-0 px-4 py-[9px]'
                    : 'rounded-lg px-3.5 py-3',
                CALLOUT_SIZE.root[size],
                className,
            )}
        >
            {!hideIcon && (
                <span
                    data-slot="callout-icon"
                    className={cn(
                        'mt-px shrink-0 [&_svg]:size-[18px]',
                        banner && 'mt-0',
                        CALLOUT_SIZE.icon[size],
                    )}
                >
                    {nodeOr(icon, <Glyph />)}
                </span>
            )}
            <div
                data-slot="callout-content"
                className={cn(
                    'min-w-0 flex-1 [overflow-wrap:anywhere]',
                    banner && 'flex flex-wrap items-center gap-x-3.5 gap-y-1',
                )}
            >
                {hasContent(title) && (
                    <Title
                        data-slot="callout-title"
                        className={cn('block font-bold', CALLOUT_SIZE.title[size])}
                    >
                        {title}
                    </Title>
                )}
                {hasContent(children) && (
                    <div
                        data-slot="callout-body"
                        className={cn(
                            'not-first:mt-0.5 [:where(&>p+p)]:mt-1.5',
                            banner && 'not-first:mt-0',
                            CALLOUT_SIZE.body[size],
                        )}
                    >
                        {children}
                    </div>
                )}
                {withActions && !display && (
                    <div
                        data-slot="callout-actions"
                        className={cn('mt-2.5 flex flex-wrap items-center gap-3', banner && 'mt-0')}
                    >
                        {actions}
                    </div>
                )}
            </div>
            {dismissible && !display && (
                <button
                    type="button"
                    data-slot="callout-dismiss"
                    aria-label={labels.dismiss}
                    className={cn(
                        '-me-[5px] -mt-[3px] grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-current outline-none hover:bg-current/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                        banner && 'mt-0',
                    )}
                    onClick={onDismiss}
                >
                    <XIcon />
                </button>
            )}
        </div>
    );
}
