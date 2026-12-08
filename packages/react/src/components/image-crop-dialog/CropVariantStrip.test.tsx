import type { CropRatio, CropSelection, CropVariant } from '@noix-dev/brix-core';
import { StrictMode } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CropVariantStrip } from './CropVariantStrip';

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

function renderStrip(over: Record<string, unknown> = {}) {
    const onPick = vi.fn();
    const result = render(
        <CropVariantStrip
            src="photo.jpg"
            variants={VARIANTS}
            selections={SELECTIONS}
            current="card"
            frameAspect={2}
            rotate={0}
            flip={false}
            labels={LABELS}
            onPick={onPick}
            {...over}
        />,
    );
    const { container } = result;
    const tabs = [...container.querySelectorAll<HTMLElement>('[role="tab"]')];
    const all = (selector: string) => [...container.querySelectorAll<HTMLElement>(selector)];
    return { ...result, onPick, tabs, all };
}

const classesOf = (element: Element): string[] => element.className.split(/\s+/);
const styleOf = (element: Element): string => element.getAttribute('style') ?? '';

afterEach(cleanup);

describe('CropVariantStrip', () => {
    it('shows one tile per variant and marks the open one', () => {
        const { container, tabs } = renderStrip();

        expect(container.querySelector('[role="tablist"]')!.getAttribute('aria-label')).toBe(
            'Variants',
        );
        expect(container.textContent).toContain('Variants');
        expect(tabs).toHaveLength(4);
        expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual([
            'false',
            'true',
            'false',
            'false',
        ]);
        expect(tabs.map((t) => t.getAttribute('tabindex'))).toEqual(['-1', '0', '-1', '-1']);
    });

    it('points every tile at the panel it controls, under the id it was given', () => {
        const tabIds = ['tab-a', 'tab-b', 'tab-c', 'tab-d'];
        const { tabs } = renderStrip({ ariaControls: 'crop-stage-7', tabIds });

        for (const tab of tabs) {
            expect(tab.getAttribute('aria-controls')).toBe('crop-stage-7');
        }
        // The ids are the dialog's, in the order of the variants, because the panel names the
        // open tile back and the two ends have to agree.
        expect(tabs.map((tab) => tab.getAttribute('id'))).toEqual(tabIds);

        // Nothing is claimed when neither is given.
        const bare = renderStrip();
        for (const tab of bare.tabs) {
            expect(tab.getAttribute('aria-controls')).toBeNull();
            expect(tab.getAttribute('id')).toBeNull();
        }
    });

    it('names every tile for a screen reader', () => {
        const { tabs } = renderStrip();
        const names = tabs.map((t) => t.getAttribute('aria-label'));

        // label, then the ratio in force (card is 16:9 although its first ratio is 1:1),
        // then the auto wording only where the selection is auto
        expect(names).toEqual([
            'Hero, 16:9',
            'Card, 16:9, automatisch',
            'Avatar, 1:1',
            'Poster, 3:4, automatisch',
        ]);
    });

    it('truncates a label that is longer than its tile, and keeps the whole of it in the name', () => {
        // A label is consumer text: one unbreakable word wider than the column, which is what
        // painted 21px past the tile's border with nothing in the column truncating it.
        const long = 'Veranstaltungsbanner';
        const { container, tabs } = renderStrip({
            variants: [{ name: 'hero', label: long, ratios: [WIDE] }],
            selections: { hero: sel('wide') },
            current: 'hero',
        });

        const label = container.querySelector('[data-testid="crop-variant-label"]')!;
        expect(label.textContent?.trim()).toBe(long);
        // `truncate` is the three declarations at once — hidden overflow, an ellipsis for the
        // cut, and no wrapping. The class list is a token list, so this is membership and not a
        // substring: a `truncate-x` would not answer for it.
        expect(classesOf(label)).toContain('truncate');
        // And the tile still says the whole thing, which is why hiding part of it costs a
        // screen-reader user nothing.
        expect(tabs[0]!.getAttribute('aria-label')).toBe(`${long}, 16:9`);
    });

    it('marks an auto variant as not yet framed', () => {
        const { all } = renderStrip();
        const boxes = all('[data-testid="crop-variant-preview"]');

        expect(boxes.map((b) => classesOf(b).includes('border-dashed'))).toEqual([
            false,
            true,
            false,
            true,
        ]);

        // At full strength, not `/70`. The alpha put the composited edge at 2.58 over the box's
        // own `--muted` in kingfisher light and 2.85 in the other two light modes, under the 3:1
        // a state-bearing graphic is held to; the component's header carries all six readings.
        // The class list is a token list, so this is equality and not a substring: restoring
        // `border-muted-foreground/70` makes the token absent and reddens the line.
        for (const box of [boxes[1]!, boxes[3]!]) {
            expect(classesOf(box)).toContain('border-muted-foreground');
        }
    });

    it('says which variant was picked', () => {
        const { tabs, onPick } = renderStrip();

        fireEvent.click(tabs[2]!);

        expect(onPick.mock.calls).toEqual([['avatar']]);
    });

    it('moves between tiles with the arrow keys, wrapping at both ends', () => {
        const { tabs, onPick } = renderStrip({ current: 'hero' });

        fireEvent.keyDown(tabs[0]!, { key: 'ArrowDown' }); // next
        fireEvent.keyDown(tabs[1]!, { key: 'ArrowUp' }); // previous
        fireEvent.keyDown(tabs[0]!, { key: 'ArrowUp' }); // wrap to last
        fireEvent.keyDown(tabs[3]!, { key: 'ArrowDown' }); // wrap to first
        fireEvent.keyDown(tabs[0]!, { key: 'Enter' }); // not an arrow

        expect(onPick.mock.calls).toEqual([['card'], ['hero'], ['poster'], ['hero']]);
    });

    it('moves focus to the tile it picked and leaves modified arrows alone', () => {
        const { tabs, onPick } = renderStrip({ current: 'hero' });
        tabs[0]!.focus();

        fireEvent.keyDown(tabs[0]!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(tabs[1]);

        for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
            fireEvent.keyDown(tabs[0]!, { key: 'ArrowDown', [mod]: true });
        }
        expect(onPick).toHaveBeenCalledTimes(1);
    });

    it('draws the preview from the rectangle: frame shape, scale and offset', () => {
        // frameAspect 2; the rect is a quarter wide and half tall -> crop aspect (0.25/0.5)*2 = 1
        const { all } = renderStrip({
            current: 'hero',
            selections: {
                ...SELECTIONS,
                hero: sel('wide', { rect: { x: 0.5, y: 0.25, width: 0.25, height: 0.5 } }),
            },
        });
        const frame = all('[data-testid="crop-variant-frame"]')[0]!;
        const img = frame.querySelector('img')!;

        // square crop fitted into the 82x56 content box of the 84x58 preview -> 56x56
        expect(styleOf(frame)).toContain('width: 56px');
        expect(styleOf(frame)).toContain('height: 56px');
        // full displayed width = 56 / 0.25 = 224, height = 224 / 2 = 112
        expect(img.getAttribute('src')).toBe('photo.jpg');
        expect(styleOf(img)).toContain('width: 224px');
        expect(styleOf(img)).toContain('height: 112px');
        // offset -x*224 = -112, -y*112 = -28, on the displayed-frame box the image sits in
        const shown = styleOf(frame.querySelector('[data-testid="crop-variant-shown"]')!);
        expect(shown).toContain('left: -112px');
        expect(shown).toContain('top: -28px');
        expect(shown).toContain('width: 224px');
        expect(shown).toContain('height: 112px');
    });

    it('gives each tile the frame of its own rectangle under one shared turn', () => {
        // rotate 90: displayed frame is portrait (frameAspect 0.5)
        const { all } = renderStrip({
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
        const frames = all('[data-testid="crop-variant-frame"]');
        const style = (i: number) => styleOf(frames[i]!);

        expect(style(0)).toContain('width: 28px');
        expect(style(0)).toContain('height: 56px');
        expect(style(1)).toContain('width: 82px');
        expect(style(1)).toContain('height: 41px');
    });

    it('turns and mirrors every preview with the image, not with a selection', () => {
        const { all } = renderStrip({
            current: 'hero',
            frameAspect: 0.5,
            rotate: 90,
            flip: true,
            // the selections' own rotate/flip are ignored
            selections: { ...SELECTIONS, hero: sel('wide', { rotate: 0, flip: false }) },
        });
        const imgs = all('[data-testid="crop-variant-frame"] img');
        const style = styleOf(imgs[0]!);

        // full-frame crop: aspect 0.5 -> 28x56 displayed; the landscape original is 56 wide, 28 high
        expect(style).toContain('width: 56px');
        expect(style).toContain('height: 28px');
        expect(style).toMatch(/scaleX\(-1\)\s*rotate\(90deg\)/);
        for (const img of imgs) {
            expect(styleOf(img)).toMatch(/scaleX\(-1\)\s*rotate\(90deg\)/);
        }
    });

    it('gives a framed and an auto tile the same preview box', () => {
        const { all } = renderStrip();
        const boxes = all('[data-testid="crop-variant-preview"]');

        // Both carry a 1px edge (transparent or dashed) and `box-border`, so the content box is
        // the same size either way. The width is an inline style rather than a `border` utility,
        // which makes it the same number the fit arithmetic subtracts; dropping the style reddens
        // this line, where a class token would have gone on passing.
        for (const box of boxes) expect(styleOf(box)).toContain('border-width: 1px');
        expect(classesOf(boxes[0]!)).toContain('border-transparent');
        expect(classesOf(boxes[1]!)).toContain('border-dashed');
    });

    it('does not claim a variant without a selection is framed', () => {
        const rest = { ...SELECTIONS };
        delete rest.avatar;
        const { tabs } = renderStrip({ selections: rest });

        expect(tabs[2]!.querySelector('svg')).toBeNull();
        expect(tabs[2]!.querySelector('[data-testid="crop-variant-frame"]')).toBeNull();
        expect(tabs[0]!.querySelector('svg')).not.toBeNull();

        // Nor does it name a ratio. `ratioLabel` fell back to `ratios[0]`, which put the first
        // allowed ratio in the name of a variant nobody had framed; restoring that fallback puts
        // ', 1:1' back into this name and reddens the line.
        expect(tabs[2]!.getAttribute('aria-label')).toBe('Avatar');
    });

    // What the React package adds to every component: the Vue fallthrough lands on the strip's
    // root, so `className` and any other attribute go there.
    describe('attributes from the caller', () => {
        const strip = (container: HTMLElement) =>
            container.querySelector<HTMLElement>('[data-testid="crop-variant-strip"]')!;

        it('puts the consumer className on the strip and lets it win a conflict', () => {
            const { container } = renderStrip({ className: 'gap-4 px-1' });

            expect(classesOf(strip(container))).toEqual(expect.arrayContaining(['gap-4', 'px-1']));
            expect(classesOf(strip(container))).not.toContain('gap-2');
        });

        it('lands a data attribute on the strip', () => {
            const { container } = renderStrip({ 'data-shape-set': 'listing' });

            expect(strip(container).getAttribute('data-shape-set')).toBe('listing');
        });

        it('lets an undefined attribute erase nothing the strip writes', () => {
            const { container, tabs } = renderStrip({
                'data-testid': undefined,
                className: undefined,
            });

            expect(strip(container)).not.toBeNull();
            expect(classesOf(strip(container))).toContain('gap-2');
            expect(tabs).toHaveLength(4);
        });
    });

    it('renders the same strip under StrictMode', () => {
        const onPick = vi.fn();
        const { container } = render(
            <StrictMode>
                <CropVariantStrip
                    src="photo.jpg"
                    variants={VARIANTS}
                    selections={SELECTIONS}
                    current="hero"
                    frameAspect={2}
                    rotate={0}
                    flip={false}
                    labels={LABELS}
                    onPick={onPick}
                />
            </StrictMode>,
        );
        const tabs = [...container.querySelectorAll<HTMLElement>('[role="tab"]')];

        expect(tabs).toHaveLength(4);
        fireEvent.keyDown(tabs[0]!, { key: 'ArrowDown' });
        expect(onPick.mock.calls).toEqual([['card']]);
        expect(document.activeElement).toBe(tabs[1]);
    });
});
