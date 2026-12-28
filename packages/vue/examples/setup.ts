import { defineComponent, h } from 'vue';
import type { GlobalMountOptions } from '@vue/test-utils';

/**
 * What an application registers globally and an example takes for granted. `toast` only: the
 * package does not import a router, `ToastHost` resolves `RouterLink` from the application, so
 * the suite mounts that example in an application that has one (a plain anchor). `nav` needs
 * none: its row falls back to a plain anchor without a warning.
 */
export const appGlobal: GlobalMountOptions = {
    components: {
        RouterLink: defineComponent({
            props: { to: { type: [String, Object], default: '' } },
            setup:
                (props, { slots }) =>
                () =>
                    h(
                        'a',
                        { href: typeof props.to === 'string' ? props.to : '#' },
                        slots.default?.(),
                    ),
        }),
    },
};

/** The root font size a `rem` in a media query is measured against, as a browser's default. */
const REM = 16;

/** Whether one parenthesised media feature holds for a viewport `width` pixels wide. */
function featureHolds(feature: string, width: number): boolean {
    const size = /^\((min|max)-width:\s*(\d+(?:\.\d+)?)(px|rem|em)\)$/.exec(feature);
    if (size !== null) {
        const pixels = Number(size[2]) * (size[3] === 'px' ? 1 : REM);
        return size[1] === 'min' ? width >= pixels : width <= pixels;
    }
    // A light scheme and no motion preference: the defaults of a browser nobody has set up.
    if (feature === '(prefers-color-scheme: dark)') return false;
    if (feature === '(prefers-color-scheme: light)') return true;
    if (feature === '(prefers-reduced-motion: reduce)') return false;
    throw new Error(`the viewport stand-in cannot answer ${JSON.stringify(feature)}`);
}

/**
 * A `matchMedia` that answers as a viewport `width` pixels wide would, for the queries this package
 * writes: `min-width` and `max-width` in px, rem or em (joined by `and`), the colour scheme and
 * reduced motion. Any other query throws rather than answering `false`, because a stand-in that
 * says no to what it does not understand would hide the very difference it is there to show.
 * The lists never change, as a viewport that is not resized does not.
 *
 * Returns the undo. Used by the hydration suite's client phase: jsdom has no `matchMedia`, so
 * without it the server and the client both read `false` and no breakpoint mismatch is seen.
 */
export function installViewport(width: number): () => void {
    const had = Object.prototype.hasOwnProperty.call(window, 'matchMedia');
    const previous = window.matchMedia;
    window.matchMedia = ((media: string) => {
        const matches = media
            .split(/\s+and\s+/)
            .every((feature) => featureHolds(feature.trim(), width));
        return {
            matches,
            media,
            onchange: null,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => false,
        } as MediaQueryList;
    }) as typeof window.matchMedia;
    return () => {
        if (had) window.matchMedia = previous;
        else delete (window as { matchMedia?: unknown }).matchMedia;
    };
}

/**
 * What jsdom lacks and an example needs. Each stand-in names the family that needs it. It never
 * stubs a module of brix or of a peer library, and it never changes an example.
 *
 * Returns the undo, which the suite runs after each mount.
 */
export function installStandIns(): () => void {
    // `chart`: a canvas cannot take a colour from CSS, so a chart reads its roles from the
    // stylesheet and refuses to paint when no theme declares them. A page has a theme.
    const root = document.documentElement.style;
    const roles = {
        '--primary': '#0f766e',
        '--card': '#ffffff',
        '--border': '#e5e5e5',
        '--muted-foreground': '#525252',
        '--series-1': '#0f766e',
        // The combo chart's line takes the role after its bars'.
        '--series-2': '#2563eb',
        '--ring': '#0f766e',
    };
    for (const [name, value] of Object.entries(roles)) {
        root.setProperty(name, value);
    }
    // `chart`: jsdom has no canvas, and chart.js will not create a chart without a 2D context.
    // This one accepts every call and paints nothing, which is all a mount needs.
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
        const own: Record<string, unknown> = { canvas: this, measureText: () => ({ width: 0 }) };
        return new Proxy(own, {
            get: (target, key: string) => (key in target ? target[key] : () => undefined),
        });
    } as unknown as typeof HTMLCanvasElement.prototype.getContext;
    // `chart`: chart.js watches its canvas's size, and jsdom has no `ResizeObserver`.
    const hadObserver = 'ResizeObserver' in globalThis;
    if (!hadObserver) {
        (globalThis as Record<string, unknown>).ResizeObserver = class {
            observe(): void {}
            unobserve(): void {}
            disconnect(): void {}
        };
    }
    return () => {
        if (!hadObserver) {
            delete (globalThis as Record<string, unknown>).ResizeObserver;
        }
        HTMLCanvasElement.prototype.getContext = getContext;
        for (const name of Object.keys(roles)) {
            root.removeProperty(name);
        }
    };
}
