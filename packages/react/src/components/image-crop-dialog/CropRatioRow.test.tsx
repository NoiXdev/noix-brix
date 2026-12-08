import type { CropRatio } from '@noix-dev/brix-core';
import { formatLabel } from '@noix-dev/brix-core';
import { StrictMode } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CropRatioRow } from './CropRatioRow';

const WIDE: CropRatio = { name: 'wide', label: '16:9', value: 16 / 9 };
const SQUARE: CropRatio = { name: 'square', label: '1:1', value: 1 };
const TALL: CropRatio = { name: 'tall', label: '3:4', value: 3 / 4 };
const LABELS = { aspectRatio: 'Aspect ratio', only: 'Only {ratio}', free: 'Free' };

function renderRow(ratios: CropRatio[], current: string, extra: Record<string, unknown> = {}) {
    const onPick = vi.fn();
    const result = render(
        <CropRatioRow
            ratios={ratios}
            current={current}
            labels={LABELS}
            onPick={onPick}
            {...extra}
        />,
    );
    const root = result.container.querySelector<HTMLElement>('[data-testid="crop-ratio-row"]');
    const radios = [...result.container.querySelectorAll<HTMLElement>('[role="radio"]')];
    return { ...result, onPick, root, radios };
}

const classesOf = (element: Element): string[] => element.className.split(/\s+/);

afterEach(cleanup);

describe('CropRatioRow', () => {
    it('offers every allowed ratio and marks the one in force', () => {
        const { root } = renderRow([WIDE, SQUARE], 'square');
        expect(root!.textContent).toContain('Aspect ratio');

        const group = root!.querySelector('[role="radiogroup"]')!;
        const radios = [...group.querySelectorAll('[role="radio"]')];
        expect(radios.map((r) => r.textContent?.trim())).toEqual(['16:9', '1:1']);
        expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true']);
    });

    it('states a single allowed ratio instead of offering it', () => {
        const { root } = renderRow([WIDE], 'wide');

        expect(root!.querySelector('[role="radio"]')).toBeNull();
        expect(root!.querySelector('[role="radiogroup"]')).toBeNull();
        expect(root!.textContent).toContain(formatLabel('Only {ratio}', { ratio: '16:9' }));
        expect(root!.textContent).toContain('Only 16:9');
    });

    /**
     * A ratio is 12px semibold, which WCAG counts as normal text and holds to 4.5. The ink that
     * fails here is `--muted-foreground`: on the track's `--muted` it measures 4.35 in kingfisher
     * light, which is the figure this family records for a GRAPHIC at 3:1. `--foreground` on the
     * same track measures 12.18 to 18.16 over the six theme and mode pairs, resolved from the
     * computed colours; the docblock in the component carries all six. jsdom paints nothing, so
     * what this holds is the ink the row names — putting `text-muted-foreground` back on an
     * unselected button reddens it.
     */
    it('inks an unselected ratio in the foreground role, not in the muted one', () => {
        const { container, radios } = renderRow([WIDE, SQUARE, TALL], 'square');
        const unselected = radios.filter((r) => r.getAttribute('aria-checked') === 'false');

        expect(unselected).toHaveLength(2);
        for (const radio of unselected) {
            expect(classesOf(radio)).toContain('text-foreground');
            expect(classesOf(radio)).not.toContain('text-muted-foreground');
        }
        // The track the ink is read against, and the selected button, both unchanged: the
        // selected one measures 9.34 in that same pairing and was never the problem.
        expect(classesOf(container.querySelector('[role="radiogroup"]')!)).toContain('bg-muted');
        const selected = radios.find((r) => r.getAttribute('aria-checked') === 'true')!;
        expect(classesOf(selected)).toEqual(
            expect.arrayContaining(['bg-primary', 'text-primary-foreground']),
        );
    });

    it('says which ratio was picked', () => {
        const { radios, onPick } = renderRow([WIDE, SQUARE], 'wide');

        fireEvent.click(radios[1]!);

        expect(onPick.mock.calls).toEqual([['square']]);
    });

    it('keeps one tab stop: only the ratio in force is tabbable', () => {
        const { radios } = renderRow([WIDE, SQUARE], 'square');
        expect(radios.map((r) => r.getAttribute('tabindex'))).toEqual(['-1', '0']);
    });

    it('moves the choice with the arrow keys, forward and back, and wraps at both ends', () => {
        const { radios, onPick } = renderRow([WIDE, SQUARE, TALL], 'wide');

        fireEvent.keyDown(radios[0]!, { key: 'ArrowRight' }); // forward
        fireEvent.keyDown(radios[1]!, { key: 'ArrowDown' }); // forward
        fireEvent.keyDown(radios[1]!, { key: 'ArrowUp' }); // back
        fireEvent.keyDown(radios[1]!, { key: 'ArrowLeft' }); // back
        fireEvent.keyDown(radios[2]!, { key: 'ArrowRight' }); // forward wrap
        fireEvent.keyDown(radios[0]!, { key: 'ArrowLeft' }); // back wrap
        fireEvent.keyDown(radios[0]!, { key: 'Enter' }); // not an arrow

        expect(onPick.mock.calls).toEqual([
            ['square'],
            ['tall'],
            ['wide'],
            ['wide'],
            ['wide'],
            ['tall'],
        ]);
    });

    it('states that a variant with no allowed ratios is free', () => {
        const { container, root } = renderRow([], '');

        // The row renders at all -- it used to be left out entirely for this variant, which took
        // 12px out of the dialog every time somebody opened it -- and it says which constraint is
        // in force rather than standing empty. Giving the row a ratio again reddens both lines.
        expect(root).not.toBeNull();
        expect(
            container.querySelector('[data-testid="crop-ratio-chip"]')!.textContent?.trim(),
        ).toBe('Free');
        expect(container.querySelector('[role="radiogroup"]')).toBeNull();
    });

    it('moves focus to the ratio it picked', () => {
        const { radios } = renderRow([WIDE, SQUARE, TALL], 'wide');
        radios[0]!.focus();

        fireEvent.keyDown(radios[0]!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(radios[1]);

        fireEvent.keyDown(radios[1]!, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(radios[0]);
    });

    it('leaves modified arrow keys to the browser', () => {
        const { radios, onPick } = renderRow([WIDE, SQUARE, TALL], 'wide');

        for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
            const event = new KeyboardEvent('keydown', {
                key: 'ArrowLeft',
                [mod]: true,
                bubbles: true,
                cancelable: true,
            });
            radios[0]!.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }

        expect(onPick).not.toHaveBeenCalled();
    });

    // What the React package adds to every component: the Vue fallthrough lands on the row's
    // root, so `className` and any other attribute go there.
    describe('attributes from the caller', () => {
        it('puts the consumer className on the row and lets it win a conflict', () => {
            const { root } = renderRow([WIDE, SQUARE], 'wide', { className: 'pb-0 mt-2' });

            expect(classesOf(root!)).toEqual(expect.arrayContaining(['pb-0', 'mt-2']));
            expect(classesOf(root!)).not.toContain('pb-3');
        });

        it('lands a data attribute on the row', () => {
            const { root } = renderRow([WIDE, SQUARE], 'wide', { 'data-shape': 'detail' });

            expect(root!.getAttribute('data-shape')).toBe('detail');
        });

        it('lets an undefined attribute erase nothing the row writes', () => {
            const { root, radios } = renderRow([WIDE, SQUARE], 'wide', {
                'data-testid': undefined,
                className: undefined,
            });

            expect(root).not.toBeNull();
            expect(classesOf(root!)).toContain('pb-3');
            expect(radios).toHaveLength(2);
        });
    });

    it('renders the same row under StrictMode', () => {
        const onPick = vi.fn();
        const { container } = render(
            <StrictMode>
                <CropRatioRow
                    ratios={[WIDE, SQUARE]}
                    current="wide"
                    labels={LABELS}
                    onPick={onPick}
                />
            </StrictMode>,
        );
        const radios = [...container.querySelectorAll<HTMLElement>('[role="radio"]')];

        expect(radios).toHaveLength(2);
        fireEvent.keyDown(radios[0]!, { key: 'ArrowRight' });
        expect(onPick.mock.calls).toEqual([['square']]);
        expect(document.activeElement).toBe(radios[1]);
    });
});
