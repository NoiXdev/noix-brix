import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

/**
 * The chart page paints to canvases the contrast walk cannot read. What is pinned here is the
 * page's intent: it shows both charts, and it declares no open states, so the panel's canvas
 * line is the one thing that speaks for what the walk cannot see.
 */

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { current: OpenState[] | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

// The canvas line is in the contrast panel, and the panel is behind the dev view.
vi.mock('../lib/devView', () => ({ devViewOn: vi.fn(() => true) }));

// jsdom paints nothing, so the walk's readers answer at once: what is under test is the page
// around the canvases, and the panel counts a canvas whatever is painted on it.
vi.mock('../../../playground/src/lib/measureContrast', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../playground/src/lib/measureContrast')>()),
    readContrast: vi.fn(() => null),
    settleDelay: vi.fn(() => 0),
    stillSettling: vi.fn(() => false),
    whyUnread: vi.fn(() => 'no-ground' as const),
}));

import { ChartView } from './ChartView';

const ROLES = [
    '--background',
    '--foreground',
    '--card',
    '--primary',
    '--border',
    '--muted-foreground',
    '--ring',
    '--series-1',
    '--series-2',
    '--series-3',
    '--series-4',
    '--series-5',
    '--warning',
    '--warning-on-wash',
    '--success',
];

installDomShims();
// The charts are the real ones, drawing with the real library: jsdom has no 2D context, so the
// canvas is given one that accepts every call and paints nothing.
const getContext = HTMLCanvasElement.prototype.getContext;
beforeEach(() => {
    for (const role of ROLES) document.documentElement.style.setProperty(role, '#336699');
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
        const own: Record<string, unknown> = { canvas: this, measureText: () => ({ width: 0 }) };
        return new Proxy(own, {
            get: (target, key: string) => (key in target ? target[key] : () => undefined),
        });
    } as unknown as typeof HTMLCanvasElement.prototype.getContext;
});
afterEach(() => {
    cleanup();
    HTMLCanvasElement.prototype.getContext = getContext;
    for (const role of ROLES) document.documentElement.style.removeProperty(role);
    declared.current = undefined;
});

describe('the chart page', () => {
    it('fills a box whose height is switched', () => {
        const { container } = render(<ChartView />);
        const box = container.querySelector<HTMLElement>('[data-demo="chart-fill-box"]')!;
        const chart = box.querySelector<HTMLElement>('[data-slot="combo-chart"]')!;
        expect(chart.className.split(' ')).toEqual(expect.arrayContaining(['h-full', 'flex-col']));
        expect(box.style.height).toBe('320px');
        const radios = [...container.querySelectorAll<HTMLElement>('[role="radio"]')];
        fireEvent.click(radios.find((radio) => radio.textContent === '200px')!);
        expect(box.style.height).toBe('200px');
        expect(chart.style.minHeight).toBe('100px');
    });

    it('shows the bar charts and the line charts', () => {
        const { container } = render(<ChartView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Hours booked this week');
        expect(text).toContain('Jobs by stage');
        expect(text).toContain('Bikes in the workshop, today');
        expect(text).toContain('No data in this window');
        expect(text).toContain('Revenue by month');
        // One canvas per chart drawn: the bar charts' six (four on cards, one on the page ground,
        // one by the form field), the three combo charts (on a card, in a narrow tile, filling a box), seven
        // line charts and two scatter charts; the empty line chart draws none.
        expect(container.querySelectorAll('canvas')).toHaveLength(18);
    });

    it('renders its blocks in the Vue page order', () => {
        const { container } = render(<ChartView />);
        const text = container.textContent ?? '';
        const at = [
            'One series',
            'Five series, stacked',
            'Bars and a line, the month not over yet',
            'Upright bars, one tone each',
            'Parts sold, in euros',
            'Line chart',
            'An area under one series',
            'A range band',
            'Past five series',
            'Scatter chart',
            'Bubbles',
            'Live',
            'Filling its box',
            'No data',
            'On a ground that is not the card',
            'Beside a form field',
            'Usage',
        ].map((title) => text.indexOf(title));

        expect(at.every((index) => index >= 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
    });

    it('names every bar chart', () => {
        const { container } = render(<ChartView />);

        // A line chart names its plot, not its canvas, and so does a stacked chart that reads by
        // column: every other canvas is a bar chart's.
        const bars = [...container.querySelectorAll('canvas')].filter(
            (canvas) =>
                canvas.closest('[data-slot="line-chart"]') === null &&
                canvas.closest('[data-slot="scatter-chart"]') === null &&
                canvas.closest('[data-slot="stacked-bar-chart-plot"][role="img"]') === null &&
                canvas.closest('[data-slot="combo-chart"]') === null,
        );
        expect(bars).toHaveLength(5);
        for (const bar of bars) expect(bar.getAttribute('aria-label')).toBeTruthy();
        // Two images with one name cannot be told apart by ear.
        const names = bars.map((bar) => bar.getAttribute('aria-label'));
        expect(new Set(names).size).toBe(names.length);
    });

    it('reads the stacked chart by column', () => {
        const { container } = render(<ChartView />);

        const plot = container.querySelector('[data-slot="stacked-bar-chart-plot"][role="img"]');
        expect(plot?.getAttribute('tabindex')).toBe('0');
        expect(plot?.getAttribute('aria-label')).toBe('Jobs by stage');
    });

    it('reads the combo chart by month, with December incomplete', () => {
        const { container } = render(<ChartView />);

        const plot = container.querySelector('[data-slot="combo-chart-plot"]')!;
        expect(plot.getAttribute('tabindex')).toBe('0');
        expect(plot.getAttribute('aria-label')).toBe('Revenue by month');
        const description = document.getElementById(plot.getAttribute('aria-describedby')!)!;
        expect(description.textContent).toContain('Dec (incomplete): Repairs');
        expect(container.querySelector('[data-slot="combo-chart-key"]')?.textContent).toBe(
            'Incomplete',
        );
    });

    it('declares no open states, so the canvas line speaks for it', async () => {
        render(<ChartView />);

        expect(declared.current ?? []).toEqual([]);
        await waitFor(() =>
            expect(document.querySelector('[data-slot="contrast-canvas"]')?.textContent).toContain(
                '18 canvases',
            ),
        );
    });
    it('draws the range band scenes, one with the back bay hidden', () => {
        const { container } = render(<ChartView />);
        const named = (label: string) =>
            container
                .querySelector(`[data-slot="line-chart-plot"][aria-label="${label}"]`)!
                .closest('[data-slot="line-chart"]')!;
        const bays = named('Bay temperature');
        expect(bays.querySelectorAll('[data-slot="line-chart-series-range"]')).toHaveLength(2);
        const hidden = named('Bay temperature, the back bay hidden');
        expect(hidden.querySelector('[data-series="back"]')?.getAttribute('aria-pressed')).toBe(
            'false',
        );
        expect(hidden.querySelectorAll('[data-slot="line-chart-series-range"]')).toHaveLength(1);
        const front = named('Front bay temperature');
        expect(front.querySelector('.sr-only')?.textContent).toContain(
            'a range is shown for Front bay',
        );
    });
});
