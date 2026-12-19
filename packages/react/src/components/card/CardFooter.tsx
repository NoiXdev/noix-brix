import { use, type ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { CARD_FOOTER_LINKED, CardLinkContext } from './cardLink';

export type CardFooterProps = ComponentProps<'div'>;

/**
 * A tinted strip along the bottom of a card, for actions or totals.
 *
 * In a linked card the footer keeps its rest ground under the pointer: its tint is drawn as one
 * opaque colour, the same colour it draws at rest, so the card's hover ground stops at its rule.
 * A background you give it still wins.
 */
export function CardFooter({ className, children, ...rest }: CardFooterProps) {
    const linked = !!use(CardLinkContext);
    return (
        <div
            {...rest}
            data-slot="card-footer"
            className={cn(
                'bg-muted/50 rounded-b-xl border-t p-4 group-data-[size=sm]/card:p-3 flex items-center',
                linked && CARD_FOOTER_LINKED,
                className,
            )}
        >
            {children}
        </div>
    );
}
