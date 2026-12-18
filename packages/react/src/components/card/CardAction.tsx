import { use, type ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { CARD_ACTION_LINKED, CardLinkContext } from './cardLink';

export type CardActionProps = ComponentProps<'div'>;

/**
 * A control placed at the end of a card's header, beside the title. In a linked card it is
 * positioned, so a control in it is painted above the link's cover and stays pressable, as long as
 * it follows the `CardTitle` in source order; written before the title it lies under the cover.
 */
export function CardAction({ className, children, ...rest }: CardActionProps) {
    const link = use(CardLinkContext);
    return (
        <div
            {...rest}
            data-slot="card-action"
            className={cn(
                'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
                link && CARD_ACTION_LINKED,
                className,
            )}
        >
            {children}
        </div>
    );
}
