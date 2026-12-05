import type { CropRatio } from '@noix-dev/brix-core';
import { formatLabel } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CropRatioRow from './CropRatioRow.vue';

const WIDE: CropRatio = { name: 'wide', label: '16:9', value: 16 / 9 };
const SQUARE: CropRatio = { name: 'square', label: '1:1', value: 1 };
const TALL: CropRatio = { name: 'tall', label: '3:4', value: 3 / 4 };
const LABELS = { aspectRatio: 'Aspect ratio', only: 'Only {ratio}', free: 'Free' };

function render(ratios: CropRatio[], current: string) {
    return mount(CropRatioRow, {
        props: { ratios, current, labels: LABELS },
    });
}

describe('CropRatioRow', () => {
    it('offers every allowed ratio and marks the one in force', () => {
        const row = render([WIDE, SQUARE], 'square');
        const root = row.get('[data-testid="crop-ratio-row"]');
        expect(root.text()).toContain('Aspect ratio');

        const group = root.get('[role="radiogroup"]');
        const radios = group.findAll('[role="radio"]');
        expect(radios.map((r) => r.text())).toEqual(['16:9', '1:1']);
        expect(radios.map((r) => r.attributes('aria-checked'))).toEqual(['false', 'true']);
    });

    it('states a single allowed ratio instead of offering it', () => {
        const row = render([WIDE], 'wide');
        const root = row.get('[data-testid="crop-ratio-row"]');

        expect(root.find('[role="radio"]').exists()).toBe(false);
        expect(root.find('[role="radiogroup"]').exists()).toBe(false);
        expect(root.text()).toContain(formatLabel('Only {ratio}', { ratio: '16:9' }));
        expect(root.text()).toContain('Only 16:9');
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
        const row = render([WIDE, SQUARE, TALL], 'square');
        const radios = row.findAll('[role="radio"]');
        const unselected = radios.filter((r) => r.attributes('aria-checked') === 'false');

        expect(unselected).toHaveLength(2);
        for (const radio of unselected) {
            expect(radio.classes()).toContain('text-foreground');
            expect(radio.classes()).not.toContain('text-muted-foreground');
        }
        // The track the ink is read against, and the selected button, both unchanged: the
        // selected one measures 9.34 in that same pairing and was never the problem.
        expect(row.get('[role="radiogroup"]').classes()).toContain('bg-muted');
        const selected = radios.find((r) => r.attributes('aria-checked') === 'true')!;
        expect(selected.classes()).toEqual(
            expect.arrayContaining(['bg-primary', 'text-primary-foreground']),
        );
    });

    it('says which ratio was picked', async () => {
        const row = render([WIDE, SQUARE], 'wide');
        const radios = row.findAll('[role="radio"]');

        await radios[1]!.trigger('click');

        expect(row.emitted('pick')).toEqual([['square']]);
    });

    it('keeps one tab stop: only the ratio in force is tabbable', () => {
        const row = render([WIDE, SQUARE], 'square');
        const radios = row.findAll('[role="radio"]');
        expect(radios.map((r) => r.attributes('tabindex'))).toEqual(['-1', '0']);
    });

    it('moves the choice with the arrow keys, forward and back, and wraps at both ends', async () => {
        const row = render([WIDE, SQUARE, TALL], 'wide');
        const radios = row.findAll('[role="radio"]');

        await radios[0]!.trigger('keydown', { key: 'ArrowRight' }); // forward
        await radios[1]!.trigger('keydown', { key: 'ArrowDown' }); // forward
        await radios[1]!.trigger('keydown', { key: 'ArrowUp' }); // back
        await radios[1]!.trigger('keydown', { key: 'ArrowLeft' }); // back
        await radios[2]!.trigger('keydown', { key: 'ArrowRight' }); // forward wrap
        await radios[0]!.trigger('keydown', { key: 'ArrowLeft' }); // back wrap
        await radios[0]!.trigger('keydown', { key: 'Enter' }); // not an arrow

        expect(row.emitted('pick')).toEqual([
            ['square'],
            ['tall'],
            ['wide'],
            ['wide'],
            ['wide'],
            ['tall'],
        ]);
    });

    it('states that a variant with no allowed ratios is free', () => {
        const row = render([], '');

        // The row renders at all -- it used to be left out entirely for this variant, which took
        // 12px out of the dialog every time somebody opened it -- and it says which constraint is
        // in force rather than standing empty. Giving the row a ratio again reddens both lines.
        expect(row.find('[data-testid="crop-ratio-row"]').exists()).toBe(true);
        expect(row.get('[data-testid="crop-ratio-chip"]').text()).toBe('Free');
        expect(row.find('[role="radiogroup"]').exists()).toBe(false);
        row.unmount();
    });

    it('moves focus to the ratio it picked', async () => {
        const row = mount(CropRatioRow, {
            props: { ratios: [WIDE, SQUARE, TALL], current: 'wide', labels: LABELS },
            attachTo: document.body,
        });
        const radios = row.findAll('[role="radio"]');
        (radios[0]!.element as HTMLElement).focus();

        await radios[0]!.trigger('keydown', { key: 'ArrowRight' });
        expect(document.activeElement).toBe(radios[1]!.element);

        await radios[1]!.trigger('keydown', { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(radios[0]!.element);

        row.unmount();
    });

    it('leaves modified arrow keys to the browser', async () => {
        const row = render([WIDE, SQUARE, TALL], 'wide');
        const radios = row.findAll('[role="radio"]');

        for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
            await radios[0]!.trigger('keydown', { key: 'ArrowLeft', [mod]: true });
        }

        expect(row.emitted('pick')).toBeUndefined();
    });
});
