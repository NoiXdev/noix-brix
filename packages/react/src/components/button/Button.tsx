import type { ComponentPropsWithRef, ElementType, KeyboardEvent, ReactElement } from 'react';
import { cn } from '../../lib/cn';
import { Slot } from '../../lib/Slot';
import { Spinner } from '../spinner/Spinner';
import { busyButtonClass, busySpinnerClass, refuseKey, refusePointer, refusePress } from './busy';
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
 * `aria-busy="true"`, `aria-disabled="true"` and `data-loading`, draws a `Spinner` as its first
 * child and does nothing a press or a key would start. Capture-phase handlers on the button, set
 * only while busy, refuse: the click and the middle click (`auxclick`), with their default, so
 * neither a form submit nor a link's navigation, in a new tab or not, happens; Enter and Space,
 * with their default (the click a browser makes of them); ArrowDown and ArrowUp; and the pointer
 * going down, which keeps its default, so a press still focuses the button. A refused event goes
 * no further: React stops it before any handler on the button runs, the consumer's own `onClick`,
 * `onKeyDown`, `onPointerDown` and `onAuxClick` included, so a menu, a select or a popover
 * trigger the button is the child of opens nothing either; and because React's dispatch stops the
 * native event at the root, no native listener between the root and the button runs and nothing
 * bubbles past it. While busy the button's own capture handlers stand in for a consumer's
 * `onClickCapture`, `onAuxClickCapture` and `onPointerDownCapture`, which are not called; a
 * consumer's `onKeyDownCapture` is called for the keys that pass. A React ancestor's capture
 * handler, and a capture-phase listener on the document or the window, have already seen the
 * event by then. Tab, Shift+Tab and Escape pass, and so do hover and focus, so a tooltip over the
 * button still opens. This is the one place a part's own handler runs before the consumer's (ADR
 * 0025, `GUARD_FIRST` in the Vue package's order suite): a handler that ran first could not be
 * told the press was refused.
 *
 * It stays focusable and in the tab order, and it is drawn at full strength: busy is not
 * unavailable, and faded a default button's label reads 2.20 to 3.45 against its fill
 * (CLAUDE.md, "Disabled"). The spinner takes the box the button draws an unsized glyph at
 * (16px at the default size, 12px at `xs`, 14px at `sm`, 18px at `xl`). A leading icon marked
 * `data-icon="inline-start"` is hidden while busy and the spinner takes its place, so a button
 * whose icon is unsized keeps its exact width; an unmarked label gains the spinner and its gap,
 * 20px at the default size. On the four `icon` sizes the spinner replaces the glyph: every other
 * child stays in the DOM, visually hidden and out of the flow, so a name it carries is still
 * read, and the square keeps its size. The name is unchanged and the button announces nothing;
 * saying what the request does is the caller's (a toast, a `Spinner` with words). `disabled`
 * with `loading` is natively disabled and still busy. With `as` the same holds on the element
 * drawn; with `asChild` the attributes, the classes and the guard land on the child, and no
 * spinner is drawn into it, because its content is the caller's. Without `loading` the button is
 * exactly what it was.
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
    const consumerKeyCapture = (
        rest as { onKeyDownCapture?: (event: KeyboardEvent<HTMLElement>) => void }
    ).onKeyDownCapture;
    const shared = {
        ...rest,
        ...(loading
            ? {
                  'aria-busy': true,
                  'aria-disabled': true,
                  'data-loading': '',
                  onClickCapture: refusePress,
                  onAuxClickCapture: refusePress,
                  onPointerDownCapture: refusePointer,
                  onKeyDownCapture: (event: KeyboardEvent<HTMLElement>) => {
                      if (!refuseKey(event)) consumerKeyCapture?.(event);
                  },
              }
            : {}),
        'data-slot': 'button',
        'data-variant': variant,
        'data-size': size,
        className: cn(
            buttonVariants({ variant, size }),
            loading && busyButtonClass(size),
            className as string | undefined,
        ),
    };

    if (asChild) {
        return <Slot {...shared}>{children as ReactElement}</Slot>;
    }

    return (
        <Tag {...shared}>
            {loading && <Spinner data-icon="inline-start" className={busySpinnerClass(size)} />}
            {children}
        </Tag>
    );
}
