import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Card } from '../card';

export type SettingsCardProps = Omit<ComponentProps<typeof Card>, 'title'> & {
    /** The card's heading. */
    title: string;
    /** The heading's element. */
    titleAs?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** A line under the heading. */
    description?: string;
    /** Under the rows: a `SaveBar`. */
    footer?: ReactNode;
    /** The rows. */
    children?: ReactNode;
};

const CARD = 'gap-0 py-0 overflow-visible';
const TITLE = 'px-[18px] pt-3.5 text-[15px] font-semibold';
const DESCRIPTION = 'text-muted-foreground px-[18px] pt-0.5 text-[12.5px]';
const ROWS = 'mt-2';

/**
 * A card of settings: a heading (`h2` by default, `titleAs` for another level), a description
 * line, its `SettingsRow`s, and a `footer`, which is where a `SaveBar` goes.
 *
 * It is the shipped `Card` with its gap and its block padding taken off, so the rows draw their
 * own rules edge to edge. It is `overflow-visible`, where a card clips: a `SaveBar` in the footer
 * sticks to the viewport's bottom edge while the card runs past it, and a clipping card would hold
 * it in place. The bar rounds its own lower corners for that reason.
 *
 * The other props and `className` land on the card.
 */
export function SettingsCard({
    title,
    titleAs: Heading = 'h2',
    description,
    footer,
    className,
    children,
    ...rest
}: SettingsCardProps) {
    return (
        <Card {...rest} className={cn(CARD, className)}>
            <Heading data-slot="settings-card-title" className={TITLE}>
                {title}
            </Heading>
            {description ? <p className={DESCRIPTION}>{description}</p> : null}
            <div className={ROWS}>{children}</div>
            {footer}
        </Card>
    );
}
