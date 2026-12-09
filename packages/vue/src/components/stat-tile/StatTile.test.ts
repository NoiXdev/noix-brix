import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { provideUiLabels } from '../../labels';
import StatSummary from './StatSummary.vue';
import StatTile from './StatTile.vue';

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function tile(
    props: Record<string, unknown> = {},
    options: Record<string, unknown> = {},
): VueWrapper {
    const wrapper = mount(StatTile, {
        attachTo: document.body,
        props: { label: 'Open jobs', value: 23, ...props },
        ...options,
    });
    mounted.push(wrapper);
    return wrapper;
}

const slot = (name: string) => `[data-slot="stat-tile-${name}"]`;

describe('StatTile', () => {
    // Fails if: the label and the value stop being one fact (a dl pair), or stop being in that order.
    it('reads label and value as one fact in a dl', () => {
        const root = tile().element;
        const dt = root.querySelector('dl > div > dt');
        const dd = root.querySelector('dl > div > dd');
        expect(dt?.getAttribute('data-slot')).toBe('stat-tile-label');
        expect(dd?.getAttribute('data-slot')).toBe('stat-tile-value');
        expect(dt?.textContent).toBe('Open jobs');
        expect(dd?.textContent).toBe('23');
        expect(dt!.compareDocumentPosition(dd!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(root.getAttribute('data-slot')).toBe('stat-tile');
        expect(root.getAttribute('data-size')).toBe('tile');
    });

    // Fails if: a missing value draws nothing, or a dash with no words, or 0 is read as missing.
    it('draws a dash and says no data for a null value', () => {
        for (const value of [null, undefined]) {
            const wrapper = tile({ value });
            const dd = wrapper.element.querySelector(slot('value'))!;
            expect(dd.textContent).toContain('—');
            expect(dd.querySelector('.sr-only')?.textContent).toBe('No data');
            expect(dd.querySelector('[aria-hidden="true"]')?.textContent).toBe('—');
        }
        const zero = tile({ value: 0 });
        expect(zero.element.querySelector(slot('value'))!.textContent).toBe('0');
    });

    it('takes the no-data word from the label contract', () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ statTileNoValue: 'Keine Daten' });
                return () => h(StatTile, { label: 'Offen', value: null });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        expect(wrapper.find('.sr-only').text()).toBe('Keine Daten');
    });

    // Fails if: the unit moves out of the value or is drawn on a missing value.
    it('draws the unit beside the value', () => {
        const root = tile({ label: 'Bench time', value: '31.5', unit: 'h' }).element;
        const dd = root.querySelector(slot('value'))!;
        expect(dd.textContent).toBe('31.5h');
        expect(dd.querySelector(slot('unit'))?.textContent).toBe('h');
        const none = tile({ value: null, unit: 'h' }).element;
        expect(none.querySelector(slot('unit'))).toBeNull();
    });

    // Fails if: the trend loses its tone, its arrow, its hidden direction word or its label.
    it("draws the trend as a badge in the caller's tone with a hidden direction word", () => {
        const cases = [
            ['up', 'Up', 'success'],
            ['down', 'Down', 'danger'],
            ['flat', 'No change', 'warning'],
        ] as const;
        for (const [direction, word, tone] of cases) {
            const root = tile({ trend: { direction, label: '+4', tone } }).element;
            const trend = root.querySelector(slot('trend'))!;
            const badge = trend.querySelector('[data-slot="badge"]')!;
            expect(badge.getAttribute('data-tone')).toBe(tone);
            expect(badge.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
            expect(badge.querySelector('.sr-only')?.textContent).toBe(word);
            expect(badge.textContent).toBe(`${word}+4`);
            // The trend sits after the dl, on the detail line.
            expect(root.querySelector('dl')!.contains(trend)).toBe(false);
            expect(trend.closest(slot('detail'))).not.toBeNull();
        }
    });

    it('defaults the trend tone to neutral', () => {
        const root = tile({ trend: { direction: 'flat', label: '0' } }).element;
        expect(
            root.querySelector(`${slot('trend')} [data-slot="badge"]`)!.getAttribute('data-tone'),
        ).toBe('neutral');
    });

    it('draws the detail line', () => {
        const root = tile({ detail: 'since last week' }).element;
        expect(root.querySelector(slot('detail'))?.textContent).toBe('since last week');
        expect(tile().element.querySelector(slot('detail'))).toBeNull();
    });

    // Fails if: the state is not a dotted badge at the end of the label line.
    it('draws the state as a dotted badge on the label line', () => {
        const root = tile({ state: { label: 'Low', tone: 'warning' } }).element;
        const label = root.querySelector(slot('label'))!;
        const state = label.querySelector(slot('state'))!;
        expect(state.textContent).toBe('Low');
        const badge = state.querySelector('[data-slot="badge"]')!;
        expect(badge.getAttribute('data-tone')).toBe('warning');
        expect(badge.querySelector('[data-slot="badge-dot"]')).not.toBeNull();
        expect(label.lastElementChild).toBe(state);
    });

    // Fails if: a tile is a link and a button at once, or `to` stops winning.
    it('renders a link with to and a button with press, never both', () => {
        const link = tile({ to: '/jobs' }).element;
        expect(link.tagName).toBe('A');
        expect(link.getAttribute('href')).toBe('/jobs');
        expect(link.querySelector('dl')).toBeNull();

        const button = tile({}, { attrs: { onPress: () => undefined } }).element;
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.querySelector('dl, button, a')).toBeNull();

        const both = tile({ to: '/jobs' }, { attrs: { onPress: () => undefined } }).element;
        expect(both.tagName).toBe('A');
        expect(tile().element.tagName).toBe('DIV');
    });

    // Fails if: an interactive tile stops reading "label value unit detail" in that order.
    it('names a control by its parts, label first', () => {
        const el = tile({
            label: 'Bench time',
            value: '31.5',
            unit: 'h',
            detail: 'no change',
            to: '/x',
        }).element;
        const order = ['label', 'value', 'unit', 'detail'].map((name) =>
            el.querySelector(slot(name)),
        );
        expect(order.every(Boolean)).toBe(true);
        expect(el.textContent).toBe('Bench time31.5hno change');
        expect(el.querySelector(slot('label'))!.tagName).toBe('SPAN');
    });

    it('renders the registered RouterLink', () => {
        const RouterLink = defineComponent({
            props: { to: { type: String, default: '' } },
            template: '<a data-testid="router-link" :href="to"><slot /></a>',
        });
        const wrapper = tile({ to: '/jobs' }, { global: { components: { RouterLink } } });
        const root = wrapper.element;
        expect(root.getAttribute('data-testid')).toBe('router-link');
        expect(root.getAttribute('href')).toBe('/jobs');
        expect(root.getAttribute('data-slot')).toBe('stat-tile');
    });

    // Fails if: pressing the button tile emits nothing, or the consumer's own click runs after it.
    it('emits press from the button, after the consumer click handler', async () => {
        const order: string[] = [];
        const wrapper = tile(
            {},
            {
                attrs: {
                    onPress: () => order.push('press'),
                    onClick: () => order.push('consumer'),
                },
            },
        );
        await wrapper.trigger('click');
        expect(order).toEqual(['consumer', 'press']);
    });

    it('is busy while loading, announces Loading and draws the skeleton', () => {
        const root = tile({ loading: true, to: '/jobs' }).element;
        expect(root.getAttribute('aria-busy')).toBe('true');
        expect(root.tagName).toBe('DIV');
        const status = root.querySelector('[role="status"]')!;
        expect(status.textContent).toBe('Loading');
        expect(status.classList.contains('sr-only')).toBe(true);
        expect(root.querySelectorAll(slot('skeleton'))).toHaveLength(3);
        expect(root.querySelector(slot('value'))).toBeNull();
        expect(tile().element.hasAttribute('aria-busy')).toBe(false);
    });

    // Fails if: the retry shows on an interactive tile or without a listener, or does not emit.
    it('prints the error and offers retry only on a static tile', async () => {
        const wrapper = tile(
            { error: 'Could not be loaded' },
            { attrs: { onRetry: () => undefined } },
        );
        const error = wrapper.element.querySelector(slot('error'))!;
        expect(error.textContent).toBe('Could not be loaded');
        expect(error.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
        const retry = (wrapper.element as HTMLElement).querySelector<HTMLButtonElement>(
            slot('retry'),
        )!;
        expect(retry.textContent).toBe('Try again');
        expect(retry.getAttribute('type')).toBe('button');
        await retry.click();
        expect(wrapper.emitted('retry')).toHaveLength(1);
        // Without a listener there is nothing to try.
        const bare = tile({ error: 'Could not be loaded' });
        expect(bare.element.querySelector(slot('retry'))).toBeNull();
        expect(bare.element.querySelector(slot('label'))?.textContent).toBe('Open jobs');
    });

    // Fails if: a link or a button tile in error nests a second control.
    it('draws no second control in an interactive tile in error', () => {
        const link = tile(
            { error: 'Could not be loaded', to: '/x' },
            { attrs: { onRetry: () => undefined } },
        ).element;
        expect(link.querySelector('button, a')).toBeNull();
        expect(link.querySelector(slot('error'))).not.toBeNull();
        const button = tile(
            { error: 'Could not be loaded' },
            { attrs: { onPress: () => undefined, onRetry: () => undefined } },
        ).element;
        expect(button.querySelector('button, a')).toBeNull();
    });

    // Fails if: a state loses the height that keeps tiles in a row equal.
    it('keeps h-full in every state', () => {
        const states: Record<string, unknown>[] = [
            {},
            { value: undefined },
            { value: null },
            { trend: { direction: 'up', label: '+1' } },
            { detail: 'since last week' },
            { loading: true },
            { error: 'Could not be loaded' },
            { to: '/x' },
        ];
        for (const props of states) {
            expect(tile(props).element.classList.contains('h-full'), JSON.stringify(props)).toBe(
                true,
            );
        }
    });

    // Fails if: the chart draws in the summary, or under the wrong line, or without its slot.
    it('draws the chart slot in the tile size only', () => {
        const chart = () => h('i', { 'data-testid': 'chart' });
        const withDetail = tile({ detail: 'd' }, { slots: { chart } }).element;
        const wrapper = withDetail.querySelector(slot('chart'))!;
        expect(wrapper.querySelector('[data-testid="chart"]')).not.toBeNull();
        expect(
            withDetail.querySelector(slot('detail'))!.compareDocumentPosition(wrapper) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        const summary = tile({ size: 'summary' }, { slots: { chart } }).element;
        expect(summary.querySelector(slot('chart'))).toBeNull();
        expect(tile().element.querySelector(slot('chart'))).toBeNull();
    });

    it('draws no card in the summary size', () => {
        const root = tile({ label: 'Labour', value: '3.5', unit: 'h', size: 'summary' }).element;
        expect(root.getAttribute('data-size')).toBe('summary');
        for (const word of ['bg-card', 'ring-1', 'rounded-xl']) {
            expect(root.classList.contains(word), word).toBe(false);
        }
        expect(root.classList.contains('border-s')).toBe(true);
        expect(root.querySelector(slot('value'))!.classList.contains('text-base')).toBe(true);
    });

    it('lands the class and attributes on the root', () => {
        const root = tile({ class: 'extra' }, { attrs: { id: 'x' } }).element;
        expect(root.classList.contains('extra')).toBe(true);
        expect(root.id).toBe('x');
    });
});

describe('StatSummary', () => {
    it('draws the strip', () => {
        const wrapper = mount(StatSummary, {
            attachTo: document.body,
            attrs: { id: 'strip' },
            slots: {
                default: () => [
                    h(StatTile, { label: 'Labour', value: '3.5', unit: 'h', size: 'summary' }),
                    h(StatTile, { label: 'Parts', value: '61.40', size: 'summary' }),
                ],
            },
        });
        mounted.push(wrapper);
        const root = wrapper.element;
        expect(root.getAttribute('data-slot')).toBe('stat-summary');
        expect(root.id).toBe('strip');
        for (const word of ['flex', 'flex-wrap', 'rounded-[10px]', 'border', 'border-border']) {
            expect(root.classList.contains(word), word).toBe(true);
        }
        expect(root.querySelectorAll('[data-slot="stat-tile"]')).toHaveLength(2);
    });
});
