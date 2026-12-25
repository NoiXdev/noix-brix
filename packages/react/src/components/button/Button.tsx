import {
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type RefObject,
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
     * How the button is drawn: `default`, `outline`, `secondary`, `ghost`, `destructive`,
     * `destructive-solid`, `warning`, `link` or `brand`. `destructive-solid`, and `destructive`
     * under the pointer, draw `--destructive-foreground` on a solid `--destructive`, an optional
     * role a theme may bind; unbound it is `--background`.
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
 * refuses what `loading` refuses, with the same capture-phase handlers, so no consumer handler for a
 * click, a middle click, Enter, Space, ArrowDown, ArrowUp or the pointer going down runs, a form is
 * not submitted, a link is not followed and a menu or popover trigger opens nothing. The reason is
 * a hidden element inside the button, after its content (`hidden`, `data-slot="button-reason"`),
 * so it is no part of the name, and its id follows the consumer's own in `aria-describedby`; it is
 * shown in a tooltip on hover and on keyboard focus, as a description and never the name, so with
 * `tooltip` beside it the `aria-label` stays on the button and the tooltip shows the reason. The
 * open tooltip is not added to the description, so the reason is read once. The tooltip does not
 * wrap the button: it is anchored to it from inside, so a reason that arrives, changes or leaves
 * leaves the button and its content mounted and the focus where it was, as a flip of `loading`
 * does. The reason's id is taken only while a reason is there, so the button reaches its
 * description a render after the reason arrives, and without one no id is taken. With `asChild`
 * the content is the caller's and nothing is put inside it: the reason is then an element after
 * the child, the child is the tooltip's trigger, and a reason that arrives or leaves mounts the
 * child again. The fade is the approved page's proposal B and is keyed on the reason, never on
 * `aria-disabled` (which `loading` also writes): the element is not given `opacity-50`; each
 * variant's fill, edge and ink are drawn at half strength, a glyph drawn in the ink with them, so
 * the focus ring the button draws stays whole; `cursor: not-allowed`, no hover fill and no press
 * movement. A reason beside `loading` wins: the button is faded and not busy. An empty or blank
 * string is no reason, and without one the button is exactly what it was.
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
    // The id of the reason's hidden element, which that element's own component takes while a
    // reason is there, so a button without one takes no id and every other id stays what it was.
    const [reasonId, setReasonId] = useState<string | null>(null);
    if (reason !== null && asChild) {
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
    let rest: Record<string, unknown> =
        tipName === null || reason !== null ? given : { ...given, 'aria-label': undefined };
    if (reason !== null) {
        // A reason wins over a native `disabled` and over `loading`; the button keeps its
        // `aria-label`, because a tooltip then shows the reason, not the name.
        rest = { ...rest, 'data-disabled-reason': '' };
        delete rest.disabled;
        const own = (given as { 'aria-describedby'?: unknown })['aria-describedby'];
        if (reasonId !== null) rest['aria-describedby'] = joinIds(own, reasonId);
    }
    // One tree whether or not a reason is there, so a reason that arrives, changes or leaves
    // never mounts the button or its children again, and the focus on it stays.
    const drawn = drawButton({
        variant,
        size,
        as,
        asChild,
        className,
        children,
        rest,
        busy: loading && reason === null,
        faded: reason !== null,
        extra:
            reason === null ? null : (
                <ReasonParts key="reason" reason={reason} onId={setReasonId} />
            ),
    });
    // Beside a reason the name's tooltip is kept, shut, so the button is not drawn anew under it.
    return tipName === null ? (
        drawn
    ) : (
        <Tooltip
            as={reason === null ? 'label' : 'description'}
            disabled={reason !== null}
            trigger={drawn}
            content={tipName}
        />
    );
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
    /** Drawn after the children, inside the element: a reason's parts. */
    extra?: ReactNode;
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
    extra = null,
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
            {extra}
        </Tag>
    );
}

/** The trigger's listeners the tooltip engine hands its trigger, and the events they answer. */
const ANCHOR_EVENTS = {
    onPointerMove: 'pointermove',
    onPointerLeave: 'pointerleave',
    onPointerDown: 'pointerdown',
    onFocus: 'focus',
    onBlur: 'blur',
    onClick: 'click',
} as const;

/**
 * The tooltip's trigger for a reason drawn inside the button: it draws nothing of its own and
 * hands the engine the button its reason's element sits in, so the tooltip opens and is placed
 * against the button without wrapping it. A wrapper would make a reason that arrives or leaves
 * mount the button again, and the focus on it would be lost. The engine's listeners are bound on
 * the button; the engine's attributes are not written, so the open tooltip is not added to the
 * button's description and the reason is read once.
 */
function ReasonAnchor({
    note,
    ref,
    ...given
}: {
    note: RefObject<HTMLElement | null>;
    ref?: Ref<HTMLElement>;
} & Record<string, unknown>) {
    const latest = useRef(given);
    useLayoutEffect(() => {
        latest.current = given;
    });
    useImperativeHandle(ref, () => note.current?.parentElement as HTMLElement, [note]);
    useEffect(() => {
        const host = note.current?.parentElement;
        if (!host) return;
        const bound = Object.entries(ANCHOR_EVENTS).map(([name, type]) => {
            const listener = (event: Event) => {
                const handler = latest.current[name];
                if (typeof handler === 'function') (handler as (event: Event) => void)(event);
            };
            host.addEventListener(type, listener);
            return () => host.removeEventListener(type, listener);
        });
        return () => bound.forEach((unbind) => unbind());
    }, [note]);
    return null;
}

/**
 * A reason's parts inside the button: its hidden element, which the button's `aria-describedby`
 * names (`hidden`, so it is no part of the button's name), and the tooltip that shows it on hover
 * and on keyboard focus. The id is taken here, so only a button with a reason takes one.
 */
function ReasonParts({ reason, onId }: { reason: string; onId: (id: string | null) => void }) {
    const id = useId();
    const note = useRef<HTMLSpanElement | null>(null);
    useLayoutEffect(() => {
        onId(id);
        return () => onId(null);
    }, [id, onId]);
    return (
        <>
            <span id={id} ref={note} hidden data-slot="button-reason">
                {reason}
            </span>
            <Tooltip trigger={<ReasonAnchor note={note} />} content={reason} />
        </>
    );
}

/**
 * The button drawn with `asChild` and a reason, whose content is the caller's, so nothing can be
 * put inside it: the button as a tooltip's trigger, the reason as the tooltip's text,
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
            <span id={id} hidden data-slot="button-reason">
                {reason}
            </span>
        </>
    );
}
