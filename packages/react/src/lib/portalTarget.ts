import { placePortal, readPortalRotation, type PortalTarget } from '@noix-dev/brix-core';
import { useLayoutEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import { useProvidedPortalRotation, useProvidedPortalTarget } from '../portalTarget';
import { portalBoundaryProps, type PortalBoundaryEvent } from './portalBoundary';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * Where a part's overlay goes, decided: `body` is the engine's own portal to `document.body`,
 * `in-place` is no portal, and `target` a portal into `container`, which is `null` while a
 * selector has not been looked up, or when it matches nothing (the overlay is then not drawn).
 */
export type PortalPlace =
    { kind: 'body' } | { kind: 'in-place' } | { kind: 'target'; container: HTMLElement | null };

/**
 * Where a part's overlay goes: `prop` (a shell's own `portalTarget`), else the provided target,
 * else `body` (core's `placePortal`). A composing family passes no `prop` and so reads the
 * provided value only.
 *
 * A selector is looked up after the tree has been written to the page (a layout effect), so a
 * target the same tree draws, earlier or later, is found, and a server render looks nothing up.
 * Until then, and when it matches nothing, the overlay is not drawn, which is what Vue's
 * `Teleport` does with a selector it cannot find; a development warning says so. The element
 * found is kept until the selector changes.
 */
export function usePortalPlace(prop?: PortalTarget): PortalPlace {
    const chosen = placePortal(prop, useProvidedPortalTarget());
    const selector =
        chosen.kind === 'target' && typeof chosen.target === 'string' ? chosen.target : null;
    const [found, setFound] = useState<{ selector: string; element: HTMLElement | null } | null>(
        null,
    );
    useLayoutEffect(() => {
        if (selector === null) return;
        const element = document.querySelector<HTMLElement>(selector);
        if (element === null && process.env.NODE_ENV !== 'production') {
            console.warn(`Warning: no element matches the portal target \`${selector}\`.`);
        }
        // The selector can only be looked up once the tree is on the page, which is after render.
        // eslint-disable-next-line react-hooks/set-state-in-effect -- see the line above
        setFound((was) =>
            was?.selector === selector && was.element === element ? was : { selector, element },
        );
    }, [selector]);

    if (chosen.kind !== 'target') return chosen;
    if (selector === null) return { kind: 'target', container: chosen.target as HTMLElement };
    return {
        kind: 'target',
        container: found?.selector === selector ? found.element : null,
    };
}

/**
 * `content` drawn where `place` says: as it is in place, through `portal` otherwise, handed the
 * container (`undefined` for the engine's own `document.body`), and not at all while a target's
 * container is unknown.
 */
export function drawPortal(
    place: PortalPlace,
    content: ReactNode,
    portal: (container: HTMLElement | undefined) => ReactNode,
): ReactNode {
    if (place.kind === 'in-place') return content;
    if (place.kind === 'body') return portal(undefined);
    return place.container === null ? null : portal(place.container);
}

/**
 * The portal boundary's handler props (`portalBoundaryProps`, ADR 0024) for an overlay that is
 * portalled, and none for one drawn in place. In place the overlay is inside the component in the
 * page as well as in the component tree, so a handler above it hears its events the way a Vue
 * listener above an in-place overlay does, and there is no portal for the boundary to stand for.
 */
export function boundaryFor(
    place: PortalPlace,
    consumer: object = {},
    crossing: readonly PortalBoundaryEvent[] = [],
): Partial<Record<PortalBoundaryEvent, (event: SyntheticEvent) => void>> {
    return place.kind === 'in-place' ? {} : portalBoundaryProps(consumer, crossing);
}

/**
 * True while the part's overlay goes to a provided target that is said to be turned
 * (`rotation` other than 0) and the part names no target of its own: only then is the turn known
 * to apply to it. A part whose own positioning the turn cannot map takes one it can then (the select
 * list opens under its trigger).
 */
export function usePortalTurned(prop?: PortalTarget): boolean {
    const provided = useProvidedPortalTarget();
    const rotation = useProvidedPortalRotation();
    if (prop !== undefined || provided === null || provided === undefined) return false;
    return Boolean(readPortalRotation(rotation));
}
