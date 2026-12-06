/**
 * The arithmetic behind the framework switch: where the other playground lives and which page
 * of it is the same page. Pure and framework-free, so the switch component only has to draw
 * what this works out.
 *
 * The fallback address uses the page's own `hostname` and not `localhost`. The dev servers are
 * reviewed from another machine as often as from this one, and a link to `localhost` there
 * would open the reviewer's own machine, not the one serving the page.
 */
export type Framework = 'vue' | 'react';

/** The dev ports of the two applications, which `pnpm dev` of each pins. */
export const devPort: Record<Framework, number> = { vue: 5179, react: 5180 };

/**
 * The address of the `target` playground, never ending in a slash: the configured one when
 * there is one (a deployment mounts the React reference under a path), else the same host on
 * the target's dev port.
 */
export function addressOf(
    target: Framework,
    configured: string | undefined,
    here: { protocol: string; hostname: string },
): string {
    if (configured !== undefined && configured !== '') return configured.replace(/\/+$/, '');
    return `${here.protocol}//${here.hostname}:${devPort[target]}`;
}

/**
 * The path inside the application. `base` is Vite's `BASE_URL`, `/` or something like
 * `/react/`; the base itself, with or without its slash, is the start page, and a pathname
 * outside the base is not ours to rewrite.
 */
export function stripBase(pathname: string, base: string): string {
    if (base === '/') return pathname;
    const bare = base.replace(/\/+$/, '');
    if (pathname === bare || pathname === `${bare}/`) return '/';
    return pathname.startsWith(`${bare}/`) ? pathname.slice(bare.length) : pathname;
}

/** The inverse of `stripBase` for a path inside the application. */
export function withBase(path: string, base: string): string {
    return base === '/' ? path : `${base.replace(/\/+$/, '')}${path}`;
}

/** The same page on the other address: path and hash carried over, no slash left dangling. */
export function samePage(address: string, path: string, hash: string): string {
    return `${address}${path === '/' ? path : path.replace(/\/+$/, '')}${hash}`;
}

/** Whether the other playground has this page. The start page is the shell's own, so it always does. */
export function isPorted(path: string, pages: readonly { path: string }[]): boolean {
    const bare = path === '/' ? path : path.replace(/\/+$/, '');
    return bare === '/' || pages.some((page) => page.path === bare);
}
