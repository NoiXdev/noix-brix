import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { Card } from '../card';

export type SettingsCardProps = Omit<ComponentProps<typeof Card>, 'title'> & {
    /** The card's heading. */
    title: string;
    /** The heading's element. */
    titleAs?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** A line under the heading. */
    description?: string;
    /** A short status beside the title: a `Badge` with a semantic tone. */
    badge?: ReactNode;
    /**
     * Where a badge goes: `beside` keeps it on the title's line and drops it under a title that
     * wraps; `inline` lets it follow the title's last word. Only read while a badge is given.
     */
    badgeLayout?: 'beside' | 'inline';
    /** Under the rows: a `SaveBar`. */
    footer?: ReactNode;
    /** The rows. */
    children?: ReactNode;
};

const CARD = 'gap-0 py-0 overflow-visible';
const TITLE = 'px-[18px] pt-3.5 text-[15px] font-semibold';
const DESCRIPTION = 'text-muted-foreground px-[18px] pt-0.5 text-[12.5px]';
const ROWS = 'mt-2';
const TITLE_LINE = 'flex flex-wrap items-center gap-x-2 gap-y-1 px-[18px] pt-3.5';
const TITLE_BESIDE = 'min-w-0 text-[15px] font-semibold [overflow-wrap:anywhere]';
const BADGE_BESIDE = 'shrink-0';
const TITLE_LINE_INLINE = 'px-[18px] pt-3.5';
const TITLE_INLINE = 'inline text-[15px] font-semibold [overflow-wrap:anywhere]';
const BADGE_INLINE = 'ms-2 align-[2px]';

/**
 * A card of settings: a heading (`h2` by default, `titleAs` for another level), a description
 * line, its `SettingsRow`s, and a `footer`, which is where a `SaveBar` goes.
 *
 * It is the shipped `Card` with its gap and its block padding taken off, so the rows draw their
 * own rules edge to edge. It is `overflow-visible`, where a card clips: a `SaveBar` in the footer
 * sticks to the viewport's bottom edge while the card runs past it, and a clipping card would hold
 * it in place. The bar rounds its own lower corners for that reason.
 *
 * `badge` puts a short status beside the title: the shipped `Badge` with a semantic tone is what
 * it is for. It is drawn after the heading, outside it, so the heading's name stays the title.
 * `badgeLayout="beside"` (the default) keeps it on the title's line and drops it under a title that
 * wraps, at the start; `inline` lets it follow the title's last word. A badge that is nothing
 * (`false`, `null`, an empty string) draws the card as it is without one.
 *
 * The other props and `className` land on the card.
 */
export function SettingsCard({
    title,
    titleAs: Heading = 'h2',
    description,
    badge,
    badgeLayout = 'beside',
    footer,
    className,
    children,
    ...rest
}: SettingsCardProps) {
    return (
        <Card {...rest} className={cn(CARD, className)}>
            {hasContent(badge) ? (
                <div
                    data-slot="settings-card-title-line"
                    className={badgeLayout === 'inline' ? TITLE_LINE_INLINE : TITLE_LINE}
                >
                    <Heading
                        data-slot="settings-card-title"
                        className={badgeLayout === 'inline' ? TITLE_INLINE : TITLE_BESIDE}
                    >
                        {title}
                    </Heading>
                    <span
                        data-slot="settings-card-badge"
                        className={badgeLayout === 'inline' ? BADGE_INLINE : BADGE_BESIDE}
                    >
                        {badge}
                    </span>
                </div>
            ) : (
                <Heading data-slot="settings-card-title" className={TITLE}>
                    {title}
                </Heading>
            )}
            {description ? <p className={DESCRIPTION}>{description}</p> : null}
            <div className={ROWS}>{children}</div>
            {footer}
        </Card>
    );
}
