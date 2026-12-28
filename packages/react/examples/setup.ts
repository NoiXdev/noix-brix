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
