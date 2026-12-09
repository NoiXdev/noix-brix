import {
    createElement,
    Fragment,
    isValidElement,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useSyncExternalStore,
    type ComponentPropsWithRef,
    type ReactElement,
    type ReactNode,
    type Ref,
} from 'react';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { portalBoundaryProps } from '../../lib/portalBoundary';
import { useComposedRef } from '../../lib/Slot';
import { useControllableState } from '../../lib/useControllableState';
import { skipWindow } from './skipWindow';

export type TooltipProps = Omit<
    ComponentPropsWithRef<typeof TooltipPrimitive.Content>,
    'children' | 'asChild' | 'forceMount' | 'side' | 'align' | 'sideOffset' | 'content'
> & {
    /** Whether the tooltip is open. Give it and the caller owns it; leave it out and the shell keeps its own. */
    open?: boolean;
    /** Whether the tooltip starts open while the shell keeps its own state. */
    defaultOpen?: boolean;
    /** Called with what the user asked for, whether or not the tooltip is controlled. */
    onOpenChange?: (open: boolean) => void;
    /** Keeps the tooltip shut however the open state is driven, and closes an open one. */
    disabled?: boolean;
    /** Whether the tooltip describes the trigger (the default) or names it. */
    as?: 'description' | 'label';
    /** Which side of the trigger the tooltip prefers. */
    side?: ComponentPropsWithRef<typeof TooltipPrimitive.Content>['side'];
    /** How the tooltip lines up with the trigger along that side. */
    align?: ComponentPropsWithRef<typeof TooltipPrimitive.Content>['align'];
    /** The gap between the trigger and the tooltip, in pixels. */
    sideOffset?: number;
    /** Milliseconds the pointer rests on the trigger before the tooltip opens. */
    delay?: number;
    /** The element that opens the tooltip: ONE element, which becomes the trigger. */
    trigger: ReactNode;
    /** What the tooltip says: text, or text with a `Keycap`. */
    content?: ReactNode;
};

/**
 * The tooltip's own look and size: the inverted pairing (`--background` on `--foreground`), a
 * 6px radius, 12px type, on the top layer. The fade is the opening one (`delayed-open`) and is
 * off under reduced motion. A hover open always fades, even inside the skip window, where it only
 * skips the wait; only an open by keyboard focus is instant and has no fade.
 */
const TIP =
    'z-60 w-max max-w-60 rounded-md bg-foreground px-[9px] py-[5px] text-xs leading-[1.35] font-medium break-words text-background select-none motion-safe:data-[state=delayed-open]:animate-in motion-safe:data-[state=delayed-open]:fade-in-0';

/** The pointer: a triangle on the tooltip's own fill. */
const POINTER = 'fill-foreground';

/** The names the engine writes on the trigger, which a consumer's child must not set. */
const TRIGGER_STATE = ['data-state'];

/** What the engine writes on the tooltip, before and beside a consumer's props. */
const TIP_STATE = ['role', 'id', 'data-state', 'data-side', 'data-align', 'aria-label'];

/**
 * `props` without the names in `names` and without any key whose value is `undefined`: the
 * library spreads a consumer's props over its own, and a key present with the value `undefined`
 * still wins that spread.
 */
function without(props: object, names: readonly string[]): Record<string, unknown> {
    const rest: Record<string, unknown> = { ...props };
    for (const name of names) delete rest[name];
    for (const [key, value] of Object.entries(rest)) if (value === undefined) delete rest[key];
    return rest;
}

/**
 * A short hint for a control that takes focus: it opens on hover **and** on keyboard focus and
 * closes on Escape. It describes; it never holds an action, and it is never the only way to
 * reach a fact. The content is text, or text with a keycap beside it, and nothing in it can be
 * pressed or tabbed to.
 *
 * `trigger` must be ONE element. It is the tooltip's anchor and its trigger at once, so that
 * element receives `aria-describedby` while the tooltip is open, `data-state` and the pointer and
 * focus handlers. **The shell owns `data-state` on that element** and adds to
 * `aria-describedby` (or, with `as="label"`, `aria-labelledby`) without replacing what the child
 * already says: its own ids stay first and the tooltip's follows.
 * Everything else on it (`id`, `className`, `onClick`, `aria-label`, `disabled`, its ref) is
 * kept, and the shell adds no `id` of its own. Given a string, a fragment or nothing, the shell
 * renders what it was given and wires nothing: the tooltip then opens only by `open`.
 *
 * A COMPONENT AS THE TRIGGER has to pass the `ref` it is given, and the props it does not use
 * (the handlers and `aria-*` names above), on to its element, as `Button` does. The ref is how
 * the tooltip is placed, and how the shell finds the element it wires: with `as="label"`, a
 * trigger that drops the ref keeps the library's `aria-describedby` while open, so the text
 * would be its name and its description at once.
 *
 * WHAT IT SAYS TO ASSISTIVE TECHNOLOGY. By default the tooltip is a **description**: the open
 * tooltip is the element `aria-describedby` names. For an icon-only trigger with no name of its
 * own, `as="label"` makes it the **name** instead: `aria-labelledby` names a hidden copy of the
 * content that is in the document whether or not the tooltip is open, so the control has its
 * name before anyone points at it. A label is read once, so the open tooltip is not also a
 * description then.
 *
 * WHEN IT OPENS. After the pointer has rested on the trigger for `delay` milliseconds (500), at
 * once on keyboard focus (a press that takes focus with the pointer does not open it), and with
 * no delay when the pointer moves on to another tooltip's trigger within 300 ms of the last
 * tooltip closing (the skip window, fixed, kept by the family across every instance). It stays
 * open while the pointer is over the tooltip itself, and closes on Escape: from inside a dialog
 * or a popover panel the Escape closes the tooltip and not the surface, because the tooltip is
 * the topmost layer. `disabled` keeps it shut however the open state is driven, and closes one
 * that is open.
 *
 * WHERE IT GOES: `side` (default `top`), `align` (default `center`) and `sideOffset` (default 6)
 * are declared props, and the tooltip flips to the opposite side and shifts along the edge when
 * it would leave the viewport. It is portalled to `document.body` on the top layer of the scale
 * in ADR 0018, so no `overflow` on an ancestor clips it and it shows above a dialog or a popover
 * panel that holds its trigger. The pointer is a 12 by 6 triangle on the tooltip's own fill.
 *
 * `className` REPLACES what it collides with rather than landing beside it (the string goes
 * through `cn`), so a `max-w-80` of your own widens the 240px a long hint wraps at.
 *
 * Its ground is `--foreground` and its ink `--background`, a pairing the contract gates at 4.5:1
 * (`pairs`), so every theme and mode keeps it readable, and it is separated from the page by its
 * fill alone.
 *
 * Its events stop at the tooltip. React hands an event along the component tree, and the
 * tooltip is a child of whatever holds the shell there although it is portalled, so it ends
 * React's dispatch at itself (`lib/portalBoundary.ts`, ADR 0024). A handler given to the shell
 * lands on the tooltip and still runs, first.
 */
export function Tooltip({
    open,
    defaultOpen = false,
    onOpenChange,
    disabled,
    as = 'description',
    side = 'top',
    align = 'center',
    sideOffset = 6,
    delay = 500,
    className,
    trigger,
    content,
    ...consumer
}: TooltipProps) {
    const rest = without(consumer, TIP_STATE);

    const [current, setCurrent] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });

    const skipping = useSyncExternalStore(skipWindow.subscribe, skipWindow.snapshot, () => false);
    const wait = skipping ? 0 : delay;

    const nameId = useId();
    const isTrigger = isValidElement(trigger) && trigger.type !== Fragment;
    let triggerChild: ReactNode = trigger;
    if (isTrigger) {
        const child = trigger as ReactElement<Record<string, unknown>>;
        const props: Record<string, unknown> = without(child.props, TRIGGER_STATE);
        if (as === 'label') {
            // The consumer's own names stay first and the hidden copy's id follows.
            const own = child.props['aria-labelledby'];
            props['aria-labelledby'] =
                typeof own === 'string' && own.trim() ? `${own.trim()} ${nameId}` : nameId;
        }
        // A new element rather than a clone: a clone cannot take a prop away.
        if (child.key !== null) props.key = child.key;
        triggerChild = createElement(child.type, props);
    }

    const shown = current && !disabled;

    // This instance's own trigger and tooltip, never one found in the document: another
    // tooltip may be open at the same time.
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const contentRef = useRef<HTMLElement | null>(null);
    const contentRefs = useComposedRef(contentRef, rest.ref as Ref<HTMLElement> | undefined);
    const lastAs = useRef(as);

    // A label is read once: the open tooltip is not also the trigger's description. The library
    // writes the description onto the trigger and a child cannot take it away (its own merge adds
    // the content's id to whatever the child says), so the shell removes it after each commit.
    useLayoutEffect(() => {
        const was = lastAs.current;
        lastAs.current = as;
        const el = triggerRef.current;
        if (!el) return;
        if (as !== 'label') {
            // Back from a label while open: the library does not write the id again, because its
            // own value never changed, so it is put back here, once. The element that holds the
            // role is the tooltip itself for content that is not a string, and the hidden copy
            // inside it for a string.
            if (was !== 'label' || !shown) return;
            const node = contentRef.current;
            const id = (
                node?.matches('[role="tooltip"]') ? node : node?.querySelector('[role="tooltip"]')
            )?.id;
            if (!id) return;
            const ids = (el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
            if (!ids.includes(id)) el.setAttribute('aria-describedby', [...ids, id].join(' '));
            return;
        }
        // Only the id the library added goes; the consumer's own descriptions stay.
        const own = isTrigger
            ? (trigger as ReactElement<Record<string, unknown>>).props['aria-describedby']
            : undefined;
        if (typeof own === 'string' && own.trim()) el.setAttribute('aria-describedby', own);
        else el.removeAttribute('aria-describedby');
    });

    // Disabling an open tooltip closes the shell's own state too, and reports it, so that enabling
    // it again does not show a tooltip nobody is on the trigger for.
    useEffect(() => {
        if (disabled && current) {
            skipWindow.closed();
            setCurrent(false);
        }
    }, [disabled, current, setCurrent]);

    return (
        <TooltipPrimitive.Provider delayDuration={wait} skipDelayDuration={0}>
            <TooltipPrimitive.Root
                open={shown}
                delayDuration={wait}
                onOpenChange={(next) => {
                    if (disabled) return;
                    if (!next) skipWindow.closed();
                    setCurrent(next);
                }}
            >
                {isTrigger ? (
                    <TooltipPrimitive.Trigger asChild ref={triggerRef}>
                        {triggerChild as ReactElement}
                    </TooltipPrimitive.Trigger>
                ) : (
                    triggerChild
                )}
                {as === 'label' ? (
                    <span hidden id={nameId} data-slot="tooltip-name">
                        {content}
                    </span>
                ) : null}
                <TooltipPrimitive.Portal>
                    <TooltipPrimitive.Content
                        side={side}
                        align={align}
                        sideOffset={sideOffset}
                        aria-label={typeof content === 'string' ? content : undefined}
                        {...rest}
                        {...portalBoundaryProps(rest)}
                        ref={contentRefs}
                        data-slot="tooltip"
                        className={cn(TIP, className)}
                    >
                        {content}
                        <TooltipPrimitive.Arrow className={POINTER} width={12} height={6} />
                    </TooltipPrimitive.Content>
                </TooltipPrimitive.Portal>
            </TooltipPrimitive.Root>
        </TooltipPrimitive.Provider>
    );
}
