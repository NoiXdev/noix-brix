import type { ComponentPropsWithRef, ElementType, ReactElement, SyntheticEvent } from 'react';
import { cn } from '../../lib/cn';
import { Slot } from '../../lib/Slot';
import { Spinner } from '../spinner/Spinner';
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
    /**
     * A request the button started is running: busy, presses ignored, a leading spinner, full
     * strength and still focusable.
     */
    loading?: boolean;
};

// The guard runs in the capture phase, ahead of every bubble-phase handler (a consumer's
// `onClick` among them), and stops the press there.
function stopPress(event: SyntheticEvent): void {
    event.preventDefault();
    event.stopPropagation();
}

/** The props of the element named by `as`, a native `button` unless told otherwise. */
export type ButtonProps<T extends ElementType = 'button'> = ButtonOwnProps & {
    /** The element to render in place of a native `button`, such as `a`. */
    as?: T;
} & Omit<ComponentPropsWithRef<T>, keyof ButtonOwnProps | 'as'>;

// `variant` and `size` are left undefined on purpose: their defaults live in the `cva`
// `defaultVariants`, so a button that never asked for either writes neither data attribute.
/**
 * A button for an action, in one of several variants and sizes.
 *
 * **Loading.** `loading` says a request the button started is running. The button carries
 * `aria-busy="true"`, `aria-disabled="true"` and `data-loading`, draws a small `Spinner` as its
 * first child and ignores presses: a capture-phase click handler calls `preventDefault()` and
 * `stopPropagation()`, so neither a form submit, nor a link's navigation, nor any click handler of
 * the consumer's runs (a consumer's own `onClickCapture` is not called while busy), and Enter and
 * Space on a native button end there too, because the browser turns them into that click. It
 * stays focusable and in the tab order, and it is drawn at full strength: busy is not
 * unavailable, and faded a default button's label reads 2.20 to 3.45 against its fill
 * (CLAUDE.md, "Disabled"). A leading icon marked `data-icon="inline-start"` is hidden while busy,
 * so the spinner takes its place; a button with no marked icon grows by the spinner and its gap.
 * The name is unchanged and the button announces nothing; saying what the request does is the
 * caller's (a toast, a `Spinner` with words). `disabled` with `loading` is natively disabled and
 * still busy. With `as` the same holds on the element drawn; with `asChild` the attributes, the
 * classes and the guard land on the child, and no spinner is drawn into it, because its content
 * is the caller's. Without `loading` the button is exactly what it was.
 */
export function Button<T extends ElementType = 'button'>({
    variant,
    size,
    as,
    asChild = false,
    loading = false,
    className,
    children,
    ...rest
}: ButtonProps<T>) {
    const Tag: ElementType = as ?? 'button';
    const shared = {
        ...rest,
        ...(loading
            ? {
                  'aria-busy': true,
                  'aria-disabled': true,
                  'data-loading': '',
                  onClickCapture: stopPress,
              }
            : {}),
        'data-slot': 'button',
        'data-variant': variant,
        'data-size': size,
        className: cn(
            buttonVariants({ variant, size }),
            loading &&
                'aria-busy:cursor-progress aria-busy:[&>[data-icon=inline-start]:not([data-slot=spinner])]:hidden',
            className as string | undefined,
        ),
    };

    if (asChild) {
        return <Slot {...shared}>{children as ReactElement}</Slot>;
    }

    return (
        <Tag {...shared}>
            {loading && <Spinner size="sm" data-icon="inline-start" />}
            {children}
        </Tag>
    );
}
