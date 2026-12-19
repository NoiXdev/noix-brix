import { use, useLayoutEffect, useState, type ComponentProps, type MouseEvent } from 'react';
import { cn } from '../../lib/cn';
import { ArrowRightIcon } from '../icon';
import {
    CARD_LINK,
    CARD_LINK_ARROW,
    CARD_LINK_ARROW_WRAP,
    CARD_LINK_JOINER,
    CardLinkArrowContext,
    CardLinkContext,
} from './cardLink';
import { CardRegionContext } from './cardRegion';
import { cardTitleVariants, type CardTitleVariants } from './index';

export type CardTitleProps = ComponentProps<'div'> & {
    // `auto` is how the title has always been drawn.

    /**
     * `auto` (the default) lets the card decide. Any explicit value takes the decision away
     * from it — see `cardTitleVariants` for why that cannot be done from the outside with a
     * class.
     */
    size?: CardTitleVariants['size'];
    /**
     * The element the title is drawn as. The default is a `div`, so no existing page changes; a page
     * that wants real headings picks the level its outline needs. The look does not depend on it. A `ref` is still typed as the `div`'s; it receives the
     * heading element when `as` names one.
     */
    as?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
};

/**
 * The heading of a card. Pass `as` to draw it as a heading element (`h1` to `h6`); the default is a `div`.
 *
 * The first title in a card names it when the card is a `region`: it renders its own `id`, or a
 * generated one when you give none, and the card points `aria-labelledby` at it. A second title
 * in the same card names nothing until the first is removed, and then names it. A real heading
 * level suits a title that names a region.
 *
 * IN A LINKED CARD. The title holds the card's link around everything inside it, keeping its own
 * element, `id` and slot, so put no control in a linked card's title: it would be drawn inside the
 * link. A control in the card's description needs `relative` of its own, or the link's cover lies
 * over it. A second title draws none while the first is mounted, and takes the link when the first
 * is removed. In a server render and the first client render every title of a linked card draws it,
 * as no title has claimed yet. The title that draws the link also draws the card's `arrow`, after
 * your words and a word joiner, inside the link.
 */
export function CardTitle({
    size = 'auto',
    as: Tag = 'div',
    className,
    children,
    ...rest
}: CardTitleProps) {
    const region = use(CardRegionContext);
    const link = use(CardLinkContext);
    const arrow = use(CardLinkArrowContext);
    const ownId = typeof rest.id === 'string' && rest.id !== '' ? rest.id : undefined;
    const [token] = useState(() => ({}));
    const holds = region?.holder === token;
    // The first title to mount in a card claims its name, before paint, with the id it renders.
    const claim = region?.claim;
    const regionId = region?.id;
    // Whether the name is this title's or free: a title that found it taken claims it once the
    // holder lets go, so a card whose first title is removed is named by the next one.
    const open = holds || region?.holder === null;
    useLayoutEffect(() => {
        if (!claim || !regionId) return;
        const release = claim(token, ownId ?? regionId);
        return () => release?.();
    }, [claim, regionId, ownId, token, open]);
    // The card's link, drawn by the title that holds the claim, or by every title before one does.
    const Link = link && open ? link.as : null;
    return (
        <Tag
            {...rest}
            id={ownId ?? (holds && region?.active ? region.id : undefined)}
            data-slot="card-title"
            data-size={size}
            className={cn(cardTitleVariants({ size }), className)}
        >
            {Link ? (
                <Link
                    {...link!.props}
                    data-slot="card-link"
                    className={CARD_LINK}
                    onClick={(event: MouseEvent<HTMLElement>) => {
                        link!.follow(event);
                    }}
                >
                    {children}
                    {arrow ? (
                        <span aria-hidden="true" className={CARD_LINK_ARROW_WRAP}>
                            {CARD_LINK_JOINER}
                            <ArrowRightIcon
                                data-slot="card-link-arrow"
                                className={CARD_LINK_ARROW}
                            />
                        </span>
                    ) : null}
                </Link>
            ) : (
                children
            )}
        </Tag>
    );
}
