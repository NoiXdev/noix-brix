import type { ComponentProps, ReactNode } from 'react';
import { EMPTY_STATE_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { hasContent, nodeOr } from '../../lib/slotContent';
import { stateToneClasses } from '../badge';
import { Button } from '../button';
import { CircleAlertIcon, InboxIcon, LockIcon, RotateCcwIcon, SearchIcon } from '../icon';

export type EmptyStateProps = Omit<ComponentProps<'div'>, 'title' | 'onReset'> & {
    /** Which state this is: it picks the glyph, the words, the tone and the built-in action. */
    variant?: 'empty' | 'no-results' | 'error' | 'no-access' | 'not-found';
    /** `block` is for a card or a table body, `page` for a whole page area. */
    size?: 'block' | 'page';
    /** The title, in place of the variant's words. */
    title?: ReactNode;
    /** The element the title is drawn as; `h3` at `block`, `h1` at `page`. */
    titleAs?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /**
     * Draws no title at all: no heading element, whatever `title`, the `title` slot or
     * `titleAs` say, so the state adds nothing to the page outline. The tile, the description
     * and the actions are unchanged. A caller who needs the state announced adds
     * `role="status"` to it.
     */
    hideTitle?: boolean;
    /** The description, in place of the variant's words. The error's message goes here. */
    description?: ReactNode;
    /** The glyph in the tile, in place of the variant's own. */
    icon?: ReactNode;
    /** The caller's buttons or links, after the built-in one. */
    actions?: ReactNode;
    /** The reader pressed "Reset filters" (drawn for `no-results` when a handler is given). */
    onReset?: () => void;
    /** The reader pressed "Try again" (drawn for `error` when a handler is given). */
    onRetry?: () => void;
};

const GLYPH = {
    empty: InboxIcon,
    'no-results': SearchIcon,
    error: CircleAlertIcon,
    'no-access': LockIcon,
    'not-found': SearchIcon,
} as const;

/**
 * A block for "there is nothing to show here", in two sizes and five variants whose glyph, words
 * and tone come with the variant: `empty`, `no-results`, `error`, `no-access` and `not-found`.
 * The glyph sits in a tile (`--muted-foreground` on `--muted`, a graphic held to 3:1; the error's
 * tile takes the danger tone), under a title that is a real heading and a description in
 * `--muted-foreground`. Loading is not a variant: it is `Skeleton`.
 *
 * `size="block"` is for a card or a table body; `size="page"` is for the whole page area, with
 * more room, a larger tile and title, and solid built-in buttons. The title is an `h3` at `block`
 * and an `h1` at `page`; `titleAs` names another level, and the look does not follow it.
 * `hideTitle` draws no title and no heading at all.
 *
 * The words are the label contract's (`emptyState*` keys); `title` and `description` replace
 * them, and the error's message goes in the description. An empty override (`null`, `false`, an
 * empty or whitespace-only string) falls back to the variant's own words. A built-in button is
 * drawn only when it has something to do: "Reset filters" for `no-results` when `onReset` is
 * given, "Try again" for `error` when `onRetry` is given. The caller's own `actions` come after
 * it; a "back to ..." link is one of them.
 *
 * It has NO ROLE and no live region: a state that replaces a page is the caller's to announce
 * (`role="status"` on the root lands with every other prop), and focus is not moved to the title
 * when a page-size state appears. `className` is merged and replaces what it collides with.
 */
export function EmptyState({
    variant = 'empty',
    size = 'block',
    title,
    titleAs,
    hideTitle = false,
    description,
    icon,
    actions,
    onReset,
    onRetry,
    className,
    ...rest
}: EmptyStateProps) {
    const labels = useFamilyLabels(EMPTY_STATE_LABELS);
    const page = size === 'page';
    const Glyph = GLYPH[variant];
    const Title = titleAs ?? (page ? 'h1' : 'h3');
    const words = {
        empty: [labels.emptyStateEmptyTitle, labels.emptyStateEmptyText],
        'no-results': [labels.emptyStateNoResultsTitle, labels.emptyStateNoResultsText],
        error: [labels.emptyStateErrorTitle, labels.emptyStateErrorText],
        'no-access': [labels.emptyStateNoAccessTitle, labels.emptyStateNoAccessText],
        'not-found': [labels.emptyStateNotFoundTitle, labels.emptyStateNotFoundText],
    }[variant];
    const showReset = variant === 'no-results' && onReset !== undefined;
    const showRetry = variant === 'error' && onRetry !== undefined;
    const buttonVariant = page ? 'default' : 'outline';
    const buttonSize = page ? 'default' : 'sm';

    return (
        <div
            {...rest}
            data-slot="empty-state"
            data-variant={variant}
            data-size={size}
            className={cn(
                'grid justify-items-center gap-1.5 text-center',
                page ? 'px-6 py-[72px]' : 'px-6 py-8',
                className,
            )}
        >
            <span
                data-slot="empty-state-tile"
                className={cn(
                    'mb-1.5 grid place-items-center',
                    variant === 'error'
                        ? stateToneClasses.danger
                        : 'bg-muted text-muted-foreground',
                    page
                        ? 'size-14 rounded-2xl [&_svg]:size-[26px]'
                        : 'size-11 rounded-xl [&_svg]:size-5',
                )}
            >
                {nodeOr(icon, <Glyph />)}
            </span>
            {!hideTitle && (
                <Title
                    data-slot="empty-state-title"
                    className={cn(
                        'font-heading font-bold tracking-[-0.01em] [overflow-wrap:anywhere]',
                        page ? 'text-xl' : 'text-[15px]',
                    )}
                >
                    {nodeOr(title, words[0])}
                </Title>
            )}
            <p
                data-slot="empty-state-description"
                className={cn(
                    'max-w-[44ch] text-muted-foreground [overflow-wrap:anywhere]',
                    page ? 'text-sm' : 'text-[13px]',
                )}
            >
                {nodeOr(description, words[1])}
            </p>
            {(showReset || showRetry || hasContent(actions)) && (
                <div
                    data-slot="empty-state-actions"
                    className="mt-2.5 flex flex-wrap justify-center gap-2"
                >
                    {showReset && (
                        <Button variant={buttonVariant} size={buttonSize} onClick={() => onReset()}>
                            {labels.emptyStateResetFilters}
                        </Button>
                    )}
                    {showRetry && (
                        <Button variant={buttonVariant} size={buttonSize} onClick={() => onRetry()}>
                            <RotateCcwIcon />
                            {labels.emptyStateRetry}
                        </Button>
                    )}
                    {actions}
                </div>
            )}
        </div>
    );
}
