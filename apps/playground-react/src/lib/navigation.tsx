import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';

/**
 * Path-based navigation, without a router: the shell matches one path against one table and
 * draws one view, which is all the Vue playground asks of its router as well. History is the
 * browser's own, so the back button, a reload and a pasted URL all work, and a link is a real
 * `<a href>` a reader can open in a new tab.
 *
 * `pushState` fires no event, so a navigation made here announces itself; `popstate` covers
 * the back and forward buttons.
 */
const NAVIGATED = 'brix-playground:navigated';

function subscribe(listener: () => void): () => void {
    window.addEventListener('popstate', listener);
    window.addEventListener(NAVIGATED, listener);

    return () => {
        window.removeEventListener('popstate', listener);
        window.removeEventListener(NAVIGATED, listener);
    };
}

const pathname = () => window.location.pathname;

export function usePathname(): string {
    return useSyncExternalStore(subscribe, pathname);
}

/**
 * Move to `path`. The query is not carried, as a router link does not carry it either: the dev
 * view survives through `sessionStorage` (`lib/devView.ts`), not through the URL.
 */
export function navigate(path: string, { replace = false }: { replace?: boolean } = {}): void {
    if (replace) window.history.replaceState({}, '', path);
    else window.history.pushState({}, '', path);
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
            href={to}
            aria-current={current ? 'page' : undefined}
            className={className}
            onClick={follow}
        >
            {children}
        </a>
    );
}
