import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bar as BarStub } from 'vue-chartjs';
import FamilyPage from '../components/FamilyPage.vue';
import { devView } from '../lib/devView';
import ChartView from './ChartView.vue';

/**
 * The chart page paints to canvases the contrast walk cannot read. What is pinned here is the
 * page's intent: it shows both charts, and it declares no open states, so the panel's canvas
 * line is the one thing that speaks for what the walk cannot see.
 */
enableAutoUnmount((hook) => afterEach(hook));

// jsdom cannot paint a canvas, so the charting wrapper is a bare `<canvas>`: what is under test
// is the page around it, and the panel counts that element exactly as it would a painted one.
vi.mock('vue-chartjs', () => ({
    Bar: { name: 'BarStub', props: ['data', 'options', 'plugins'], template: '<canvas />' },
    Line: { name: 'LineStub', props: ['data', 'options', 'plugins'], template: '<canvas />' },
    Scatter: {
        name: 'ScatterStub',
        props: ['data', 'options', 'plugins'],
        template: '<canvas />',
    },
}));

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
beforeEach(() => {
    for (const role of ROLES) document.documentElement.style.setProperty(role, '#336699');
    // The canvas line is in the contrast panel, and the panel is behind the dev view
    // (`lib/devView.ts`). Armed here, because what this file is about is what the walk can
    // and cannot see — the case below went red the hour that switch landed, which is the
    // coupling working.
    devView.value = true;
});
afterEach(() => {
    for (const role of ROLES) document.documentElement.style.removeProperty(role);
    devView.value = false;
});

describe('the chart page', () => {
    it('fills a box whose height is switched', async () => {
        const page = mount(ChartView, { attachTo: document.body });
        await flushPromises();
        const box = page.get('[data-demo="chart-fill-box"]');
        const chart = box.get('[data-slot="combo-chart"]');
        expect(chart.classes()).toEqual(expect.arrayContaining(['h-full', 'flex-col']));
        expect((box.element as HTMLElement).style.height).toBe('320px');
        const radio = page.findAll('[role="radio"]').find((radio) => radio.text() === '200px')!;
        await radio.trigger('click');
        expect((box.element as HTMLElement).style.height).toBe('200px');
        expect((chart.element as HTMLElement).style.minHeight).toBe('100px');
    });

    it('shows the bar charts and the line charts', async () => {
        const page = mount(ChartView, { attachTo: document.body });
        await flushPromises();

        const text = page.text();
        expect(text).toContain('Hours booked this week');
        expect(text).toContain('Jobs by stage');
        expect(text).toContain('Bikes in the workshop, today');
        expect(text).toContain('No data in this window');
        expect(text).toContain('Revenue by month');
        // One canvas per chart drawn: the bar charts' six (four on cards, one on the page ground,
        // one by the form field), the three combo charts (on a card, in a narrow tile, filling a box), seven
        // line charts and two scatter charts; the empty line chart draws none.
        expect(page.findAll('canvas')).toHaveLength(18);
    });

    it('names every bar chart', async () => {
        const page = mount(ChartView, { attachTo: document.body });
        await flushPromises();

        // The bar charts' canvases are the `Bar` stubs; a line chart names its plot instead, and
        // so does a stacked chart that reads by column.
        const bars = page
            .findAllComponents(BarStub)
            .filter(
                (bar) =>
                    bar.element.closest(
                        '[data-slot="stacked-bar-chart-plot"][role="img"], [data-slot="combo-chart-plot"]',
                    ) === null,
            );
        expect(bars).toHaveLength(5);
        for (const bar of bars) expect(bar.attributes('aria-label')).toBeTruthy();
        // Two images with one name cannot be told apart by ear.
        const names = bars.map((bar) => bar.attributes('aria-label'));
        expect(new Set(names).size).toBe(names.length);
    });

    it('reads the stacked chart by column', async () => {
        const page = mount(ChartView, { attachTo: document.body });
        await flushPromises();

        const plot = page.get('[data-slot="stacked-bar-chart-plot"][role="img"]');
        expect(plot.attributes('tabindex')).toBe('0');
        expect(plot.attributes('aria-label')).toBe('Jobs by stage');
    });

    it('reads the combo chart by month, with December incomplete', async () => {
        const page = mount(ChartView, { attachTo: document.body });
        await flushPromises();

        const plot = page.get('[data-slot="combo-chart-plot"]');
        expect(plot.attributes('tabindex')).toBe('0');
        expect(plot.attributes('aria-label')).toBe('Revenue by month');
        const description = page.get(`[id="${plot.attributes('aria-describedby')}"]`).text();
        expect(description).toContain('Dec (incomplete): Repairs');
        expect(page.get('[data-slot="combo-chart-key"]').text()).toBe('Incomplete');
    });

    it('declares no open states, so the canvas line speaks for it', async () => {
        const page = mount(ChartView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('openStates') ?? []).toEqual([]);
        expect(page.find('[data-slot="contrast-canvas"]').text()).toContain('18 canvases');
    });
    it('draws the range band scenes, one with the back bay hidden', async () => {
        const page = mount(ChartView, { attachTo: document.body });
        await flushPromises();
        const named = (label: string) =>
            page.element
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
