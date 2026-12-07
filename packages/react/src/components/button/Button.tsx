import type { ComponentPropsWithRef, ElementType, ReactElement } from 'react';
import { cn } from '../../lib/cn';
import { Slot } from '../../lib/Slot';
import { buttonVariants, type ButtonVariants } from './index';

type ButtonOwnProps = {
    /**
     * How the button is drawn: `default`, `outline`, `secondary`, `ghost`, `destructive`, `link` or
     * `brand`.
     */
    variant?: ButtonVariants['variant'];
    /**
     * The button's height and padding; the `icon` sizes make a square button for a single glyph.
     */
    size?: ButtonVariants['size'];
    /** Draw the single child element as the button instead of rendering an element of its own. */
    asChild?: boolean;
};

/** The props of the element named by `as`, a native `button` unless told otherwise. */
export type ButtonProps<T extends ElementType = 'button'> = ButtonOwnProps & {
    /** The element to render in place of a native `button`, such as `a`. */
    as?: T;
} & Omit<ComponentPropsWithRef<T>, keyof ButtonOwnProps | 'as'>;

// `variant` and `size` are left undefined on purpose: their defaults live in the `cva`
// `defaultVariants`, so a button that never asked for either writes neither data attribute.
/** A button for an action, in one of several variants and sizes. */
export function Button<T extends ElementType = 'button'>({
    variant,
    size,
    as,
    asChild = false,
    className,
    children,
    ...rest
}: ButtonProps<T>) {
    const Tag: ElementType = as ?? 'button';
    const shared = {
        ...rest,
        'data-slot': 'button',
        'data-variant': variant,
        'data-size': size,
        className: cn(buttonVariants({ variant, size }), className as string | undefined),
    };

    if (asChild) {
        return <Slot {...shared}>{children as ReactElement}</Slot>;
    }

    return <Tag {...shared}>{children}</Tag>;
}
