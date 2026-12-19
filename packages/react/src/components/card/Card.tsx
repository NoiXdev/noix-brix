import { safeHref, type LinkTarget } from '@noix-dev/brix-core';
import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { CARD_LINKED, CardLinkArrowContext, CardLinkContext } from './cardLink';
import { CardRegionContext, useCardRegion } from './cardRegion';

export type CardProps = ComponentProps<'div'> & {
    /** `sm` tightens the card's spacing and pulls its title down to a smaller size. */
    size?: 'default' | 'sm';
    /** Makes the card a region named by its title. */
    region?: boolean;
    /** Makes the card a link to this destination, a path or a route object, drawn in its title. */
    to?: LinkTarget;
    /** Makes the card a plain link to this address, drawn in its title; `to` wins over it. */
    href?: string;
    /**
     * Draws an arrow after the title's words, inside the link. Read only while the card is a link;
     * ignored otherwise. Write the title's words on the `CardTitle` tag's line, so no space is
     * left before the arrow.
     */
    arrow?: boolean;
    /**
     * Called for a primary press without modifier keys on the link of a string `to`, not when the
     * press was cancelled before it. Cancel the event and route. It overrides the application's
     * link door for this card. React-only.
     */
    onNavigate?: LinkNavigate;
};

/** Whether a name the consumer gave says anything. */
const says = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

/** An address as a plain anchor, or `null` when there is none or core's rule refuses it. */
function plainLink(href: string | undefined): DrawnLink | null {
    const safe = safeHref(href, 'link');
    return safe === null ? null : { as: 'a', props: { href: safe }, follow: () => false };
}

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
 *
 * A LINK. `to` draws the card as a link through the application's link door (`LinkDoorProvider`),
 * else a plain anchor whose plain press goes to `onNavigate`; `href` draws a plain anchor whose
 * address passes core's `safeHref`, never handed to `onNavigate`, and a refused one draws no link.
 * `to` wins over `href`. The first `CardTitle` draws the link around its words, so the link's name
 * is the title and the rest of the card is read as text beside it; the link covers the card, so a
 * press anywhere on it follows the link. Give the title a heading level, and put nothing pressable
 * in it: everything inside the title is drawn inside the link. A `CardAction` that follows the
 * title in source order is lifted above the cover; a control in the description, the content or the
 * footer needs `relative` of its own to stay pressable. Text in a linked card cannot be selected
 * with the pointer. A linked card takes the interactive stat tile's hover ground and its focus
 * ring, shown on the card while its link has keyboard focus, and its title is underlined under the
 * pointer and under keyboard focus. `arrow` draws an arrow after the title's words, inside the
 * link, sized from the title and mirrored in a right-to-left page; leave it off where the title
 * carries a glyph of its own. Do not put a linked card inside a linked card. A consumer's `onClick`
 * on the card runs after the link has acted (the link is inside the card), so a `preventDefault()`
 * there stops nothing. A card with a link and no title draws no link at all.
 */
export function Card({
    size = 'default',
    region = false,
    to,
    href,
    arrow = false,
    onNavigate,
    className,
    children,
    ...rest
}: CardProps) {
    // Every card provides it, so a title inside a nested card never claims the outer one's name.
    const [named, claimed] = useCardRegion(region);
    const ownName = says(rest['aria-label']) || says(rest['aria-labelledby']);
    const linkDoor = useLinkDoor();
    const link = to !== undefined ? linkDoor(to, { onNavigate }) : plainLink(href);
    const content = (
        <div
            {...rest}
            role={region && (ownName || claimed) ? 'region' : rest.role}
            aria-labelledby={region && !ownName && claimed ? claimed : rest['aria-labelledby']}
            data-slot="card"
            data-size={size}
            className={cn(
                'ring-foreground/10 bg-card text-card-foreground gap-4 overflow-hidden rounded-xl py-4 text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl group/card flex flex-col',
                link && CARD_LINKED,
                className,
            )}
        >
            {children}
        </div>
    );
    // Every card provides both, so a title inside a nested card never takes the outer one's.
    return (
        <CardRegionContext value={named}>
            <CardLinkContext value={link}>
                <CardLinkArrowContext value={arrow}>{content}</CardLinkArrowContext>
            </CardLinkContext>
        </CardRegionContext>
    );
}
