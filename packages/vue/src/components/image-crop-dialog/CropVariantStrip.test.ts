import type { CropRatio, CropSelection, CropVariant } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CropVariantStrip from './CropVariantStrip.vue';

const WIDE: CropRatio = { name: 'wide', label: '16:9', value: 16 / 9 };
const SQUARE: CropRatio = { name: 'square', label: '1:1', value: 1 };
const TALL: CropRatio = { name: 'tall', label: '3:4', value: 3 / 4 };

const VARIANTS: CropVariant[] = [
    { name: 'hero', label: 'Hero', ratios: [WIDE] },
    { name: 'card', label: 'Card', ratios: [SQUARE, WIDE] },
    { name: 'avatar', label: 'Avatar', ratios: [SQUARE] },
    { name: 'poster', label: 'Poster', ratios: [TALL] },
];

const FULL = { x: 0, y: 0, width: 1, height: 1 };

function sel(ratio: string, over: Partial<CropSelection> = {}): CropSelection {
    return { ratio, rect: FULL, rotate: 0, flip: false, auto: false, ...over };
}

const SELECTIONS: Record<string, CropSelection> = {
    hero: sel('wide'),
    card: sel('wide', { auto: true }),
    avatar: sel('square'),
    poster: sel('tall', { auto: true }),
};

const LABELS = { variants: 'Variants', auto: 'automatisch' };

function render(over: Record<string, unknown> = {}) {
    return mount(CropVariantStrip, {
        props: {
            src: 'photo.jpg',
            variants: VARIANTS,
            selections: SELECTIONS,
            current: 'card',
            frameAspect: 2,
            rotate: 0,
            flip: false,
            labels: LABELS,
            ...over,
        },
        attachTo: document.body,
    });
}

describe('CropVariantStrip', () => {
    it('shows one tile per variant and marks the open one', () => {
        const strip = render();
        const tabs = strip.findAll('[role="tab"]');

        expect(strip.get('[role="tablist"]').attributes('aria-label')).toBe('Variants');
        expect(strip.text()).toContain('Variants');
        expect(tabs).toHaveLength(4);
        expect(tabs.map((t) => t.attributes('aria-selected'))).toEqual([
            'false',
            'true',
            'false',
            'false',
        ]);
        expect(tabs.map((t) => t.attributes('tabindex'))).toEqual(['-1', '0', '-1', '-1']);
        strip.unmount();
    });

    it('points every tile at the panel it controls, under the id it was given', () => {
        const tabIds = ['tab-a', 'tab-b', 'tab-c', 'tab-d'];
        const strip = render({ ariaControls: 'crop-stage-7', tabIds });
        const tabs = strip.findAll('[role="tab"]');

        for (const tab of tabs) {
            expect(tab.attributes('aria-controls')).toBe('crop-stage-7');
        }
        // The ids are the dialog's, in the order of the variants, because the panel names the
        // open tile back and the two ends have to agree.
        expect(tabs.map((tab) => tab.attributes('id'))).toEqual(tabIds);

        // Nothing is claimed when neither is given.
        const bare = render();
        for (const tab of bare.findAll('[role="tab"]')) {
            expect(tab.attributes('aria-controls')).toBeUndefined();
            expect(tab.attributes('id')).toBeUndefined();
        }
        strip.unmount();
        bare.unmount();
    });

    it('names every tile for a screen reader', () => {
        const strip = render();
        const names = strip.findAll('[role="tab"]').map((t) => t.attributes('aria-label'));

        // label, then the ratio in force (card is 16:9 although its first ratio is 1:1),
        // then the auto wording only where the selection is auto
        expect(names).toEqual([
            'Hero, 16:9',
            'Card, 16:9, automatisch',
            'Avatar, 1:1',
            'Poster, 3:4, automatisch',
        ]);
        strip.unmount();
    });

    it('truncates a label that is longer than its tile, and keeps the whole of it in the name', () => {
        // A label is consumer text: one unbreakable word wider than the column, which is what
        // painted 21px past the tile's border with nothing in the column truncating it.
        const long = 'Veranstaltungsbanner';
        const strip = render({
            variants: [{ name: 'hero', label: long, ratios: [WIDE] }],
            selections: { hero: sel('wide') },
            current: 'hero',
        });

        const label = strip.get('[data-testid="crop-variant-label"]');
        expect(label.text()).toBe(long);
        // `truncate` is the three declarations at once — hidden overflow, an ellipsis for the
        // cut, and no wrapping. `classes()` is the class list, so this is membership and not a
        // substring: a `truncate-x` would not answer for it.
        expect(label.classes()).toContain('truncate');
        // And the tile still says the whole thing, which is why hiding part of it costs a
        // screen-reader user nothing.
        expect(strip.get('[role="tab"]').attributes('aria-label')).toBe(`${long}, 16:9`);
        strip.unmount();
    });

    it('marks an auto variant as not yet framed', () => {
        const strip = render();
        const boxes = strip.findAll('[data-testid="crop-variant-preview"]');

        expect(boxes.map((b) => b.classes().includes('border-dashed'))).toEqual([
            false,
            true,
            false,
            true,
        ]);

        // At full strength, not `/70`. The alpha put the composited edge at 2.58 over the box's
        // own `--muted` in kingfisher light and 2.85 in the other two light modes, under the 3:1
        // a state-bearing graphic is held to; the component's header carries all six readings.
        // `classes()` is a token list, so this is equality and not a substring: restoring
        // `border-muted-foreground/70` makes the token absent and reddens the line.
        for (const box of [boxes[1]!, boxes[3]!]) {
            expect(box.classes()).toContain('border-muted-foreground');
        }
        strip.unmount();
    });

    it('says which variant was picked', async () => {
        const strip = render();

        await strip.findAll('[role="tab"]')[2]!.trigger('click');

        expect(strip.emitted('pick')).toEqual([['avatar']]);
        strip.unmount();
    });

    it('moves between tiles with the arrow keys, wrapping at both ends', async () => {
        const strip = render({ current: 'hero' });
        const tabs = strip.findAll('[role="tab"]');

        await tabs[0]!.trigger('keydown', { key: 'ArrowDown' }); // next
        await tabs[1]!.trigger('keydown', { key: 'ArrowUp' }); // previous
        await tabs[0]!.trigger('keydown', { key: 'ArrowUp' }); // wrap to last
        await tabs[3]!.trigger('keydown', { key: 'ArrowDown' }); // wrap to first
        await tabs[0]!.trigger('keydown', { key: 'Enter' }); // not an arrow

        expect(strip.emitted('pick')).toEqual([['card'], ['hero'], ['poster'], ['hero']]);
        strip.unmount();
    });

    it('moves focus to the tile it picked and leaves modified arrows alone', async () => {
        const strip = render({ current: 'hero' });
        const tabs = strip.findAll('[role="tab"]');
        (tabs[0]!.element as HTMLElement).focus();

        await tabs[0]!.trigger('keydown', { key: 'ArrowDown' });
        expect(document.activeElement).toBe(tabs[1]!.element);

        for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
            await tabs[0]!.trigger('keydown', { key: 'ArrowDown', [mod]: true });
        }
        expect(strip.emitted('pick')).toHaveLength(1);
        strip.unmount();
    });

    it('draws the preview from the rectangle: frame shape, scale and offset', () => {
        // frameAspect 2; the rect is a quarter wide and half tall -> crop aspect (0.25/0.5)*2 = 1
        const strip = render({
            current: 'hero',
            selections: {
                ...SELECTIONS,
                hero: sel('wide', { rect: { x: 0.5, y: 0.25, width: 0.25, height: 0.5 } }),
            },
        });
        const frame = strip.findAll('[data-testid="crop-variant-frame"]')[0]!;
        const img = frame.get('img');

        // square crop fitted into the 82x56 content box of the 84x58 preview -> 56x56
        expect(frame.attributes('style')).toContain('width: 56px');
        expect(frame.attributes('style')).toContain('height: 56px');
        // full displayed width = 56 / 0.25 = 224, height = 224 / 2 = 112
        expect(img.attributes('src')).toBe('photo.jpg');
        expect(img.attributes('style')).toContain('width: 224px');
        expect(img.attributes('style')).toContain('height: 112px');
        // offset -x*224 = -112, -y*112 = -28, on the displayed-frame box the image sits in
        const shown = frame.get('[data-testid="crop-variant-shown"]').attributes('style');
        expect(shown).toContain('left: -112px');
        expect(shown).toContain('top: -28px');
        expect(shown).toContain('width: 224px');
        expect(shown).toContain('height: 112px');
        strip.unmount();
    });

    it('gives each tile the frame of its own rectangle under one shared turn', () => {
        // rotate 90: displayed frame is portrait (frameAspect 0.5)
        const strip = render({
            current: 'hero',
            frameAspect: 0.5,
            rotate: 90,
            selections: {
                ...SELECTIONS,
                // aspect (1/1)*0.5 = 0.5  -> 28x56
                hero: sel('wide', { rect: FULL }),
                // aspect (1/0.25)*0.5 = 2 -> 82x41
                card: sel('wide', { rect: { x: 0, y: 0, width: 1, height: 0.25 } }),
            },
        });
        const frames = strip.findAll('[data-testid="crop-variant-frame"]');
        const style = (i: number) => frames[i]!.attributes('style')!;

        expect(style(0)).toContain('width: 28px');
        expect(style(0)).toContain('height: 56px');
        expect(style(1)).toContain('width: 82px');
        expect(style(1)).toContain('height: 41px');
        strip.unmount();
    });

    it('turns and mirrors every preview with the image, not with a selection', () => {
        const strip = render({
            current: 'hero',
            frameAspect: 0.5,
            rotate: 90,
            flip: true,
            // the selections' own rotate/flip are ignored
            selections: { ...SELECTIONS, hero: sel('wide', { rotate: 0, flip: false }) },
        });
        const imgs = strip.findAll('[data-testid="crop-variant-frame"] img');
        const style = imgs[0]!.attributes('style')!;

        // full-frame crop: aspect 0.5 -> 28x56 displayed; the landscape original is 56 wide, 28 high
        expect(style).toContain('width: 56px');
        expect(style).toContain('height: 28px');
        expect(style).toMatch(/scaleX\(-1\)\s*rotate\(90deg\)/);
        for (const img of imgs) {
            expect(img.attributes('style')).toMatch(/scaleX\(-1\)\s*rotate\(90deg\)/);
        }
        strip.unmount();
    });

    it('gives a framed and an auto tile the same preview box', () => {
        const strip = render();
        const boxes = strip.findAll('[data-testid="crop-variant-preview"]');

        // Both carry a 1px edge (transparent or dashed) and `box-border`, so the content box is
        // the same size either way. The width is an inline style rather than a `border` utility,
        // which makes it the same number the fit arithmetic subtracts; dropping the style reddens
        // this line, where a class token would have gone on passing.
        for (const box of boxes) expect(box.attributes('style')).toContain('border-width: 1px');
        expect(boxes[0]!.classes()).toContain('border-transparent');
        expect(boxes[1]!.classes()).toContain('border-dashed');
        strip.unmount();
    });

    it('does not claim a variant without a selection is framed', () => {
        const rest = { ...SELECTIONS };
        delete rest.avatar;
        const strip = render({ selections: rest });
        const tiles = strip.findAll('[role="tab"]');

        expect(tiles[2]!.find('svg').exists()).toBe(false);
        expect(tiles[2]!.find('[data-testid="crop-variant-frame"]').exists()).toBe(false);
        expect(tiles[0]!.find('svg').exists()).toBe(true);

        // Nor does it name a ratio. `ratioLabel` fell back to `ratios[0]`, which put the first
        // allowed ratio in the name of a variant nobody had framed; restoring that fallback puts
        // ', 1:1' back into this name and reddens the line.
        expect(tiles[2]!.attributes('aria-label')).toBe('Avatar');
        strip.unmount();
    });
});
