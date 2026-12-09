import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { CardRegionContext, useCardRegion } from './cardRegion';

export type CardProps = ComponentProps<'div'> & {
    /** `sm` tightens the card's spacing and pulls its title down to a smaller size. */
    size?: 'default' | 'sm';
    /** Makes the card a region named by its title. */
    region?: boolean;
};

/** Whether a name the consumer gave says anything. */
const says = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

/**
 * A surface that groups related content, made of a header, content and a footer.
 *
 * A NAMED REGION. `region` makes the card a landmark a screen reader lists under its title's
 * words: the root takes `role="region"` and `aria-labelledby` naming the first `CardTitle`
 * inside it (the title's own `id` when it has one, a generated one otherwise). A region with no
 * name is not a landmark, so while no title is mounted the card writes nothing new, and a title
 * that mounts later turns it on. Your own `aria-label` or `aria-labelledby` on the card wins: the
 * card then writes `role="region"` and no name of its own. A nested card is its own root, so a
 * title inside it never names the outer card. Every landmark is one more stop in a reader's list,
 * so use `region` for the few cards a page is navigated by, and give the title a real heading
 * level (`as`).
 *
 * A server render carries neither `role` nor `aria-labelledby`: the title claims the name once it
 * is mounted, so the card becomes a region on the client, before paint, with nothing for hydration
 * to disagree with. The generated id is the package's own and is drawn only then; a card calls
 * no `useId`, so the ids React generates elsewhere stay where they were. The claim is state, so a
 * card holding a title renders once more after mount, `region` or not.
 */
export function Card({
    size = 'default',
    region = false,
    className,
    children,
    ...rest
}: CardProps) {
    // Every card provides it, so a title inside a nested card never claims the outer one's name.
    const [named, claimed] = useCardRegion(region);
    const ownName = says(rest['aria-label']) || says(rest['aria-labelledby']);
    const content = (
        <div
            {...rest}
            role={region && (ownName || claimed) ? 'region' : rest.role}
            aria-labelledby={region && !ownName && claimed ? claimed : rest['aria-labelledby']}
            data-slot="card"
            data-size={size}
            className={cn(
                'ring-foreground/10 bg-card text-card-foreground gap-4 overflow-hidden rounded-xl py-4 text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl group/card flex flex-col',
                className,
            )}
        >
            {children}
        </div>
    );
    return <CardRegionContext value={named}>{content}</CardRegionContext>;
}
