import type { PortalTarget } from '@noix-dev/brix-core';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { boundaryFor, drawPortal, usePortalPlace, usePortalTurned } from '../../lib/portalTarget';
import { SelectScrollDownButton } from './SelectScrollDownButton';
import { SelectScrollUpButton } from './SelectScrollUpButton';

export type SelectContentProps = Omit<
    ComponentPropsWithRef<typeof SelectPrimitive.Content>,
    'asChild' | 'children' | 'role' | 'id' | 'dir'
> & {
    /** The options, groups, labels and separators. */
    children?: ReactNode;
    /** Replaces the arrow on the scroll-up button. Defaults to the package's own chevron. */
    scrollUpIcon?: ReactNode;
    /** Replaces the arrow on the scroll-down button. Defaults to the package's own chevron. */
    scrollDownIcon?: ReactNode;
    /**
     * Where the list is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`PortalTargetProvider`), else `document.body`. A selector
     * is looked up once the tree is on the page; one that matches nothing draws nothing, with a
     * development warning. Inside a target the stacking layers rank the overlays against one another,
     * and against the rest of the page only if the target is not inside a lower stacking context; in
     * place, an ancestor with `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
};

/** What the library writes on the list, which a consumer's prop must not replace. */
const CONTENT_STATE = ['role', 'id', 'data-state', 'dir', 'tabIndex'];

/**
 * The list reads four custom properties under the name the Vue engine publishes (two on the
 * list, two on its viewport). The React engine publishes the same figures under its own prefix,
 * and in `popper` position on this very element, so the list aliases the first onto the second
 * (ADR 0023). In `item-aligned` position the engine declares none, and the aliases resolve to
 * nothing, as the Vue ones do.
 */
const ALIASES = {
    '--reka-select-content-available-height': 'var(--radix-select-content-available-height)',
    '--reka-select-content-transform-origin': 'var(--radix-select-content-transform-origin)',
    '--reka-select-trigger-height': 'var(--radix-select-trigger-height)',
    '--reka-select-trigger-width': 'var(--radix-select-trigger-width)',
};

/**
 * The list a trigger opens, portalled to the body on the content layer unless a portal target
 * says otherwise (`portalTarget`, or one provided). `position` is
 * `item-aligned` (the default: the list opens over the trigger with the chosen option on it) or
 * `popper` (it opens under it and takes the trigger's width); under a provided target said to be
 * turned (`rotation`), the list opens under its trigger whatever `position` says, because only
 * that positioning is mapped through the turn (ADR 0030's amendment). Everything else the library's list
 * offers lands on it: `side`, `sideOffset`, `align` (default `center`), `collisionPadding`,
 * `onEscapeKeyDown`, `onCloseAutoFocus` and the rest. `role`, `id`, `data-state`, the
 * root's `dir` and the `tabIndex` (`-1`) the engine's focus scope writes are the library's.
 *
 * Its events stop at the list (`lib/portalBoundary.ts`, ADR 0024): a press or a key inside it
 * reaches no React handler above the select, as the Vue list's teleported content reaches no
 * listener above it. A handler given to the list still runs, first, and the native event goes
 * on to `document`. In place (`null`) there is no portal and no boundary, as there is no
 * teleport in the Vue list then.
 */
export function SelectContent({
    className,
    style,
    position: requested = 'item-aligned',
    align = 'center',
    scrollUpIcon,
    scrollDownIcon,
    children,
    portalTarget,
    ...consumer
}: SelectContentProps) {
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of CONTENT_STATE) delete rest[name];
    const place = usePortalPlace(portalTarget);
    // The engine's `item-aligned` positioning measures the screen itself, outside the positioning
    // layer the turn is mapped in, so a turned target takes the positioning that is mapped.
    const position = usePortalTurned(portalTarget) ? 'popper' : requested;

    const list = (
        <SelectPrimitive.Content
            {...rest}
            {...boundaryFor(place, rest)}
            position={position}
            align={align}
            data-slot="select-content"
            data-align-trigger={position === 'item-aligned'}
            style={{ ...ALIASES, ...style }}
            className={cn(
                'bg-popover text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 min-w-36 rounded-lg shadow-md ring-1 duration-100 data-[side=inline-start]:slide-in-from-right-2 data-[side=inline-end]:slide-in-from-left-2 relative z-50 max-h-(--reka-select-content-available-height) origin-(--reka-select-content-transform-origin) overflow-x-hidden overflow-y-auto data-[align-trigger=true]:animate-none',
                position === 'popper' &&
                    'data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1',
                className,
            )}
        >
            <SelectScrollUpButton icon={scrollUpIcon} />
            <SelectPrimitive.Viewport
                data-position={position}
                className={cn(
                    'data-[position=popper]:h-(--reka-select-trigger-height) data-[position=popper]:w-full data-[position=popper]:min-w-(--reka-select-trigger-width)',
                )}
            >
                {children}
            </SelectPrimitive.Viewport>
            <SelectScrollDownButton icon={scrollDownIcon} />
        </SelectPrimitive.Content>
    );

    return drawPortal(place, list, (container) => (
        <SelectPrimitive.Portal container={container}>{list}</SelectPrimitive.Portal>
    ));
}
