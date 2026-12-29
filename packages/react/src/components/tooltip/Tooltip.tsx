import { attachPoliteRegion, sayPolitely } from '@noix-dev/brix-core';
import type { PortalTarget } from '@noix-dev/brix-core';
import {
    createElement,
    Fragment,
    isValidElement,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type ComponentPropsWithRef,
    type ReactElement,
    type ReactNode,
    type Ref,
} from 'react';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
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
    /** Lets the tooltip exist only while its trigger's text is cut (its own overflow). */
    onlyWhenTruncated?: boolean;
    /**
     * Lets a press on the trigger open the tooltip and a second press close it, and says what a
     * press opened through a polite live region: a tooltip a touch screen can reach.
     */
    openOnPress?: boolean;
    /** The element that opens the tooltip: ONE element, which becomes the trigger. */
    trigger: ReactNode;
    /** What the tooltip says: text, or text with a `Keycap`. */
    content?: ReactNode;
    /**
     * Where the tooltip is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`PortalTargetProvider`), else `document.body`. A selector
     * is looked up once the tree is on the page; one that matches nothing draws nothing, with a
     * development warning. Inside a target the stacking layers rank the overlays against one another,
     * and against the rest of the page only if the target is not inside a lower stacking context; in
     * place, an ancestor with `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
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

/** The events whose close a tooltip a press opened ignores: a pointer moving or leaving. */
const LEAVE_EVENTS = ['pointermove', 'pointerleave'] as const;
/**
 * The events that cause a close it keeps (another tooltip opening among them), which set that back
 * first: on the trigger's window, in the capture phase, before the engine's listeners there.
 */
const OTHER_EVENTS = ['pointerdown', 'keydown', 'focusout', 'scroll', 'tooltip.open'] as const;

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
 * A short hint for a control that takes focus: it opens on hover and on keyboard focus and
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
 * ONLY WHILE THE TEXT IS CUT: `onlyWhenTruncated` makes the tooltip exist only while its trigger
 * is cut, for a text drawn with `truncate` or a `line-clamp` whose whole wording is the tooltip.
 * The shell measures the trigger element itself (cut when `scrollWidth > clientWidth` or
 * `scrollHeight > clientHeight`; a component trigger, such as a `Button`, by the element it hands
 * its `ref`) after mount, after every render of the tooltip, when the pointer enters it or focus
 * arrives, as the tooltip is about to open, once the page's fonts finish loading (where the
 * browser has `document.fonts`) and whenever that element's size changes (one `ResizeObserver`, on
 * that element only; without the class, on the other occasions only). A text that a component
 * inside the trigger changes, with no resize, is therefore caught at the next pointer or focus. While it fits, the tooltip behaves as `disabled` does and says nothing at
 * all: it does not open, an open one closes and reports it, no `aria-describedby` is written and,
 * with `as="label"`, no hidden copy is drawn and no id is appended to `aria-labelledby`. While it
 * is cut it is the tooltip above. Prefer `as="label"` for a cut text, so its whole wording is read
 * once. A trigger that does not take focus on its own (a `span`, with no `tabIndex` of the child's)
 * is given `tabIndex={0}` while it is cut, and only then, so a keyboard user reaches the full text;
 * give that element the recipe's focus ring with its gap (`outline-none focus-visible:ring-2
 * focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`). A
 * natively focusable trigger keeps its own tab order. A trigger the shell cannot measure (a
 * string, a fragment or nothing) is never cut, so the tooltip stays shut. A trigger cut by an
 * ancestor's clip rather than by its own overflow is not seen as cut.
 *
 * OPENED BY A PRESS: `openOnPress` lets a primary press on the trigger (a click, a tap, or Enter
 * or Space on a button) open the tooltip, and the next press close it; Escape, a press elsewhere,
 * a scroll that moves the trigger and focus leaving close it as before, and hover and keyboard
 * focus still open it. It is for a trigger a touch screen has to reach, such as a hint's info
 * button, which a tooltip otherwise never opens for, because a tap is a press. Both engines close
 * a tooltip when its trigger is pressed; in this mode the shell keeps that close from happening
 * and decides itself, from whether the tooltip was open when the press began. A tooltip a press
 * opened is also said: its text is written into the document's one polite live region (core's
 * `sayPolitely`, a visually hidden element at the end of `body`, `data-brix-live="polite"`) and
 * taken out when it closes, because a description that appears after a press is not announced by
 * itself. The region is outside the trigger and whatever holds it, so the text never joins
 * another element's name (a column head's, and so every cell's), and it holds the content's text
 * only, so ids inside the content are never repeated. A tooltip opened by hover or focus says
 * nothing there, so the description is read once. A tooltip a press opened stays open when a
 * pointer leaves the trigger or the tooltip: only a second press, Escape, a press elsewhere, a
 * scroll that moves the trigger, focus leaving or another tooltip opening closes it. Without the prop the shell draws and
 * wires none of this, and the region is not made. The trigger's own `onPointerDown` and `onClick`
 * run first.
 *
 * A DISABLED CONTROL. A natively `disabled` control takes no focus and no pointer events, so a
 * tooltip on it is unreachable by keyboard and does not open by pointer either. Two patterns, in
 * this order: say why next to the control in text (a hint, as `RowActions` does for a disabled
 * row); or keep the control focusable. A `Button` does that itself when it is given
 * `disabledReason`: it stays a tab stop with `aria-disabled`, refuses its actions, draws its own
 * fade and shows the reason in a tooltip of its own, so it needs no `Tooltip` around it. Any other
 * control takes `aria-disabled="true"` instead of `disabled`, refuses the action in its own
 * handler, and draws the recipe's fade (`opacity-50`) itself. Never wrap a disabled control in a
 * focusable element to carry a tooltip.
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
 * lands on the tooltip and still runs, first. Drawn in place (`null`) it has no portal and no
 * boundary.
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
    onlyWhenTruncated = false,
    openOnPress = false,
    className,
    trigger,
    content,
    portalTarget,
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
    const place = usePortalPlace(portalTarget);

    // Whether the trigger's text is cut, whether it has been measured, and whether a cut trigger
    // needs a tab stop of the shell's (decided once per element, before anything is written).
    const [cut, setCut] = useState(false);
    const [measured, setMeasured] = useState(false);
    const [stop, setStop] = useState(false);
    const [observed, setObserved] = useState<HTMLElement | null>(null);
    const decidedFor = useRef<HTMLElement | null>(null);
    /** Whether the tooltip is quiet because its text fits. */
    const fits = onlyWhenTruncated && !cut;
    /** Whether the tooltip is kept shut, by `disabled` or because its text fits. */
    const shut = Boolean(disabled) || fits;

    const isTrigger = isValidElement(trigger) && trigger.type !== Fragment;
    /** Whether this render writes the shell's `tabIndex` on the trigger. */
    const wrote = isTrigger && stop && cut;
    let triggerChild: ReactNode = trigger;
    if (isTrigger) {
        const child = trigger as ReactElement<Record<string, unknown>>;
        const props: Record<string, unknown> = without(child.props, TRIGGER_STATE);
        if (wrote) props.tabIndex = 0;
        if (as === 'label' && !fits) {
            // The consumer's own names stay first and the hidden copy's id follows.
            const own = child.props['aria-labelledby'];
            props['aria-labelledby'] =
                typeof own === 'string' && own.trim() ? `${own.trim()} ${nameId}` : nameId;
        }
        // A new element rather than a clone: a clone cannot take a prop away.
        if (child.key !== null) props.key = child.key;
        triggerChild = createElement(child.type, props);
    }

    const shown = current && !shut;

    // The press mode's state. `pressing` is set while a press on the trigger is under way, from
    // its pointer going down until just after its click, so every close the engine asks for
    // meanwhile (an outside press its dismissal layer sees on the trigger, its own close on the
    // trigger's press and click) is ignored; `wasOpen` is whether the tooltip was shown when the
    // press began, which is what the click toggles from. `byPress` is whether a press opened it.
    const pressing = useRef(false);
    const wasOpen = useRef(false);
    const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const [byPress, setByPress] = useState(false);
    // Whether the last event that could close the tooltip was a pointer moving or leaving: the
    // engine's close as a pointer leaves the trigger or the tooltip comes from those events, and
    // a tooltip a press opened ignores it. Every other cause of a close it keeps (a press, a key,
    // a blur, a scroll, another tooltip opening) sets it back first, in the capture phase on the
    // trigger's window, before the engine hears it. The trigger's document is the one said in.
    const leaving = useRef(false);
    const pressDoc = useRef<Document | undefined>(undefined);
    useEffect(() => {
        if (!openOnPress) return;
        const doc = triggerRef.current?.ownerDocument ?? document;
        const win = doc.defaultView ?? window;
        pressDoc.current = doc;
        const detach = attachPoliteRegion(doc);
        const onLeave = () => {
            leaving.current = true;
        };
        const onOther = () => {
            leaving.current = false;
        };
        for (const name of LEAVE_EVENTS) doc.addEventListener(name, onLeave, true);
        for (const name of OTHER_EVENTS) win.addEventListener(name, onOther, true);
        return () => {
            for (const name of LEAVE_EVENTS) doc.removeEventListener(name, onLeave, true);
            for (const name of OTHER_EVENTS) win.removeEventListener(name, onOther, true);
            leaving.current = false;
            detach();
        };
    }, [openOnPress]);
    const endPressSoon = useCallback(() => {
        clearTimeout(pressTimer.current);
        pressTimer.current = setTimeout(() => {
            pressing.current = false;
        }, 0);
    }, []);
    useEffect(
        () => () => {
            clearTimeout(pressTimer.current);
            document.removeEventListener('pointerup', endPressSoon);
            document.removeEventListener('pointercancel', endPressSoon);
        },
        [endPressSoon],
    );
    const pressHandlers = openOnPress
        ? {
              onPointerDown: (event: { button: number }) => {
                  clearTimeout(pressTimer.current);
                  // A press with another button changes nothing: the engine's close on the
                  // trigger's pointer going down is ignored for it too, and no click follows.
                  pressing.current = true;
                  if (event.button === 0) wasOpen.current = shown;
                  // A press that never clicks (dragged off the trigger, or taken over by a scroll)
                  // ends with its pointer.
                  document.addEventListener('pointerup', endPressSoon, { once: true });
                  document.addEventListener('pointercancel', endPressSoon, { once: true });
              },
              onClick: () => {
                  const was = pressing.current ? wasOpen.current : shown;
                  pressing.current = true;
                  endPressSoon();
                  if (shut) return;
                  const next = !was;
                  setByPress(next);
                  if (!next) skipWindow.closed();
                  setCurrent(next);
              },
          }
        : {};

    // Whether the press mode says the content: while a tooltip a press opened is shown. What is
    // said is its text, written into the document's polite live region (the effect below).
    const saying = openOnPress && byPress && shown;

    // This instance's own trigger and tooltip, never one found in the document: another
    // tooltip may be open at the same time.
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const contentRef = useRef<HTMLElement | null>(null);
    const contentRefs = useComposedRef(contentRef, rest.ref as Ref<HTMLElement> | undefined);

    // A tooltip a press opened says its text through the document's polite live region, read
    // from what it draws: a string as given, else the tooltip's text without the engine's hidden
    // copy of it.
    // The portal draws the tooltip a commit later, so a text not yet drawn is read in the next task.
    useEffect(() => {
        if (!saying) return;
        let said: { clear: () => void } | undefined;
        const read = (): string => {
            if (typeof content === 'string') return content;
            if (!contentRef.current) return '';
            const copy = contentRef.current.cloneNode(true) as HTMLElement;
            for (const hidden of copy.querySelectorAll('[role="tooltip"]')) hidden.remove();
            return copy.textContent?.trim() ?? '';
        };
        const attempt = () => {
            const text = read();
            if (text) said = sayPolitely(text, pressDoc.current);
        };
        attempt();
        const timer = said ? undefined : setTimeout(attempt, 0);
        return () => {
            clearTimeout(timer);
            said?.clear();
        };
        // A text content is said again when it changes; other content is read once per opening,
        // so a re-render that hands a new element says nothing twice.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [saying, typeof content === 'string' ? content : undefined]);
    const lastAs = useRef(as);

    // The measurement, on the trigger element itself, after every commit.
    const childTabIndex = isTrigger
        ? (trigger as ReactElement<Record<string, unknown>>).props.tabIndex !== undefined
        : false;
    const measure = useRef<() => boolean>(() => false);
    useLayoutEffect(() => {
        const run = (): boolean => {
            const el = triggerRef.current;
            setObserved(onlyWhenTruncated ? el : null);
            if (!onlyWhenTruncated || !el) {
                setCut(false);
                // Measured again from nothing when the prop is turned on, so that an open tooltip
                // is not read as "measured and fits" before the new measurement lands.
                if (!onlyWhenTruncated) setMeasured(false);
                return false;
            }
            if (decidedFor.current !== el) {
                // The element's own tab order, without the shell's: an element that replaces a
                // cut trigger is created with the shell's `tabIndex` already on it, so that one is
                // read off a copy that does not carry it.
                decidedFor.current = el;
                const own = wrote ? (el.cloneNode(false) as HTMLElement) : el;
                if (wrote) own.removeAttribute('tabindex');
                setStop(own.tabIndex < 0 && !childTabIndex);
            }
            const now = el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight;
            setCut(now);
            setMeasured(true);
            return now;
        };
        // The observer reads the newest measurement, with the props of the last commit.
        measure.current = run;
        run();
    });

    // One observer on the trigger alone, and a measurement when the pointer enters it or focus
    // arrives, only while the prop is on. A resize observer sees the element's box and not its
    // scroll size, so a text that became cut inside an unchanged box is caught there.
    useEffect(() => {
        if (!observed) return;
        const again = () => void measure.current();
        observed.addEventListener('pointerenter', again);
        observed.addEventListener('focusin', again);
        const observer =
            typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(again);
        observer?.observe(observed);
        return () => {
            observed.removeEventListener('pointerenter', again);
            observed.removeEventListener('focusin', again);
            observer?.disconnect();
        };
    }, [observed]);

    // Measured again once the page's fonts have loaded, where the browser says when that is.
    useEffect(() => {
        const fonts = onlyWhenTruncated ? (document as { fonts?: FontFaceSet }).fonts : undefined;
        if (!fonts) return;
        let alive = true;
        const again = () => void measure.current();
        fonts.addEventListener('loadingdone', again);
        void fonts.ready.then(() => {
            if (alive) again();
        });
        return () => {
            alive = false;
            fonts.removeEventListener('loadingdone', again);
        };
    }, [onlyWhenTruncated]);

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
    // A tooltip whose text is found to fit is closed the same way, once it has been measured.
    const closing = Boolean(disabled) || (onlyWhenTruncated && measured && !cut);
    useEffect(() => {
        if (closing && current) {
            skipWindow.closed();
            setCurrent(false);
        }
    }, [closing, current, setCurrent]);

    const tip = (
        <TooltipPrimitive.Content
            side={side}
            align={align}
            sideOffset={sideOffset}
            aria-label={typeof content === 'string' ? content : undefined}
            {...rest}
            {...boundaryFor(place, rest)}
            ref={contentRefs}
            data-slot="tooltip"
            className={cn(TIP, className)}
        >
            {content}
            <TooltipPrimitive.Arrow className={POINTER} width={12} height={6} />
        </TooltipPrimitive.Content>
    );

    return (
        <TooltipPrimitive.Provider delayDuration={wait} skipDelayDuration={0}>
            <TooltipPrimitive.Root
                open={shown}
                delayDuration={wait}
                onOpenChange={(next) => {
                    if (disabled) return;
                    // Under a press on the trigger the press decides: its click toggles.
                    if (openOnPress && pressing.current && !next) return;
                    // A tooltip a press opened stays open as a pointer leaves it.
                    if (openOnPress && byPress && leaving.current && !next) return;
                    // An open asked for again while shown leaves what opened it as it was.
                    if (openOnPress && next && shown) return;
                    setByPress(false);
                    if (onlyWhenTruncated) {
                        // Measured again as the engine asks, so a text that became cut since the
                        // last measurement opens, and one that now fits does not.
                        const isCut = next ? measure.current() : cut;
                        if (!isCut && !current) return;
                    }
                    if (!next) skipWindow.closed();
                    setCurrent(next);
                }}
            >
                {isTrigger ? (
                    <TooltipPrimitive.Trigger asChild ref={triggerRef} {...pressHandlers}>
                        {triggerChild as ReactElement}
                    </TooltipPrimitive.Trigger>
                ) : (
                    triggerChild
                )}
                {as === 'label' && !fits ? (
                    <span hidden id={nameId} data-slot="tooltip-name">
                        {content}
                    </span>
                ) : null}
                {drawPortal(place, tip, (container) => (
                    <TooltipPrimitive.Portal container={container}>{tip}</TooltipPrimitive.Portal>
                ))}
            </TooltipPrimitive.Root>
        </TooltipPrimitive.Provider>
    );
}
