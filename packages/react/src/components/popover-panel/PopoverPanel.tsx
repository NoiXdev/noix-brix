import type { PortalTarget } from '@noix-dev/brix-core';
import {
    createElement,
    Fragment,
    isValidElement,
    useId,
    type ComponentPropsWithRef,
    type ReactElement,
    type ReactNode,
} from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { holdEscape } from '../../lib/useEscapeGuard';
import { useControllableState } from '../../lib/useControllableState';

export type PopoverPanelProps = Omit<
    ComponentPropsWithRef<typeof PopoverPrimitive.Content>,
    | 'children'
    | 'asChild'
    | 'forceMount'
    | 'side'
    | 'align'
    | 'sideOffset'
    | 'role'
    | 'id'
    | 'tabIndex'
    | 'aria-labelledby'
> & {
    /** Whether the panel is open. Give it and the caller owns it; leave it out and the shell keeps its own. */
    open?: boolean;
    /** Whether the panel starts open while the shell keeps its own state. */
    defaultOpen?: boolean;
    /** Called with what the user asked for, whether or not the panel is controlled. */
    onOpenChange?: (open: boolean) => void;
    /** Keeps the panel shut however the open state is driven, and disables the trigger. */
    disabled?: boolean;
    /** Which side of the trigger the panel takes. */
    side?: ComponentPropsWithRef<typeof PopoverPrimitive.Content>['side'];
    /** How the panel lines up with the trigger along that side. */
    align?: ComponentPropsWithRef<typeof PopoverPrimitive.Content>['align'];
    /** The gap between the trigger and the panel, in pixels. */
    sideOffset?: number;
    /** The element that opens the panel: ONE element, which becomes the trigger. */
    trigger: ReactNode;
    /** What the panel holds. */
    panel?: ReactNode;
    /**
     * Where the panel is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`PortalTargetProvider`), else `document.body`. A selector
     * is looked up once the tree is on the page; one that matches nothing draws nothing, with a
     * development warning. Inside a target the stacking layers rank the overlays against one another,
     * and against the rest of the page only if the target is not inside a lower stacking context; in
     * place, an ancestor with `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
};

/**
 * The panel's own look and size. A consumer `className` is merged over this with `cn`, so a
 * class in any of these groups replaces the one written here instead of fighting it in the
 * cascade.
 */
const PANEL =
    'z-50 max-h-(--reka-popover-content-available-height) max-w-(--reka-popover-content-available-width) overflow-y-auto rounded-[var(--radius)] border border-border bg-popover p-2 text-popover-foreground shadow-[0_12px_32px_color-mix(in_oklab,var(--foreground)_16%,transparent)] outline-none';

/**
 * The panel class reads the popover engine's available size under the name the Vue engine
 * publishes. The React engine publishes the same figures under its own prefix, so the panel
 * aliases the first onto the second (ADR 0023), on the element that declares both.
 */
const SIZE_ALIASES = {
    '--reka-popover-content-available-height': 'var(--radix-popover-content-available-height)',
    '--reka-popover-content-available-width': 'var(--radix-popover-content-available-width)',
};

/** The three names the engine writes on the trigger, which a consumer's child must not set. */
const TRIGGER_STATE = ['aria-expanded', 'aria-controls', 'data-state'];

/** What the engine writes on the panel, before and beside a consumer's props. */
const PANEL_STATE = [
    'role',
    'id',
    'data-state',
    'aria-labelledby',
    'data-side',
    'data-align',
    'tabIndex',
];

/**
 * `props` without the names in `names` and without any key whose value is `undefined`: the
 * library spreads a consumer's props over its own (and with `asChild` merges the child's over
 * its own), and a key present with the value `undefined` still wins that spread, so
 * `type={undefined}` on a trigger would erase the engine's `type="button"`.
 */
function without(props: object, names: readonly string[]): Record<string, unknown> {
    const rest: Record<string, unknown> = { ...props };
    for (const name of names) delete rest[name];
    for (const [key, value] of Object.entries(rest)) if (value === undefined) delete rest[key];
    return rest;
}

/**
 * The panel a picker field hangs its content on. A family renders its field into `trigger` and
 * its content into `panel`, and never imports the library itself: this component is the whole
 * of its contact with the popover engine.
 *
 * `trigger` must be ONE element. It is the popover's anchor and its trigger at once, so that
 * element receives `aria-expanded`, `data-state`, the click handler and an `aria-controls` that
 * names the panel only while the panel is rendered. (The engine's trigger is its own anchor
 * unless a separate one is given, so the shell needs no anchor wrapper around it.) Given a
 * string, a fragment or nothing, the shell renders what it was given and wires nothing: the
 * node is inert, as the Vue shell leaves a text slot, and the panel then opens only by `open`.
 *
 * **The shell, and not the consumer, owns `aria-expanded`, `aria-controls` and `data-state` on
 * the trigger.** The Vue shell does the same (ADR 0023): the library merges a child's props
 * over its own, so the three names are taken off the child before it gets there and the
 * trigger always says what the panel is doing. The child keeps everything else: `id`,
 * `className`, `onClick`, `aria-label`, `disabled`, its ref.
 *
 * WHAT THE PANEL IS: a non-modal dialog (`role="dialog"`, no `aria-modal`), NAMED BY ITS
 * TRIGGER (`aria-labelledby` points at the trigger's id; a trigger with none is given one), so
 * the trigger's own label ("Choose a colour") is the panel's name. There is deliberately no
 * label prop: `role`, `id`, `data-state` and `aria-labelledby` are the shell's, as is the
 * `tabIndex` (`-1`) the engine's focus scope writes, and a consumer value for one of them is
 * dropped, and a consumer `aria-label` on the panel is outranked by
 * the `aria-labelledby` the shell writes. Name the trigger instead.
 *
 * WHERE THE PANEL GOES: `side` (default `bottom`), `align` (default `start`, where the engine's
 * own default is `center`) and `sideOffset` (default 4). Everything else the engine offers
 * (`collisionPadding`, `avoidCollisions`, `onOpenAutoFocus`, which two in-house callers use to
 * take the first focus themselves) is a prop of this component and lands on the panel.
 *
 * `className` REPLACES what it collides with rather than landing beside it: the panel's own
 * string goes through `cn`, so `p-0` on a notification list unpads the panel and a `max-w-*` of
 * your own widens it.
 *
 * Behaviour the shell owns:
 *
 * - Non-modal. There is no backdrop, so two pickers opened in turn never leave a stack of
 *   overlays swallowing each other's clicks; a click outside closes the panel and reaches
 *   whatever it landed on.
 * - No tab stop of its own, and no trap. Whatever the family puts in `panel` decides how many
 *   stops there are. The engine's focus scope loops Tab inside the panel: on a panel with one
 *   stop (`TimePicker` without `footer`) Tab and Shift+Tab are taken and focus stays there; on a
 *   panel with several (`TimePicker` with `footer`) it takes Tab on the last and Shift+Tab on
 *   the first.
 * - Escape closes it and focus returns to the trigger. `disabled` keeps it shut however the
 *   open state is driven.
 * - An Escape pressed inside the open panel is claimed (the engine cancels it from the document's
 *   capture phase, ahead of any listener on the document) and closes the panel alone: a container
 *   of the application's own that closes on a `document` keydown and skips a cancelled key stays
 *   open. A consumer's `onEscapeKeyDown` still hears it first and can keep the panel open with
 *   `preventDefault()`. A layer above the panel (a tooltip on a control in it) takes its own
 *   Escape first. A held Escape closes the panel and nothing round it: its repeats are swallowed
 *   until the key is up. A shut panel leaves Escape to whatever holds it.
 * - Its events stop at the panel. React hands an event along the component tree, and the panel
 *   is a child of whatever holds the shell there although it is portalled, so the panel ends
 *   React's dispatch at itself (`lib/portalBoundary.ts`, ADR 0024): a press or a key inside it
 *   reaches no React handler above the shell, as the Vue shell's teleported panel reaches no
 *   listener above it. A handler given to the shell lands on the panel and still runs, first.
 *   The native event is not stopped, so a listener on `document` still hears it.
 *
 * With no portal target (`portalTarget`, or one provided) the panel is portalled to
 * `document.body` (in place for `null`), the one place the playground's contrast walk can
 * see it, and it lands four pixels off its trigger. `--popover` ground, `--border` edge and
 * `--radius` are role tokens, so every theme and mode restyles it with no rule of its own.
 */
export function PopoverPanel({
    open,
    defaultOpen = false,
    onOpenChange,
    disabled,
    side = 'bottom',
    align = 'start',
    sideOffset = 4,
    className,
    style,
    trigger,
    panel,
    portalTarget,
    ...consumer
}: PopoverPanelProps) {
    // The library spreads a consumer's props over its own state attributes, so these never
    // reach it, and neither does an undefined-valued key.
    const rest = without(consumer, PANEL_STATE);
    const consumerEscape = rest.onEscapeKeyDown as ((event: KeyboardEvent) => void) | undefined;

    const [current, setCurrent] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });

    const generatedId = useId();
    const place = usePortalPlace(portalTarget);
    const isTrigger = isValidElement(trigger) && trigger.type !== Fragment;
    let triggerId: string | undefined;
    let triggerChild: ReactNode = trigger;
    if (isTrigger) {
        const child = trigger as ReactElement<Record<string, unknown>>;
        triggerId = typeof child.props.id === 'string' ? child.props.id : generatedId;
        const props: Record<string, unknown> = {
            ...without(child.props, TRIGGER_STATE),
            id: triggerId,
        };
        if (disabled) props.disabled = true;
        // A new element rather than a clone: a clone cannot take a prop away, and a key set to
        // `undefined` would still beat the library's value in its merge. A child with no key
        // is given none: a `key: null` would become the key "null".
        if (child.key !== null) props.key = child.key;
        triggerChild = createElement(child.type, props);
    }

    const content = (
        <PopoverPrimitive.Content
            side={side}
            align={align}
            sideOffset={sideOffset}
            {...rest}
            {...boundaryFor(place, rest)}
            onEscapeKeyDown={(event) => {
                consumerEscape?.(event);
                // The engine closes the panel on a key nobody cancelled. A held Escape closes one
                // layer: its repeats go to the trigger and are swallowed until the key is up.
                if (!event.defaultPrevented) holdEscape();
            }}
            aria-labelledby={triggerId}
            data-slot="popover-panel"
            className={cn(PANEL, className)}
            style={{ ...SIZE_ALIASES, ...style }}
        >
            {panel}
        </PopoverPrimitive.Content>
    );

    return (
        <PopoverPrimitive.Root open={current && !disabled} onOpenChange={setCurrent}>
            {isTrigger ? (
                <PopoverPrimitive.Trigger asChild disabled={disabled}>
                    {triggerChild as ReactElement}
                </PopoverPrimitive.Trigger>
            ) : (
                triggerChild
            )}
            {drawPortal(place, content, (container) => (
                <PopoverPrimitive.Portal container={container}>{content}</PopoverPrimitive.Portal>
            ))}
        </PopoverPrimitive.Root>
    );
}
