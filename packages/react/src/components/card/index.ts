import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';

export { Card } from './Card';
export type { CardProps } from './Card';
export { CardAction } from './CardAction';
export type { CardActionProps } from './CardAction';
export { CardContent } from './CardContent';
export type { CardContentProps } from './CardContent';
export { CardDescription } from './CardDescription';
export type { CardDescriptionProps } from './CardDescription';
export { CardFooter } from './CardFooter';
export type { CardFooterProps } from './CardFooter';
export { CardHeader } from './CardHeader';
export type { CardHeaderProps } from './CardHeader';
export { CardTitle } from './CardTitle';
export type { CardTitleProps } from './CardTitle';

/**
 * The class recipe of a card title's type size: call it with a `size`, either `auto`, the default,
 * which follows the card's own size, or one of xs, sm, base, lg, xl, 2xl and 3xl.
 *
 * The title's type size, and the one place in the card set where a caller can take the
 * decision away from the card.
 *
 * `auto` is the default and the behaviour every existing card already has: the title is
 * `text-base`, and a `size="sm"` card pulls it down to `text-sm` through the card's own
 * group class. That group class is the reason this variant exists. It compiles to
 * `.group\/card[data-size=sm] .group-data-\[size\=sm\]\/card\:text-sm`, specificity
 * (0,2,0), which outranks a plain `text-3xl` (0,1,0) handed in through `class` — and
 * `tailwind-merge` keeps both, because a bare utility and a variant of it are different
 * keys to it, so `cn` cannot drop the loser. The result was that
 * `<Card size="sm"><CardTitle class="text-3xl">` rendered at 14px with nothing anywhere
 * to say why, which made the commonest dashboard shape — a small card carrying one large
 * figure — impossible to build without `!text-3xl`.
 *
 * So an explicit size does not add a class, it REPLACES the pair: the group class is not
 * emitted at all, and the only size left on the element is the one that was asked for. No
 * specificity contest, nothing to override.
 */
export const cardTitleVariants = cva('font-heading leading-snug font-medium', {
    variants: {
        size: {
            auto: 'text-base group-data-[size=sm]/card:text-sm',
            xs: 'text-xs',
            sm: 'text-sm',
            base: 'text-base',
            lg: 'text-lg',
            xl: 'text-xl',
            '2xl': 'text-2xl',
            '3xl': 'text-3xl',
        },
    },
    defaultVariants: { size: 'auto' },
});

export type CardTitleVariants = VariantProps<typeof cardTitleVariants>;
/** A `CardTitle` size, as its `size` prop takes it. */
export type CardTitleSize = NonNullable<CardTitleVariants['size']>;
