import type { ComponentPropsWithRef, ElementType, ReactElement } from 'react';
import { cn } from '../../lib/cn';
import { Slot } from '../../lib/Slot';
import { buttonVariants, type ButtonVariants } from './index';

type ButtonOwnProps = {
    variant?: ButtonVariants['variant'];
    size?: ButtonVariants['size'];
    /** Draw the single child element as the button instead of rendering an element of its own. */
    asChild?: boolean;
};

/** The props of the element named by `as`, a native `button` unless told otherwise. */
export type ButtonProps<T extends ElementType = 'button'> = ButtonOwnProps & {
    as?: T;
} & Omit<ComponentPropsWithRef<T>, keyof ButtonOwnProps | 'as'>;

// `variant` and `size` are left undefined on purpose: their defaults live in the `cva`
// `defaultVariants`, so a button that never asked for either writes neither data attribute.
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
