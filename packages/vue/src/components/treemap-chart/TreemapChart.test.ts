import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import TreemapChart from './TreemapChart.vue';
import type { ShareNode } from './shareNode';
import {
    TREEMAP_NAME,
    TREEMAP_OTHER,
    TREEMAP_STEP_FILL,
    TREEMAP_TRAIL_LINK,
    TREEMAP_WORDS,
} from './treemapChartClasses';

const STOCK: ShareNode = {
    id: 'stock',
    label: 'Stock',
    children: [
        {
            id: 'drivetrain',
            label: 'Drivetrain',
            children: [
                { id: 'chains', label: 'Chains', value: 620 },
                { id: 'cassettes', label: 'Cassettes', value: 540 },
                { id: 'chainrings', label: 'Chainrings', value: 310 },
            ],
        },
        {
            id: 'brakes',
            label: 'Brakes',
            children: [
                { id: 'pads', label: 'Pads', value: 420 },
                { id: 'rotors', label: 'Rotors', value: 380 },
            ],
        },
        { id: 'wheels', label: 'Wheels', value: 920 },
        { id: 'electrics', label: 'Electrics', value: 820 },
        { id: 'tools', label: 'Tools', value: 260 },
        { id: 'bells', label: 'Bells', value: 40 },
        { id: 'grips', label: 'Grips', value: 70 },
    ],
};

const draw = (props: Record<string, unknown> = {}) =>
    mount(TreemapChart, {
        props: {
            root: STOCK,
            label: 'Stock value',
            locale: 'en',
            width: 480,
            height: 270,
            ...props,
        },
        attachTo: document.body,
    });

const tilesOf = (wrapper: ReturnType<typeof draw>) =>
    wrapper.findAll('[data-slot="treemap-chart-tile"]');
const press = async (target: Element, key: string, init: KeyboardEventInit = {}) => {
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
    );
    await nextTick();
    await nextTick();
};

afterEach(() => {
    document.body.innerHTML = '';
});

describe('TreemapChart', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', async () => {
        const wrapper = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        await wrapper.get('[data-slot="treemap-chart-tiles"]').trigger('pointerdown');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        await wrapper.findAll('[data-slot="treemap-chart-tile"]')[0]!.trigger('focus');
        expect(wrapper.find('[data-slot="treemap-chart-focus"]').exists()).toBe(true);
        wrapper.unmount();
    });

    it('draws the level largest first, Other last and hatched inside its ring', () => {
        const wrapper = draw();
        const tiles = tilesOf(wrapper);
        expect(tiles.map((tile) => tile.attributes('aria-label')!.split(':')[0])).toEqual([
            'Drivetrain',
            'Wheels',
            'Electrics',
            'Brakes',
            'Tools',
            'Other',
        ]);
        expect(tiles[5]!.attributes('data-other')).toBe('');
        expect(tiles[5]!.attributes('style')).toMatch(/url\(#.+-hatch\)/);
        expect(wrapper.get('[data-slot="treemap-chart-other-ring"]').classes()).toEqual(
            TREEMAP_OTHER.split(' '),
        );
        expect(wrapper.findAll('[data-slot="treemap-chart-edge"]')).toHaveLength(5);
        expect(wrapper.get('[data-slot="treemap-chart-name"]').classes()).toEqual(
            expect.arrayContaining(TREEMAP_NAME.split(' ')),
        );
    });

    it('names each tile with its value, share, place and what it holds', () => {
        const wrapper = draw();
        const tiles = tilesOf(wrapper);
        expect(tiles[0]!.attributes('aria-label')).toBe(
            'Drivetrain: 1,470, 33.6%, 1 of 6, Inside: 3',
        );
        expect(tiles[5]!.attributes('aria-label')).toBe(
            'Other: 110, 2.5%, 6 of 6. Includes Bells, Grips',
        );
        expect(wrapper.get('[data-slot="treemap-chart-summary"]').text()).toBe(
            'Parts: 6, in all: 4,380',
        );
        expect(wrapper.get('[data-slot="treemap-chart"]').attributes('aria-describedby')).toBe(
            wrapper.get('[data-slot="treemap-chart-summary"]').attributes('id'),
        );
    });

    it('is one tab stop, and walks the tiles with the arrows, Home and End, clamping', async () => {
        const wrapper = draw();
        const tiles = tilesOf(wrapper);
        expect(tiles.map((tile) => tile.attributes('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        (tiles[0]!.element as SVGElement).focus();
        await nextTick();
        await press(tiles[0]!.element, 'ArrowUp');
        expect(document.activeElement).toBe(tiles[0]!.element);
        await press(tiles[0]!.element, 'ArrowDown');
        expect(document.activeElement).toBe(tilesOf(wrapper)[1]!.element);
        expect(wrapper.get('[data-slot="treemap-chart-status"]').text()).toMatch(/^Wheels: 920/);
        await press(document.activeElement!, 'End');
        expect(document.activeElement).toBe(tilesOf(wrapper)[5]!.element);
        await press(document.activeElement!, 'Home');
        expect(document.activeElement).toBe(tilesOf(wrapper)[0]!.element);
        expect(wrapper.find('[data-slot="treemap-chart-focus"]').exists()).toBe(true);
        expect(wrapper.get('[data-slot="treemap-chart-focus"]').classes()).toEqual(
            expect.arrayContaining(CHART_MARK_FOCUS.split(' ')),
        );
    });

    it('goes into a branch with ArrowRight, focusing its first child, and up with ArrowLeft', async () => {
        const wrapper = draw();
        (tilesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'ArrowRight');
        expect(wrapper.emitted('update:path')).toEqual([[['drivetrain']]]);
        expect(
            tilesOf(wrapper).map((tile) => tile.attributes('aria-label')!.split(':')[0]),
        ).toEqual(['Chains', 'Cassettes', 'Chainrings']);
        expect(document.activeElement).toBe(tilesOf(wrapper)[0]!.element);
        expect(wrapper.get('[data-slot="treemap-chart-status"]').text()).toMatch(
            /^Drivetrain\. Chains/,
        );
        const crumbs = wrapper.findAll('[data-slot="treemap-chart-crumb"]');
        expect(crumbs.map((crumb) => crumb.text())).toEqual(['Stock', 'Drivetrain']);
        expect(wrapper.get('[data-slot="treemap-chart-trail"]').attributes('aria-label')).toBe(
            'Levels',
        );
        await press(document.activeElement!, 'ArrowLeft');
        expect(wrapper.emitted('update:path')!.at(-1)).toEqual([[]]);
        expect(document.activeElement).toBe(tilesOf(wrapper)[0]!.element);
        expect(wrapper.get('[data-slot="treemap-chart-status"]').text()).toMatch(
            /^Up a level\. Drivetrain/,
        );
        await press(document.activeElement!, 'ArrowLeft');
        expect(wrapper.emitted('update:path')).toHaveLength(2);
    });

    it('never goes into a branch on a held key, and does nothing at a leaf', async () => {
        const wrapper = draw();
        (tilesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'ArrowRight', { repeat: true });
        expect(wrapper.emitted('update:path')).toBeUndefined();
        await press(document.activeElement!, 'ArrowDown');
        const event = new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
            cancelable: true,
        });
        document.activeElement!.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        expect(wrapper.emitted('update:path')).toBeUndefined();
    });

    it('turns the arrows round right to left', async () => {
        const wrapper = draw();
        (wrapper.get('[data-slot="treemap-chart-tiles"]').element as SVGElement).style.direction =
            'rtl';
        const tile = tilesOf(wrapper)[0]!;
        (tile.element as SVGElement).focus();
        await nextTick();
        await press(tile.element, 'ArrowLeft');
        expect(wrapper.emitted('update:path')).toEqual([[['drivetrain']]]);
    });

    it('goes into a branch on a click and Enter, and presses a leaf where listened for', async () => {
        const onTilePress = vi.fn();
        const wrapper = draw({ onTilePress });
        await tilesOf(wrapper)[0]!.trigger('click');
        expect(wrapper.emitted('update:path')).toEqual([[['drivetrain']]]);
        await tilesOf(wrapper)[0]!.trigger('click');
        expect(onTilePress).toHaveBeenCalledWith(STOCK.children![0]!.children![0], []);
        (tilesOf(wrapper)[1]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'Enter');
        expect(onTilePress).toHaveBeenLastCalledWith(STOCK.children![0]!.children![1], []);
        await press(document.activeElement!, 'Enter', { repeat: true });
        expect(onTilePress).toHaveBeenCalledTimes(2);
    });

    it('leaves Enter on a leaf to the page where no press is listened for', async () => {
        const wrapper = draw();
        (tilesOf(wrapper)[1]!.element as SVGElement).focus();
        await nextTick();
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        document.activeElement!.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
    });

    it('leads back up the trail, focusing the tile it left', async () => {
        const wrapper = draw({ path: ['drivetrain'] });
        const link = wrapper.get('[data-slot="treemap-chart-crumb"] button');
        expect(link.classes()).toEqual(TREEMAP_TRAIL_LINK.split(' '));
        await link.trigger('click');
        expect(wrapper.emitted('update:path')).toEqual([[[]]]);
        await wrapper.setProps({ path: [] });
        await nextTick();
        expect(document.activeElement).toBe(tilesOf(wrapper)[0]!.element);
        expect(wrapper.find('[data-slot="treemap-chart-trail"]').exists()).toBe(false);
    });

    it('follows a controlled path only as far as it names branches', () => {
        const wrapper = draw({ path: ['brakes', 'pads'] });
        expect(tilesOf(wrapper)).toHaveLength(2);
        expect(wrapper.findAll('[data-slot="treemap-chart-crumb"]').map((c) => c.text())).toEqual([
            'Stock',
            'Brakes',
        ]);
    });

    it('jumps by type-ahead over the names', async () => {
        const wrapper = draw();
        (tilesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 't');
        expect(document.activeElement).toBe(tilesOf(wrapper)[4]!.element);
    });

    it('lets the held tile go with Escape and keeps the ring', async () => {
        const wrapper = draw();
        (tilesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        expect(wrapper.find('[data-slot="treemap-chart-readout"]').exists()).toBe(true);
        await press(document.activeElement!, 'Escape');
        expect(wrapper.find('[data-slot="treemap-chart-readout"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="treemap-chart-focus"]').exists()).toBe(true);
    });

    it('drills by a click on a focused tile, focusing its first child and saying the level', async () => {
        const wrapper = draw();
        (tilesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await tilesOf(wrapper)[0]!.trigger('click');
        await nextTick();
        expect(wrapper.emitted('update:path')).toEqual([[['drivetrain']]]);
        expect(document.activeElement).toBe(tilesOf(wrapper)[0]!.element);
        expect(wrapper.get('[data-slot="treemap-chart-status"]').text()).toMatch(
            /^Drivetrain\. Chains/,
        );
    });

    it('drops a request the caller never draws, and steals no focus later', async () => {
        let report = () => {};
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(callback: () => void) {
                    report = callback;
                }
                observe() {}
                disconnect() {}
            },
        );
        const wrapper = draw({ path: [] });
        const status = () => wrapper.get('[data-slot="treemap-chart-status"]').text();
        (tilesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'ArrowRight');
        expect(wrapper.emitted('update:path')).toEqual([[['drivetrain']]]);
        // The caller declines the write: a resize and new data move nothing and say nothing.
        const plot = wrapper.get('[data-slot="treemap-chart-plot"]').element as HTMLElement;
        Object.defineProperty(plot, 'clientWidth', { value: 320, configurable: true });
        report();
        await nextTick();
        await wrapper.setProps({ root: { ...STOCK } });
        await nextTick();
        expect(tilesOf(wrapper)).toHaveLength(6);
        expect(status()).toBe('');
        // The user moves on to another control; the caller's late write takes nothing from it.
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.focus();
        await wrapper.setProps({ path: ['drivetrain'] });
        await nextTick();
        expect(document.activeElement).toBe(outside);
        expect(status()).toBe('');
        vi.unstubAllGlobals();
    });

    it('drops a waiting request on the next key, wherever it is pressed', async () => {
        const wrapper = draw({ path: [] });
        (tilesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'ArrowRight');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
        await wrapper.setProps({ path: ['drivetrain'] });
        await nextTick();
        expect(wrapper.get('[data-slot="treemap-chart-status"]').text()).toBe('');
    });

    it('keeps its place and its words when the data is refreshed with nothing asked', async () => {
        const wrapper = draw();
        (tilesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'ArrowDown');
        const at = document.activeElement;
        const said = wrapper.get('[data-slot="treemap-chart-status"]').text();
        await wrapper.setProps({ root: { ...STOCK } });
        await nextTick();
        expect(document.activeElement).toBe(at);
        expect(wrapper.get('[data-slot="treemap-chart-status"]').text()).toBe(said);
    });

    it('lays its words out left to right, and leaves the marks the page direction', () => {
        expect(TREEMAP_WORDS.split(' ')).toContain('[direction:ltr]');
        const wrapper = draw();
        const words = wrapper.findAll('text');
        expect(words.length).toBeGreaterThan(0);
        for (const word of words) expect(word.classes()).toContain('[direction:ltr]');
        expect(wrapper.get('[data-slot="treemap-chart-tiles"]').classes()).not.toContain(
            '[direction:ltr]',
        );
    });

    it('wraps type-ahead round the names, and keeps Space inside a running prefix', async () => {
        const onTilePress = vi.fn();
        const wrapper = draw({ onTilePress });
        (tilesOf(wrapper)[4]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'w');
        expect(document.activeElement).toBe(tilesOf(wrapper)[1]!.element);
        const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
        document.activeElement!.dispatchEvent(space);
        expect(space.defaultPrevented).toBe(true);
        expect(onTilePress).not.toHaveBeenCalled();
    });

    it('hides the Escape that lets a tile go from a dialog around the chart, and no other', async () => {
        const wrapper = draw();
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (!event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        const tile = tilesOf(wrapper)[0]!;
        (tile.element as SVGElement).focus();
        await nextTick();
        await tile.trigger('keydown', { key: 'Escape' });
        expect(heard).toEqual([]);
        expect(wrapper.find('[data-slot="treemap-chart-readout"]').exists()).toBe(false);
        await tile.trigger('keyup', { key: 'Escape' });
        await tile.trigger('keydown', { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', dialog, true);
    });

    it('draws the scale by value with no words and no edge', () => {
        const wrapper = draw({ colourBy: 'value' });
        const tiles = tilesOf(wrapper);
        expect(tiles[0]!.classes()).toContain(TREEMAP_STEP_FILL[4]);
        expect(wrapper.findAll('[data-slot="treemap-chart-edge"]')).toHaveLength(0);
        expect(wrapper.findAll('[data-slot="treemap-chart-name"]')).toHaveLength(0);
    });

    it('draws no words on a tile too small for them', () => {
        const wrapper = draw({ width: 120, height: 60 });
        expect(wrapper.findAll('[data-slot="treemap-chart-name"]').length).toBeLessThan(
            tilesOf(wrapper).length,
        );
    });

    it('holds the shown level in a table, and draws it with the Chart and Table choice', async () => {
        const wrapper = draw({ table: 'toggle' });
        expect(wrapper.findAll('tbody tr')).toHaveLength(6);
        expect(wrapper.get('caption').text()).toBe('Stock value: the data');
        await wrapper
            .get('[data-slot="treemap-chart-head"] [role="radio"]:last-child')
            .trigger('click');
        expect(wrapper.find('[data-slot="treemap-chart-plot"]').exists()).toBe(false);
    });

    it('measures the plot once it is drawn after loading, and lays out at its width', async () => {
        const observed: Element[] = [];
        let report = () => {};
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(callback: () => void) {
                    report = callback;
                }
                observe(element: Element) {
                    observed.push(element);
                }
                disconnect() {}
            },
        );
        const wrapper = draw({ loading: true });
        await wrapper.setProps({ loading: false });
        await nextTick();
        const plot = wrapper.get('[data-slot="treemap-chart-plot"]').element as HTMLElement;
        expect(observed).toContain(plot);
        Object.defineProperty(plot, 'clientWidth', { value: 320, configurable: true });
        report();
        await nextTick();
        expect(wrapper.get('svg').attributes('viewBox')).toBe('0 0 320 270');
        vi.unstubAllGlobals();
    });

    it('draws the loading, error and empty states', async () => {
        const onRetry = vi.fn();
        const loading = draw({ loading: true });
        expect(loading.get('[data-slot="treemap-chart"]').attributes('aria-busy')).toBe('true');
        expect(loading.text()).toContain('Loading the chart');
        const failed = draw({ error: 'The stock could not be read', onRetry });
        await failed.get('[data-slot="treemap-chart-error"] button').trigger('click');
        expect(onRetry).toHaveBeenCalledOnce();
        const empty = draw({ root: { id: 'r', label: 'R', children: [] } });
        expect(empty.text()).toContain('No data');
    });

    it('keeps the level the parent last gave once it stops giving a path', async () => {
        const wrapper = draw({ path: ['brakes', 'pads'] });
        expect(tilesOf(wrapper)).toHaveLength(2);
        await wrapper.setProps({ path: undefined });
        expect(tilesOf(wrapper)).toHaveLength(2);
    });

    it('keeps the level given, not one asked for and declined, on release', async () => {
        const wrapper = draw({ path: [] });
        (tilesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'Enter');
        expect(wrapper.emitted('update:path')).toEqual([[['drivetrain']]]);
        await wrapper.setProps({ path: undefined });
        expect(tilesOf(wrapper)).toHaveLength(6);
    });
});
