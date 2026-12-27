import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import { TreemapChart } from './TreemapChart';
import type { TreemapChartProps } from './TreemapChart';
import type { ShareNode } from './shareNode';
import {
    TREEMAP_NAME,
    TREEMAP_OTHER,
    TREEMAP_STEP_FILL,
    TREEMAP_TRAIL_LINK,
    TREEMAP_WORDS,
} from './treemapChartClasses';

afterEach(cleanup);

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

const draw = (props: Partial<TreemapChartProps> = {}): HTMLElement =>
    render(
        <TreemapChart
            root={STOCK}
            label="Stock value"
            locale="en"
            width={480}
            height={270}
            {...props}
        />,
    ).container;

const all = (root: ParentNode, slot: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: ParentNode, slot: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (!found) throw new Error(`no ${slot}`);
    return found;
};
const tiles = (root: ParentNode) => all(root, 'treemap-chart-tile');
const names = (root: ParentNode) =>
    tiles(root).map((tile) => tile.getAttribute('aria-label')!.split(':')[0]);
const key = (key: string, init: Record<string, unknown> = {}) =>
    fireEvent.keyDown(document.activeElement!, { key, ...init });

describe('TreemapChart', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', () => {
        const root = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        fireEvent.pointerDown(one(root, 'treemap-chart-tiles'));
        fireEvent.keyDown(document.body, { key: 'Tab' });
        act(() => all(root, 'treemap-chart-tile')[0]!.focus());
        expect(root.querySelector('[data-slot="treemap-chart-focus"]')).not.toBeNull();
    });

    it('draws the level largest first, Other last and hatched inside its ring', () => {
        const root = draw();
        expect(names(root)).toEqual([
            'Drivetrain',
            'Wheels',
            'Electrics',
            'Brakes',
            'Tools',
            'Other',
        ]);
        expect(tiles(root)[5]!.getAttribute('data-other')).toBe('');
        expect(tiles(root)[5]!.getAttribute('style')).toMatch(/url\(#.+-hatch\)/);
        expect(one(root, 'treemap-chart-other-ring').getAttribute('class')).toBe(TREEMAP_OTHER);
        expect(all(root, 'treemap-chart-edge')).toHaveLength(5);
        expect(one(root, 'treemap-chart-name').getAttribute('class')).toContain(TREEMAP_NAME);
    });

    it('names each tile with its value, share, place and what it holds', () => {
        const root = draw();
        expect(tiles(root)[0]!.getAttribute('aria-label')).toBe(
            'Drivetrain: 1,470, 33.6%, 1 of 6, Inside: 3',
        );
        expect(tiles(root)[5]!.getAttribute('aria-label')).toBe(
            'Other: 110, 2.5%, 6 of 6. Includes Bells, Grips',
        );
        expect(one(root, 'treemap-chart-summary').textContent).toBe('Parts: 6, in all: 4,380');
    });

    it('is one tab stop, and walks the tiles with the arrows, Home and End, clamping', () => {
        const root = draw();
        expect(tiles(root).map((tile) => tile.getAttribute('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        act(() => tiles(root)[0]!.focus());
        key('ArrowUp');
        expect(document.activeElement).toBe(tiles(root)[0]);
        key('ArrowDown');
        expect(document.activeElement).toBe(tiles(root)[1]);
        expect(one(root, 'treemap-chart-status').textContent).toMatch(/^Wheels: 920/);
        key('End');
        expect(document.activeElement).toBe(tiles(root)[5]);
        key('Home');
        expect(document.activeElement).toBe(tiles(root)[0]);
        expect(one(root, 'treemap-chart-focus').getAttribute('class')).toContain(CHART_MARK_FOCUS);
    });

    it('goes into a branch with ArrowRight, focusing its first child, and up with ArrowLeft', () => {
        const onPathChange = vi.fn();
        const root = draw({ onPathChange });
        act(() => tiles(root)[0]!.focus());
        key('ArrowRight');
        expect(onPathChange).toHaveBeenLastCalledWith(['drivetrain']);
        expect(names(root)).toEqual(['Chains', 'Cassettes', 'Chainrings']);
        expect(document.activeElement).toBe(tiles(root)[0]);
        expect(one(root, 'treemap-chart-status').textContent).toMatch(/^Drivetrain\. Chains/);
        expect(all(root, 'treemap-chart-crumb').map((crumb) => crumb.textContent)).toEqual([
            'Stock',
            'Drivetrain',
        ]);
        expect(one(root, 'treemap-chart-trail').getAttribute('aria-label')).toBe('Levels');
        key('ArrowLeft');
        expect(onPathChange).toHaveBeenLastCalledWith([]);
        expect(document.activeElement).toBe(tiles(root)[0]);
        expect(one(root, 'treemap-chart-status').textContent).toMatch(/^Up a level\. Drivetrain/);
        key('ArrowLeft');
        expect(onPathChange).toHaveBeenCalledTimes(2);
    });

    it('never goes into a branch on a held key, and keeps the key at a leaf', () => {
        const onPathChange = vi.fn();
        const root = draw({ onPathChange });
        act(() => tiles(root)[0]!.focus());
        key('ArrowRight', { repeat: true });
        key('ArrowDown');
        expect(key('ArrowRight')).toBe(false);
        expect(onPathChange).not.toHaveBeenCalled();
    });

    it('turns the arrows round right to left', () => {
        const onPathChange = vi.fn();
        const root = draw({ onPathChange });
        one(root, 'treemap-chart-tiles').style.direction = 'rtl';
        act(() => tiles(root)[0]!.focus());
        key('ArrowLeft');
        expect(onPathChange).toHaveBeenCalledWith(['drivetrain']);
    });

    it('goes into a branch on a click and Enter, and presses a leaf where given', () => {
        const onTilePress = vi.fn();
        const root = draw({ onTilePress });
        fireEvent.click(tiles(root)[0]!);
        fireEvent.click(tiles(root)[0]!);
        expect(onTilePress).toHaveBeenCalledWith(STOCK.children![0]!.children![0], []);
        act(() => tiles(root)[1]!.focus());
        key('Enter');
        expect(onTilePress).toHaveBeenLastCalledWith(STOCK.children![0]!.children![1], []);
        key('Enter', { repeat: true });
        expect(onTilePress).toHaveBeenCalledTimes(2);
    });

    it('leaves Enter on a leaf to the page where no press is given', () => {
        const root = draw();
        act(() => tiles(root)[1]!.focus());
        expect(key('Enter')).toBe(true);
    });

    it('leads back up the trail under a controlled path, focusing the tile it left', () => {
        function Host() {
            const [path, setPath] = useState<string[]>(['drivetrain']);
            return (
                <TreemapChart
                    root={STOCK}
                    label="Stock"
                    locale="en"
                    path={path}
                    onPathChange={setPath}
                />
            );
        }
        const root = render(<Host />).container;
        const link = root.querySelector('[data-slot="treemap-chart-crumb"] button')!;
        expect(link.getAttribute('class')).toBe(TREEMAP_TRAIL_LINK);
        fireEvent.click(link);
        expect(document.activeElement).toBe(tiles(root)[0]);
        expect(root.querySelector('[data-slot="treemap-chart-trail"]')).toBeNull();
    });

    it('follows a path only as far as it names branches', () => {
        const root = draw({ defaultPath: ['brakes', 'pads'] });
        expect(tiles(root)).toHaveLength(2);
        expect(all(root, 'treemap-chart-crumb').map((crumb) => crumb.textContent)).toEqual([
            'Stock',
            'Brakes',
        ]);
    });

    it('jumps by type-ahead over the names', () => {
        const root = draw();
        act(() => tiles(root)[0]!.focus());
        key('t');
        expect(document.activeElement).toBe(tiles(root)[4]);
    });

    it('lets the held tile go with Escape and keeps the ring', () => {
        const root = draw();
        act(() => tiles(root)[0]!.focus());
        expect(root.querySelector('[data-slot="treemap-chart-readout"]')).not.toBeNull();
        key('Escape');
        expect(root.querySelector('[data-slot="treemap-chart-readout"]')).toBeNull();
        expect(root.querySelector('[data-slot="treemap-chart-focus"]')).not.toBeNull();
    });

    it('drills by a click on a focused tile, focusing its first child and saying the level', () => {
        const root = draw();
        act(() => tiles(root)[0]!.focus());
        fireEvent.click(tiles(root)[0]!);
        expect(names(root)).toEqual(['Chains', 'Cassettes', 'Chainrings']);
        expect(document.activeElement).toBe(tiles(root)[0]);
        expect(one(root, 'treemap-chart-status').textContent).toMatch(/^Drivetrain\. Chains/);
    });

    it('drops a request the caller never draws, and steals no focus later', () => {
        const props = { root: STOCK, label: 'Stock', locale: 'en', width: 480, height: 270 };
        const { container, rerender } = render(<TreemapChart {...props} path={[]} />);
        const status = () => one(container, 'treemap-chart-status').textContent;
        act(() => tiles(container)[0]!.focus());
        key('ArrowRight');
        // The caller declines the write: new data moves nothing and says nothing.
        rerender(
            <TreemapChart
                {...props}
                root={{ ...STOCK, children: STOCK.children!.slice(1) }}
                path={[]}
            />,
        );
        expect(tiles(container)).toHaveLength(6);
        expect(status()).toBe('');
        // The user moves on to another control; the caller's late write takes nothing from it.
        const outside = document.createElement('button');
        document.body.append(outside);
        act(() => outside.focus());
        rerender(<TreemapChart {...props} path={['drivetrain']} />);
        expect(document.activeElement).toBe(outside);
        expect(status()).toBe('');
        outside.remove();
    });

    it('drops a waiting request on the next key, wherever it is pressed', () => {
        const props = { root: STOCK, label: 'Stock', locale: 'en', width: 480, height: 270 };
        const { container, rerender } = render(<TreemapChart {...props} path={[]} />);
        act(() => tiles(container)[0]!.focus());
        key('ArrowRight');
        fireEvent.keyDown(document.body, { key: 'a' });
        rerender(<TreemapChart {...props} path={['drivetrain']} />);
        expect(one(container, 'treemap-chart-status').textContent).toBe('');
    });

    it('keeps its place and its words when the data is refreshed with nothing asked', () => {
        const props = { label: 'Stock', locale: 'en', width: 480, height: 270 };
        const { container, rerender } = render(<TreemapChart {...props} root={STOCK} />);
        act(() => tiles(container)[0]!.focus());
        key('ArrowDown');
        const at = document.activeElement;
        const said = one(container, 'treemap-chart-status').textContent;
        rerender(<TreemapChart {...props} root={{ ...STOCK }} />);
        expect(document.activeElement).toBe(at);
        expect(one(container, 'treemap-chart-status').textContent).toBe(said);
    });

    it('lays its words out left to right, and leaves the marks the page direction', () => {
        expect(TREEMAP_WORDS.split(' ')).toContain('[direction:ltr]');
        const root = draw();
        const words = [...root.querySelectorAll('text')];
        expect(words.length).toBeGreaterThan(0);
        for (const word of words) expect(word.getAttribute('class')).toContain('[direction:ltr]');
        expect(one(root, 'treemap-chart-tiles').getAttribute('class') ?? '').not.toContain(
            '[direction:ltr]',
        );
    });

    it('wraps type-ahead round the names, and keeps Space inside a running prefix', () => {
        const onTilePress = vi.fn();
        const root = draw({ onTilePress });
        act(() => tiles(root)[4]!.focus());
        key('w');
        expect(document.activeElement).toBe(tiles(root)[1]);
        expect(key(' ')).toBe(false);
        expect(onTilePress).not.toHaveBeenCalled();
    });

    it('hides the Escape that lets a tile go from a dialog around the chart, and no other', () => {
        const root = draw();
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (!event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        act(() => tiles(root)[0]!.focus());
        key('Escape');
        expect(heard).toEqual([]);
        expect(root.querySelector('[data-slot="treemap-chart-readout"]')).toBeNull();
        fireEvent.keyUp(document.activeElement!, { key: 'Escape' });
        key('Escape');
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', dialog, true);
    });

    it('draws the scale by value with no words and no edge', () => {
        const root = draw({ colourBy: 'value' });
        expect(tiles(root)[0]!.getAttribute('class')).toContain(TREEMAP_STEP_FILL[4]);
        expect(all(root, 'treemap-chart-edge')).toHaveLength(0);
        expect(all(root, 'treemap-chart-name')).toHaveLength(0);
    });

    it('holds the shown level in a table, and draws it with the Chart and Table choice', () => {
        const root = draw({ table: 'toggle' });
        expect(root.querySelectorAll('tbody tr')).toHaveLength(6);
        expect(root.querySelector('caption')!.textContent).toBe('Stock value: the data');
        fireEvent.click(
            root.querySelectorAll('[data-slot="treemap-chart-head"] [role="radio"]')[1]!,
        );
        expect(root.querySelector('[data-slot="treemap-chart-plot"]')).toBeNull();
    });

    it('measures the plot once it is drawn after loading, and lays out at its width', () => {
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
        const props = { root: STOCK, label: 'Stock', locale: 'en', height: 270 };
        const { container, rerender } = render(<TreemapChart {...props} loading />);
        rerender(<TreemapChart {...props} />);
        const plot = one(container, 'treemap-chart-plot');
        expect(observed).toContain(plot);
        Object.defineProperty(plot, 'clientWidth', { value: 320, configurable: true });
        act(() => report());
        expect(container.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 320 270');
        vi.unstubAllGlobals();
    });

    it('draws the loading, error and empty states', () => {
        const onRetry = vi.fn();
        expect(draw({ loading: true }).textContent).toContain('Loading the chart');
        const failed = draw({ error: 'The stock could not be read', onRetry });
        fireEvent.click(failed.querySelector('[data-slot="treemap-chart-error"] button')!);
        expect(onRetry).toHaveBeenCalledOnce();
        expect(draw({ root: { id: 'r', label: 'R', children: [] } }).textContent).toContain(
            'No data',
        );
    });

    it('keeps the level the parent last gave once it stops giving a path', () => {
        const props = { root: STOCK, label: 'Stock', locale: 'en', width: 480, height: 270 };
        const { container, rerender } = render(
            <TreemapChart {...props} path={['brakes', 'pads']} />,
        );
        expect(tiles(container)).toHaveLength(2);
        rerender(<TreemapChart {...props} />);
        expect(tiles(container)).toHaveLength(2);
    });

    it('keeps the level given, not one asked for and declined, on release', () => {
        const props = { root: STOCK, label: 'Stock', locale: 'en', width: 480, height: 270 };
        const { container, rerender } = render(<TreemapChart {...props} path={[]} />);
        act(() => tiles(container)[0]!.focus());
        key('Enter');
        rerender(<TreemapChart {...props} />);
        expect(tiles(container)).toHaveLength(6);
    });
});
