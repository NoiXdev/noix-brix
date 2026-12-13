import {
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type ElementType,
    type KeyboardEvent,
    type ReactElement,
    type ReactNode,
    type Ref,
} from 'react';
import { cn } from '../../lib/cn';
import { Slot, useComposedRef } from '../../lib/Slot';
import { Spinner } from '../spinner/Spinner';
import { Tooltip } from '../tooltip';
import {
    busyButtonClass,
    busySpinnerClass,
    isBusySquare,
    joinIds,
    reasonButtonClass,
    reasonOf,
    refuseKey,
    refusePointer,
    refusePress,
} from './busy';
import { buttonVariants, type ButtonVariants } from './index';

// A bare text among the children, wrapped in a span so that a busy square's rule, which reaches
// element children only, hides it as it hides a glyph. Elements are passed through as they are,
// at the same place, so they stay mounted when `loading` flips; a wrapped text in a list takes a
// key of its own place.
function wrapText(children: ReactNode, key?: number): ReactNode {
    if (typeof children === 'string' || typeof children === 'number') {
        return String(children).trim() === '' ? children : <span key={key}>{children}</span>;
    }
    if (Array.isArray(children)) {
        return children.map((child: ReactNode, index) => wrapText(child, index));
    }
    return children;
}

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
    /**
     * Shows the button's `aria-label` in a tooltip on hover and on keyboard focus, as its name,
     * for an icon-only button. Without an `aria-label` it draws nothing.
     */
    tooltip?: boolean;
    /**
     * Disables the button and says why: focusable, presses refused, faded at half strength, the
     * reason a description shown in a tooltip. Wins over `disabled` and `loading`.
     */
    disabledReason?: string;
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
 * (16px at the default size, 12px at `xs`, 14px at `sm`, 18px at `xl`) and draws its arc 1px
 * inside it, 14px at the default size as the approved page draws it. A leading icon marked
 * `data-icon="inline-start"` is hidden while busy and the spinner takes its place, so a button
 * whose icon is unsized keeps its exact width; an unmarked label gains the spinner and its gap,
 * 20px at the default size. On the four `icon` sizes the spinner replaces the glyph: every other
 * child stays in the DOM, visually hidden and out of the flow, so a name it carries is still
 * read, and the square keeps its size; a bare text among them (`×`, a digit) is wrapped in a
 * `span` while busy, so it is hidden the same way. The name is unchanged and the button
 * announces nothing; saying what the request does is the caller's (a toast, a `Spinner` with
 * words). `disabled` with `loading` is natively disabled and still busy. With `as` the same holds
 * on the element drawn; with `asChild` the attributes, the cursor class and the guard land on the
 * child, and no spinner is drawn into it and nothing of it is hidden, because its content is the
 * caller's. Without `loading` the button is exactly what it was.
 *
 * **Its own tooltip.** `tooltip` gives an icon-only button a tooltip that shows its accessible
 * name on hover and on keyboard focus, from the button's own `aria-label`. The tooltip names the
 * button (`Tooltip as="label"`): the `aria-label` moves to the tooltip's hidden copy, which
 * `aria-labelledby` points at, so the name is read once and the open tooltip is not also a
 * description. Without an `aria-label` there is nothing to show, and `tooltip` draws nothing:
 * the button is exactly what it was. Every other attribute and handler stays on the button.
 *
 * **Disabled with a reason.** `disabledReason` disables the button and says why, and a reason
 * that is not empty wins over a native `disabled` beside it, which is then not written. The button
 * is `aria-disabled="true"` and `data-disabled-reason`, stays focusable and in the tab order, and
 * refuses what `loading` refuses, with the same capture-phase handlers, so no consumer handler for
 * a click, a middle click, Enter, Space, ArrowDown, ArrowUp or the pointer going down runs, a form
 * is not submitted, a link is not followed and a menu or popover trigger opens nothing. The reason
 * is a visually hidden element after the button (`data-slot="button-reason"`), whose id follows
 * the consumer's own in `aria-describedby`; it is shown in a tooltip on hover and on keyboard
 * focus, as a description and never the name, so with `tooltip` beside it the `aria-label` stays
 * on the button and the tooltip shows the reason. The open tooltip is not added to the
 * description, so the reason is read once. The fade is the approved page's proposal B and is
 * keyed on the reason, never on `aria-disabled` (which `loading` also writes): the element is not
 * given `opacity-50`; each variant's fill, edge and ink are drawn at half strength, a glyph drawn
 * in the ink with them, so the focus ring the button draws stays whole; `cursor: not-allowed`, no
 * hover fill and no press movement. A reason beside `loading` wins: the button is faded and not
 * busy. An empty or blank string is no reason, and without one the button is exactly what it
 * was. With a reason the component draws two elements, the button and the reason after it.
 *
 * **Type.** A native `<button>` the family draws carries `type="button"` unless the consumer
 * gives a `type` of its own, so a button inside a `<form>` no longer submits it by default: a
 * button that should submit says `type="submit"`. This changed: before it, a bare `Button` in a
 * form was the browser's implicit submit. With `as` naming another element, or with `asChild`,
 * no `type` is written.
 */
export function Button<T extends ElementType = 'button'>({
    variant,
    size,
    as,
    asChild = false,
    loading = false,
    tooltip = false,
    disabledReason,
    className,
    children,
    ...given
}: ButtonProps<T>) {
    const reason = reasonOf(disabledReason);
    if (reason !== null) {
        return (
            <Reasoned
                reason={reason}
                consumerRef={(given as { ref?: Ref<HTMLElement> }).ref}
                draw={(reasonId, ref) => {
                    // A reason wins over a native `disabled` and over `loading`; the button keeps
                    // its `aria-label`, because the tooltip then shows the reason, not the name.
                    const kept: Record<string, unknown> = { ...given };
                    delete kept.disabled;
                    const own = given as { 'aria-describedby'?: unknown };
                    return drawButton({
                        variant,
                        size,
                        as,
                        asChild,
                        className,
                        children,
                        rest: {
                            ...kept,
                            ref,
                            'aria-describedby': joinIds(own['aria-describedby'], reasonId),
                            'data-disabled-reason': '',
                        },
                        busy: false,
                        faded: true,
                    });
                }}
            />
        );
    }
    // The name the tooltip shows, the button's own `aria-label`, which the tooltip then carries.
    const label = (given as { 'aria-label'?: unknown })['aria-label'];
    const tipName = tooltip && typeof label === 'string' && label.trim() !== '' ? label : null;
    const rest = tipName === null ? given : ({ ...given, 'aria-label': undefined } as typeof given);
    const drawn = drawButton({
        variant,
        size,
        as,
        asChild,
        className,
        children,
        rest,
        busy: loading,
        faded: false,
    });
    return tipName === null ? drawn : <Tooltip as="label" trigger={drawn} content={tipName} />;
}

type DrawOptions = {
    variant: ButtonVariants['variant'];
    size: ButtonVariants['size'];
    as: ElementType | undefined;
    asChild: boolean;
    className: unknown;
    children: ReactNode;
    rest: Record<string, unknown>;
    busy: boolean;
    faded: boolean;
};

/** The element the button draws, busy or faded with a reason, either of which refuses presses. */
function drawButton({
    variant,
    size,
    as,
    asChild,
    className,
    children,
    rest,
    busy,
    faded,
}: DrawOptions): ReactElement {
    const refused = busy || faded;
    const Tag: ElementType = as ?? 'button';
    const consumerKeyCapture = (
        rest as { onKeyDownCapture?: (event: KeyboardEvent<HTMLElement>) => void }
    ).onKeyDownCapture;
    // A native button names `type="button"` so that it does not submit a form it sits in; a
    // consumer's own `type` wins.
    const defaultType =
        !asChild && Tag === 'button' && (rest as { type?: string }).type === undefined
            ? { type: 'button' }
            : {};
    const shared = {
        ...defaultType,
        ...rest,
        ...(refused
            ? {
                  'aria-busy': busy ? true : undefined,
                  'aria-disabled': true,
                  'data-loading': busy ? '' : undefined,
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
            busy && busyButtonClass(size, asChild),
            faded && reasonButtonClass(variant),
            className as string | undefined,
        ),
    };

    return asChild ? (
        <Slot {...shared}>{children as ReactElement}</Slot>
    ) : (
        <Tag {...shared}>
            {busy && <Spinner data-icon="inline-start" className={busySpinnerClass(size)} />}
            {busy && isBusySquare(size) ? wrapText(children) : children}
        </Tag>
    );
}

/**
 * The button with a reason: the button as a tooltip's trigger, the reason as the tooltip's text,
 * and the reason's own hidden element after it. A component of its own, so that the id it takes
 * is taken only by a button that has a reason, and every other id on the page stays what it was.
 * It holds the tooltip's open state, so that it renders whenever the tooltip opens or closes and
 * can put the description back after the library has added the open tooltip to it: the reason's
 * own element already describes the button, and is read once.
 */
function Reasoned({
    reason,
    consumerRef,
    draw,
}: {
    reason: string;
    consumerRef: Ref<HTMLElement> | undefined;
    draw: (reasonId: string, ref: Ref<HTMLElement>) => ReactElement;
}) {
    const id = useId();
    const [open, setOpen] = useState(false);
    const element = useRef<HTMLElement | null>(null);
    const ref = useComposedRef(consumerRef, element);
    const drawn = draw(id, ref);
    const wanted = (drawn.props as { 'aria-describedby'?: string })['aria-describedby'];
    useLayoutEffect(() => {
        const el = element.current;
        if (el && wanted && el.getAttribute('aria-describedby') !== wanted) {
            el.setAttribute('aria-describedby', wanted);
        }
    });
    return (
        <>
            <Tooltip open={open} onOpenChange={setOpen} trigger={drawn} content={reason} />
            <span id={id} className="sr-only" data-slot="button-reason">
                {reason}
            </span>
        </>
    );
}
