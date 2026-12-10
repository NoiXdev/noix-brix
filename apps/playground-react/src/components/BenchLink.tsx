import type { ComponentPropsWithRef, MouseEvent } from 'react';
import type { LinkDoor } from '@noix-dev/brix-react';
import { hrefFor, navigate } from '../lib/navigation';

/**
 * A stand-in for an application's own link component whose address prop is `href`. It does what
 * a door's component has to: it passes `className`, the other props, the ref and the handlers a
 * part gives it on to its one anchor, runs the part's `onClick` first, and routes a plain primary
 * press that nothing cancelled. Private to the playground.
 */
export function BenchLink({
    href,
    onClick,
    ...rest
}: ComponentPropsWithRef<'a'> & { href: string }) {
    const follow = (event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(href);
    };
    return <a {...rest} href={hrefFor(href)} data-bench-link="" onClick={follow} />;
}

/** The door the playground hands `LinkDoorProvider`: a constant, so it never renders anew. */
export const BENCH_LINK_DOOR: LinkDoor = { component: BenchLink, prop: 'href' };
