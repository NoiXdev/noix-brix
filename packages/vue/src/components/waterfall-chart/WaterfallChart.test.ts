import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import WaterfallChart from './WaterfallChart.vue';
import type { WaterfallStep } from './props';
import {
    WATERFALL_FALL,
    WATERFALL_LINK,
    WATERFALL_RISE,
    WATERFALL_TOTAL,
    WATERFALL_VALUE,
    WATERFALL_VALUE_TOTAL,
} from './waterfallClasses';

const BILL: WaterfallStep[] = [
    { id: 'labour', label: 'Labour', value: 180 },
    { id: 'parts', label: 'Parts', value: 95 },
    { id: 'discount', label: 'Loyalty discount', value: -30 },
    { id: 'subtotal', label: 'Subtotal', value: 0, kind: 'total' },
    { id: 'deposit', label: 'Deposit paid', value: -50 },
    { id: 'due', label: 'Due on pick-up', kind: 'total' },
];

const draw = (props: Record<string, unknown> = {}) =>
    mount(WaterfallChart, {
        props: { steps: BILL, label: 'Bill for job 2417', locale: 'en', ...props },
        attachTo: document.body,
    });

const stepsOf = (wrapper: ReturnType<typeof draw>) =>
    wrapper.findAll('[data-slot="waterfall-chart-step"]');

describe('WaterfallChart', () => {
    it('draws a rise in success, a fall in destructive and a total in the foreground', () => {
        const wrapper = draw();
        const bars = wrapper.findAll('[data-slot="waterfall-chart-bar"]');
        expect(bars.map((bar) => bar.attributes('data-kind'))).toEqual([
            'rise',
            'rise',
            'fall',
            'total',
            'fall',
            'total',
        ]);
        expect(bars[0]!.classes()).toEqual(WATERFALL_RISE.split(' '));
        expect(bars[2]!.classes()).toEqual(WATERFALL_FALL.split(' '));
        expect(bars[3]!.classes()).toEqual(WATERFALL_TOTAL.split(' '));
        const links = wrapper.findAll('[data-slot="waterfall-chart-link"]');
        expect(links).toHaveLength(5);
        expect(links[0]!.classes()).toEqual(WATERFALL_LINK.split(' '));
        wrapper.unmount();
    });

    it('prints every change with its sign and glyph, and a total in bold', () => {
        const wrapper = draw();
        const values = wrapper.findAll('[data-slot="waterfall-chart-value"]');
        expect(values.map((value) => value.text())).toEqual([
            '▲ +180',
            '▲ +95',
            '▼ −30',
            '245',
            '▼ −50',
            '195',
        ]);
        expect(values[0]!.classes()).toEqual(WATERFALL_VALUE.split(' '));
        expect(values[3]!.classes()).toEqual(
            [...WATERFALL_VALUE.split(' '), ...WATERFALL_VALUE_TOTAL.split(' ')].filter(
                (name) => name !== 'fill-muted-foreground',
            ),
        );
        wrapper.unmount();
    });

    it('hangs a change from the level before and anchors a total at zero', () => {
        const wrapper = draw();
        const bars = wrapper.findAll('[data-slot="waterfall-chart-bar"]');
        const box = (at: number) => {
            const bar = bars[at]!;
            const y = Number(bar.attributes('y'));
            return { top: y, bottom: y + Number(bar.attributes('height')) };
        };
        expect(box(1).bottom).toBeCloseTo(box(0).top, 0);
        expect(box(2).top).toBeCloseTo(box(1).top, 0);
        expect(box(3).bottom).toBeCloseTo(box(0).bottom, 0);
        wrapper.unmount();
    });

    it('names each step, summarises the chart and holds the figures in a table', () => {
        const wrapper = draw();
        expect(stepsOf(wrapper)[2]!.attributes('aria-label')).toBe(
            'Loyalty discount: − 30, running total 245, 3 of 6',
        );
        expect(stepsOf(wrapper)[3]!.attributes('aria-label')).toBe('Subtotal: total 245, 4 of 6');
        expect(wrapper.get('[data-slot="waterfall-chart-summary"]').text()).toBe(
            'Steps: 6, ending at 195.',
        );
        const rows = wrapper
            .findAll('tbody tr')
            .map((row) => row.findAll('td').map((cell) => cell.text()));
        expect(rows[2]).toEqual(['Loyalty discount', '− 30', '245']);
        expect(rows[3]).toEqual(['Subtotal', 'Total', '245']);
        expect(wrapper.get('[data-slot="waterfall-chart-legend"]').text()).toBe(
            'AddsTakes offTotal',
        );
        wrapper.unmount();
    });

    it('is one tab stop whose ArrowLeft and ArrowRight move in the reading direction and clamp', async () => {
        const wrapper = draw();
        expect(stepsOf(wrapper).map((step) => step.attributes('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        await stepsOf(wrapper)[0]!.trigger('focus');
        const list = wrapper.get('[data-slot="waterfall-chart-steps"]');
        const status = wrapper.get('[data-slot="waterfall-chart-status"]');
        await list.trigger('keydown', { key: 'ArrowDown' });
        expect(status.text()).toBe('');
        await list.trigger('keydown', { key: 'ArrowRight' });
        await wrapper.vm.$nextTick();
        expect(document.activeElement).toBe(stepsOf(wrapper)[1]!.element);
        expect(status.text()).toMatch(/^Parts: \+ 95/);
        await list.trigger('keydown', { key: 'End' });
        await list.trigger('keydown', { key: 'ArrowRight' });
        expect(status.text()).toMatch(/^Due on pick-up/);
        await list.trigger('keydown', { key: 'Home' });
        await list.trigger('keydown', { key: 'ArrowLeft' });
        expect(status.text()).toMatch(/^Labour/);
        wrapper.unmount();
    });

    it('cuts a long name on a phone row short with an ellipsis, and names it whole everywhere else', async () => {
        const measure = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function () {
            return { ...measure.call(this), width: 360 } as DOMRect;
        };
        try {
            const steps = [
                { ...BILL[0]!, label: 'E-bike service with battery check' },
                ...BILL.slice(1),
            ];
            const wrapper = draw({ steps });
            await wrapper.vm.$nextTick();
            const drawn = wrapper.findAll('svg text').map((text) => text.text());
            const cut = drawn.find((text) => text.startsWith('E-bike'))!;
            expect(cut.endsWith('\u2026')).toBe(true);
            expect(drawn).not.toContain('E-bike service with battery check');
            expect(stepsOf(wrapper)[0]!.attributes('aria-label')).toContain(
                'E-bike service with battery check',
            );
            expect(wrapper.get('table').text()).toContain('E-bike service with battery check');
            await stepsOf(wrapper)[0]!.trigger('focus');
            expect(wrapper.get('[data-slot="waterfall-chart-readout"]').text()).toContain(
                'E-bike service with battery check',
            );
            wrapper.unmount();
        } finally {
            Element.prototype.getBoundingClientRect = measure;
        }
    });

    it("moves with ArrowDown along a phone's rows, as the box plot's rows do", async () => {
        const measure = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function () {
            return { ...measure.call(this), width: 360 } as DOMRect;
        };
        try {
            const wrapper = draw();
            await wrapper.vm.$nextTick();
            await stepsOf(wrapper)[0]!.trigger('focus');
            const list = wrapper.get('[data-slot="waterfall-chart-steps"]');
            const status = wrapper.get('[data-slot="waterfall-chart-status"]');
            await list.trigger('keydown', { key: 'ArrowRight' });
            expect(status.text()).toBe('');
            await list.trigger('keydown', { key: 'ArrowDown' });
            expect(status.text()).toMatch(/^Parts/);
            await list.trigger('keydown', { key: 'ArrowUp' });
            expect(status.text()).toMatch(/^Labour/);
            // The last row's readout opens over it, from the inline start, inside the phone.
            await list.trigger('keydown', { key: 'End' });
            const readout = wrapper.get('[data-slot="waterfall-chart-readout"]')
                .element as HTMLElement;
            expect(readout.style.left).toBe('0px');
            expect(readout.style.bottom).toMatch(/^calc\(/);
            wrapper.unmount();
        } finally {
            Element.prototype.getBoundingClientRect = measure;
        }
    });

    it('goes on with ArrowLeft on a right-to-left page, the drawing itself left to right', async () => {
        const page = document.body.appendChild(document.createElement('div'));
        page.setAttribute('dir', 'rtl');
        const wrapper = mount(WaterfallChart, {
            props: { steps: BILL, label: 'Bill for job 2417', locale: 'en' },
            attachTo: page,
        });
        await wrapper.vm.$nextTick();
        expect(wrapper.get('svg').attributes('direction')).toBe('ltr');
        await stepsOf(wrapper)[0]!.trigger('focus');
        const list = wrapper.get('[data-slot="waterfall-chart-steps"]');
        const status = wrapper.get('[data-slot="waterfall-chart-status"]');
        await list.trigger('keydown', { key: 'ArrowLeft' });
        expect(status.text()).toMatch(/^Parts/);
        await list.trigger('keydown', { key: 'ArrowRight' });
        expect(status.text()).toMatch(/^Labour/);
        wrapper.unmount();
        page.remove();
    });

    it('hides the Escape that lets a step go from a dialog round it; the next one is its', async () => {
        const wrapper = draw();
        const heard: string[] = [];
        const listen = (event: KeyboardEvent) => heard.push(event.key);
        document.addEventListener('keydown', listen);
        await stepsOf(wrapper)[0]!.trigger('focus');
        const list = wrapper.get('[data-slot="waterfall-chart-steps"]');
        await list.trigger('keydown', { key: 'ArrowRight' });
        await stepsOf(wrapper)[1]!.trigger('focus');
        heard.length = 0;
        await list.trigger('keydown', { key: 'Escape', bubbles: true });
        expect(heard).toEqual([]);
        await list.trigger('keydown', { key: 'Escape', bubbles: true });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', listen);
        wrapper.unmount();
    });

    it('writes a negative total and tick with the minus sign', () => {
        const wrapper = draw({
            steps: [
                { id: 'refund', label: 'Refund', value: -50 },
                { id: 'due', label: 'Due', value: 0, kind: 'total' },
            ],
        });
        const cells = wrapper.findAll('tbody tr').at(-1)!.findAll('td');
        expect(cells.at(-1)!.text()).toBe('\u221250');
        expect(wrapper.text()).not.toMatch(/-\d/);
        wrapper.unmount();
    });

    it('reads the held step out with its change and running total, and Escape lets it go', async () => {
        const wrapper = draw();
        const list = wrapper.get('[data-slot="waterfall-chart-steps"]');
        await stepsOf(wrapper)[0]!.trigger('focus');
        await list.trigger('keydown', { key: 'ArrowRight' });
        await list.trigger('keydown', { key: 'ArrowRight' });
        await stepsOf(wrapper)[2]!.trigger('focus');
        const ring = wrapper.get('[data-slot="waterfall-chart-focus"]');
        expect(ring.classes()).toEqual([...CHART_MARK_FOCUS.split(' '), 'print:hidden']);
        expect(ring.attributes('rx')).toBe('4.5');
        expect(wrapper.get('[data-slot="waterfall-chart-readout"]').text()).toBe(
            'Loyalty discountChange− 30Running total245',
        );
        // Each figure is isolated left to right, so a signed amount and its unit keep their order.
        expect(
            wrapper
                .get('[data-slot="waterfall-chart-readout"]')
                .findAll('[dir="ltr"]')
                .map((figure) => figure.text()),
        ).toHaveLength(2);
        await list.trigger('keydown', { key: 'End' });
        expect(wrapper.get('[data-slot="waterfall-chart-readout"]').text()).toBe(
            'Due on pick-upRunning total195',
        );
        await list.trigger('keydown', { key: 'Escape' });
        expect(wrapper.find('[data-slot="waterfall-chart-readout"]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('leaves Enter to the page', async () => {
        const wrapper = draw();
        await stepsOf(wrapper)[0]!.trigger('focus');
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            cancelable: true,
            bubbles: true,
        });
        wrapper.get('[data-slot="waterfall-chart-steps"]').element.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        wrapper.unmount();
    });

    it('floats the first change from start', () => {
        const wrapper = draw({
            steps: [{ id: 'a', label: 'Parts', value: 20 }],
            start: 100,
        });
        expect(stepsOf(wrapper)[0]!.attributes('aria-label')).toBe(
            'Parts: + 20, running total 120, 1 of 1',
        );
        wrapper.unmount();
    });

    it('draws the table in the chart place with table="toggle", and prints it with printTable', async () => {
        const wrapper = draw({ table: 'toggle', printTable: true });
        const table = () => wrapper.get('[data-slot="table-container"]').element;
        expect(table().className).toContain('print:not-sr-only');
        await wrapper.findAll('[data-slot="waterfall-chart-head"] button')[1]!.trigger('click');
        expect(wrapper.find('[data-slot="waterfall-chart-plot"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="waterfall-chart-legend"]').exists()).toBe(false);
        expect(table().className).not.toContain('sr-only');
        wrapper.unmount();
    });

    it('draws its loading, error and empty states', async () => {
        const loading = draw({ loading: true });
        expect(loading.get('[data-slot="waterfall-chart"]').attributes('aria-busy')).toBe('true');
        loading.unmount();
        const retried: number[] = [];
        const failed = draw({ error: 'The bill did not load.', onRetry: () => retried.push(1) });
        await failed.get('[data-slot="waterfall-chart-error"] button').trigger('click');
        expect(retried).toEqual([1]);
        failed.unmount();
        const empty = draw({ steps: [] });
        expect(empty.get('[data-slot="empty-state"]').text()).toContain('No data');
        empty.unmount();
    });
});
