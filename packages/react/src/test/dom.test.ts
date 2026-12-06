import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from './dom';

type Patched = {
    ResizeObserver?: unknown;
    scrollIntoView?: unknown;
    hasPointerCapture?: unknown;
};

const proto = Element.prototype as unknown as Patched;
const global = globalThis as unknown as Patched;

/** Takes the three APIs away again, so each case starts from what jsdom itself provides. */
function strip(): void {
    delete global.ResizeObserver;
    delete proto.scrollIntoView;
    delete proto.hasPointerCapture;
}

afterEach(strip);

describe('installDomShims', () => {
    it('starts from a DOM that lacks all three', () => {
        strip();
        expect(global.ResizeObserver).toBeUndefined();
        expect(proto.scrollIntoView).toBeUndefined();
        expect(proto.hasPointerCapture).toBeUndefined();
    });

    it('supplies each API the primitives call and jsdom lacks', () => {
        strip();
        installDomShims();

        const observer = new ResizeObserver(() => undefined);
        const box = document.createElement('div');
        expect(() => {
            observer.observe(box);
            observer.unobserve(box);
            observer.disconnect();
        }).not.toThrow();
        expect(() => box.scrollIntoView({ block: 'nearest' })).not.toThrow();
        // `false` matters: the select's trigger releases a capture only when it holds one.
        expect(box.hasPointerCapture(1)).toBe(false);
    });

    it('leaves an implementation that is already there alone, and is safe to call twice', () => {
        strip();
        const own = (): void => undefined;
        proto.scrollIntoView = own;
        installDomShims();
        installDomShims();
        expect(proto.scrollIntoView).toBe(own);
    });
});
