// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startPinInsets, watchStartPins } from './pins';

afterEach(() => vi.unstubAllGlobals());

describe('startPinInsets', () => {
    // Fails if: a pin does not start where the ones before it end.
    it('sums the widths before each pin', () => {
        expect(startPinInsets([40, 28.5, 160], 900)).toEqual({
            insets: ['0px', '40px', '68.5px'],
            width: '228.5px',
        });
        expect(startPinInsets([], 900)).toEqual({ insets: [], width: '0px' });
    });

    // Fails if: pins keep a box they cover, or let go of one they do not.
    it('lets go once the pins of both edges take more than two thirds', () => {
        expect(startPinInsets([200, 40], 390, 20).insets).toEqual(['0px', '200px']);
        expect(startPinInsets([200, 40], 390, 21)).toEqual({
            insets: ['auto', 'auto'],
            width: '0px',
        });
    });
});

describe('watchStartPins', () => {
    // Fails if: the pins are measured in another order, the end cell is not counted, or the
    // properties outlive the watch.
    it('writes the insets on the box and takes them off again', () => {
        let report: (entries: unknown[]) => void = () => {};
        const seen: Element[] = [];
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(callback: (entries: unknown[]) => void) {
                    report = callback;
                }
                observe(el: Element) {
                    seen.push(el);
                }
                disconnect() {}
            },
        );
        const box = document.createElement('div');
        box.innerHTML =
            '<table><thead><tr><th data-pinned="start"></th><th></th><th data-pinned="start"></th>' +
            '<th data-pinned="end"></th></tr></thead></table>';
        Object.defineProperty(box, 'clientWidth', { value: 600 });
        const stop = watchStartPins(box);
        expect(seen).toHaveLength(4);
        const sizes = [600, 40, 160, 48];
        const entries = seen.map((target, i) => ({
            target,
            borderBoxSize: [{ inlineSize: sizes[i] }],
        }));
        report(entries);
        expect(box.style.getPropertyValue('--brix-table-pin-1')).toBe('40px');
        expect(box.style.getPropertyValue('--brix-table-pins')).toBe('200px');
        report([{ target: seen[3], borderBoxSize: [{ inlineSize: 201 }] }]);
        expect(box.style.getPropertyValue('--brix-table-pin-0')).toBe('auto');
        stop();
        expect(box.getAttribute('style') ?? '').toBe('');
    });
});
