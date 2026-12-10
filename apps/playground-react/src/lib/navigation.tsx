import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import type { NavNode } from '@noix-dev/brix-react';
// Framework-free arithmetic from the Vue playground, by path, as `App.tsx` imports `themes`.
import { stripBase, withBase } from '../../../playground/src/lib/peer';

/**
 * Path-based navigation, without a router: the shell matches one path against one table and
 * draws one view, which is all the Vue playground asks of its router as well. History is the
 * browser's own, so the back button, a reload and a pasted URL all work, and a link is a real
 * `<a href>` a reader can open in a new tab.
 *
 * The application may be served under a base path (`/react/` behind a proxy). Everything here
 * speaks in paths INSIDE the application, `/table`, and only the address bar carries the prefix:
 * `usePathname` strips it, `navigate` and `Link` add it back. A route table, a `Link to` and a
 * test therefore read the same under any base.
 *
 * `pushState` fires no event, so a navigation made here announces itself; `popstate` covers
 * the back and forward buttons.
 */
const NAVIGATED = 'brix-playground:navigated';

// Fixed for the life of the page, so read once.
const base = import.meta.env.BASE_URL;

function subscribe(listener: () => void): () => void {
    window.addEventListener('popstate', listener);
    window.addEventListener(NAVIGATED, listener);

    return () => {
        window.removeEventListener('popstate', listener);
        window.removeEventListener(NAVIGATED, listener);
    };
}

const pathname = () => stripBase(window.location.pathname, base);

export function usePathname(): string {
    return useSyncExternalStore(subscribe, pathname);
}

/**
 * Move to `path`. The query is not carried, as a router link does not carry it either: the dev
 * view survives through `sessionStorage` (`lib/devView.ts`), not through the URL.
 */
export function navigate(path: string, { replace = false }: { replace?: boolean } = {}): void {
    const href = withBase(path, base);
    if (replace) window.history.replaceState({}, '', href);
    else window.history.pushState({}, '', href);
    window.dispatchEvent(new Event(NAVIGATED));
}

/** A link inside the application: `aria-current="page"` on the page it names. */
export function Link({
    to,
    className,
    children,
}: {
    to: string;
    className?: string;
    children: ReactNode;
}) {
    const current = usePathname() === to;

    function follow(event: MouseEvent<HTMLAnchorElement>): void {
        // A modified or non-primary click is the browser's: a new tab, a new window, a download.
        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }
        event.preventDefault();
        navigate(to);
    }

    return (
        <a
            href={withBase(to, base)}
            aria-current={current ? 'page' : undefined}
            className={className}
            onClick={follow}
        >
            {children}
        </a>
    );
}

/**
 * A path inside the application as the address bar writes it, for an anchor this module does not
 * draw: a navigation row's `to`. The family writes `to` into `href` verbatim and has no second
 * field for it, so an application served under a base path puts the base in `to`; otherwise a
 * middle press or "open in new tab" on a row would leave the application.
 */
export function hrefFor(path: string): string {
    return withBase(path, base);
}

/** `NavNode`s with the base put into every `to`, as `hrefFor` explains. */
export function basedNodes(nodes: NavNode[]): NavNode[] {
    return nodes.map((node) => {
        if ('section' in node) return { ...node, children: basedNodes(node.children) };
        return {
            ...node,
            ...(typeof node.to === 'string' ? { to: hrefFor(node.to) } : {}),
            ...(node.children === undefined ? {} : { children: basedNodes(node.children) }),
        };
    });
}

/**
 * A navigation column's `onNavigate`: the press is cancelled and routed here instead of
 * reloading the page. `to` arrives with the base in it (`hrefFor`), so it is taken off first.
 */
export function followRow(to: string, event: MouseEvent<HTMLAnchorElement>): void {
    event.preventDefault();
    navigate(stripBase(to, base));
}
