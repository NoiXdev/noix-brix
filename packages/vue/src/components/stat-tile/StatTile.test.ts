import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { provideUiLabels } from '../../labels';
import StatSummary from './StatSummary.vue';
import StatTile from './StatTile.vue';
import RelativeTime from '../relative-time/RelativeTime.vue';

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
        expect(dd.textContent).toBe('31.5 h');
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
            // The hidden word carries its own space, so the badge reads "Up +4", not "Up+4".
            expect(badge.querySelector('.sr-only')?.textContent).toBe(`${word} `);
            expect(badge.textContent).toBe(`${word} +4`);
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

    // Fails if: the control's name stops being the one explicit string, or depends on layout.
    it('names a control with one explicit string, label first', () => {
        const parts = {
            label: 'Bench time',
            value: '31.5',
            unit: 'h',
            trend: { direction: 'up', label: '+2' },
            detail: 'since Monday',
            state: { label: 'Low', tone: 'warning' },
        };
        const link = tile({ ...parts, to: '/x' }).element;
        expect(link.getAttribute('aria-label')).toBe(
            'Bench time, 31.5 h, Up +2, since Monday, Low',
        );
        expect(link.querySelector(slot('label'))!.tagName).toBe('SPAN');
        const button = tile({ ...parts }, { attrs: { onPress: () => undefined } }).element;
        expect(button.getAttribute('aria-label')).toBe(link.getAttribute('aria-label'));
        expect(tile({ value: 23, unit: 'jobs', to: '/x' }).element.getAttribute('aria-label')).toBe(
            'Open jobs, 23 jobs',
        );
        expect(tile({ value: null, to: '/x' }).element.getAttribute('aria-label')).toBe(
            'Open jobs, No data',
        );
        expect(
            tile({ error: 'Could not be loaded', to: '/x' }).element.getAttribute('aria-label'),
        ).toBe('Open jobs, Could not be loaded');
        // A static tile is a dl and needs no name of its own; a consumer's name wins on a control.
        expect(tile().element.hasAttribute('aria-label')).toBe(false);
        expect(
            tile({ to: '/x' }, { attrs: { 'aria-label': 'Jobs' } }).element.getAttribute(
                'aria-label',
            ),
        ).toBe('Jobs');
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

    // Fails if: the status line goes back inside the busy region, or is born with its text, or
    // loses its subject.
    it('announces loading from a sibling of the busy region, filled after mount', async () => {
        const root = tile({ loading: true, to: '/jobs' }).element;
        expect(root.tagName).toBe('DIV');
        expect(root.hasAttribute('aria-busy')).toBe(false);
        const busy = root.querySelector('[aria-busy="true"]')!;
        const status = root.querySelector('[role="status"]')!;
        expect(busy.contains(status)).toBe(false);
        expect(status.parentElement).toBe(root);
        // The three blocks are the skeleton family's, cut to the tile's shape (the mockup's 10px bars
        // and the value's 26px block), and say nothing.
        const blocks = [...busy.querySelectorAll('[data-slot="skeleton"]')];
        expect(blocks.map((block) => block.getAttribute('class'))).toEqual([
            'block bg-muted motion-safe:animate-pulse h-2.5 rounded-[5px] w-[55%]',
            'block bg-muted motion-safe:animate-pulse rounded-[5px] mt-1.5 h-[26px] w-[35%]',
            'block bg-muted motion-safe:animate-pulse h-2.5 rounded-[5px] mt-1.5 w-[70%]',
        ]);
        expect(blocks.every((block) => block.getAttribute('aria-hidden') === 'true')).toBe(true);
        // Born empty: the mount's own patch leaves the line without its text.
        expect(status.textContent).toBe('');
        await nextTick();
        expect(status.textContent).toBe('Loading Open jobs');
        expect(status.classList.contains('sr-only')).toBe(true);
        expect(root.querySelector(slot('value'))).toBeNull();
        expect(tile().element.querySelector('[aria-busy]')).toBeNull();
    });

    it('announces a loading that starts after mount, with its subject', async () => {
        const wrapper = tile();
        await wrapper.setProps({ loading: true });
        await nextTick();
        expect(wrapper.element.querySelector('[role="status"]')?.textContent).toBe(
            'Loading Open jobs',
        );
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

    // Fails if: an empty error draws a glyph and no words.
    it('falls back to the contract text for an empty error', () => {
        const el = tile({ error: '' }).element;
        expect(el.querySelector(slot('error'))!.textContent).toBe(
            'This figure could not be loaded',
        );
    });

    // Fails if: an error that appears after mount is not announced.
    it('announces an error on a static tile, and a control leaves it to its name', async () => {
        const wrapper = tile();
        await wrapper.setProps({ error: 'Could not be loaded' });
        expect(wrapper.element.querySelector(slot('error'))!.getAttribute('role')).toBe('alert');
        const link = tile({ error: 'Could not be loaded', to: '/x' }).element;
        expect(link.querySelector(slot('error'))!.hasAttribute('role')).toBe(false);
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
        // Decorative unless the caller says the chart means something.
        expect(wrapper.getAttribute('aria-hidden')).toBe('true');
        const meaningful = tile({ chartDecorative: false }, { slots: { chart } }).element;
        expect(meaningful.querySelector(slot('chart'))!.hasAttribute('aria-hidden')).toBe(false);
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
        for (const word of [
            'flex',
            'flex-wrap',
            'overflow-clip',
            'rounded-[10px]',
            'border',
            'border-border',
        ]) {
            expect(root.classList.contains(word), word).toBe(true);
        }
        expect(root.querySelectorAll('[data-slot="stat-tile"]')).toHaveLength(2);
    });
});

describe('StatTile, the no-value words and a node detail', () => {
    const detailNode = () =>
        h(RelativeTime, {
            datetime: new Date(Date.now() - 12 * 60_000).toISOString(),
            focusable: false,
        });

    it('changes nothing when no new prop is given', () => {
        const wrapper = tile({ label: 'Bench time', value: null });
        const dd = wrapper.element.querySelector(slot('value'))!;
        expect(dd.querySelector('.sr-only')?.textContent).toBe('No data');
        expect(wrapper.element.querySelector(slot('detail'))).toBeNull();
    });

    it("reads a missing value with the caller's words", () => {
        const wrapper = tile({
            label: 'Bench time',
            value: null,
            noValueLabel: 'Not reported yet',
        });
        expect(wrapper.element.querySelector(slot('value'))!.textContent).toBe('—Not reported yet');
        const link = tile(
            { label: 'Bench time', value: null, noValueLabel: 'Not reported yet', to: '/bench' },
            { global: { stubs: {} } },
        );
        expect(link.element.getAttribute('aria-label')).toBe('Bench time, Not reported yet');
    });

    it("falls back to the contract's word for an empty noValueLabel, and ignores it with a value", () => {
        const empty = tile({ label: 'Bench time', value: null, noValueLabel: '' });
        expect(empty.element.querySelector(slot('value'))!.textContent).toBe('—No data');
        const given = tile({
            label: 'Bench time',
            value: '31.5',
            noValueLabel: 'Not reported yet',
        });
        expect(given.element.querySelector(slot('value'))!.textContent).toBe('31.5');
    });

    it('draws 0 as a value, not as the dash', () => {
        const wrapper = tile({ label: 'Jobs waiting', value: 0 });
        expect(wrapper.element.querySelector(slot('value'))!.textContent).toBe('0');
    });

    it('draws a node in the detail line, over the detail prop', () => {
        const wrapper = tile(
            { label: 'Bench time', value: '31.5', unit: 'h', detail: 'since Monday' },
            { slots: { detail: detailNode } },
        );
        const detail = wrapper.element.querySelector(slot('detail'))!;
        expect(detail.querySelector('time')).not.toBeNull();
        expect(detail.textContent).not.toContain('since Monday');
    });

    it('draws no detail line for a slot that renders nothing', () => {
        const wrapper = tile(
            { label: 'Bench time', value: '31.5' },
            { slots: { detail: () => [] } },
        );
        expect(wrapper.element.querySelector(slot('detail'))).toBeNull();
    });

    it("keeps a node detail out of an interactive tile's name", () => {
        const wrapper = tile(
            { label: 'Bench time', value: '31.5', unit: 'h', to: '/bench', detail: 'since Monday' },
            { slots: { detail: detailNode } },
        );
        expect(wrapper.element.getAttribute('aria-label')).toBe('Bench time, 31.5 h');
        expect(wrapper.element.querySelector('time')?.hasAttribute('tabindex')).toBe(false);
    });

    it('keeps a string detail in that name, as today', () => {
        const wrapper = tile({
            label: 'Bench time',
            value: '31.5',
            unit: 'h',
            to: '/bench',
            detail: 'since Monday',
        });
        expect(wrapper.element.getAttribute('aria-label')).toBe('Bench time, 31.5 h, since Monday');
    });
});

// Rendered by the component at the commit before valueTone existed, and pinned verbatim.
const BASE_CASES: Record<string, unknown>[] = [
    { label: 'Waiting for parts', value: 9, state: { tone: 'warning', label: 'Over target' } },
    { label: 'Overdue pick-ups', value: 3, state: { tone: 'danger', label: 'Act now' } },
    { label: 'Bikes ready', value: 6, state: { tone: 'success', label: 'On track' } },
    { label: 'Open jobs', value: 23, state: { tone: 'info', label: 'New' } },
    {
        label: 'Workshop temperature',
        value: '18.5',
        unit: '°C',
        state: { tone: 'neutral', label: 'Stale' },
    },
    {
        label: 'Bench time',
        value: '31.5',
        unit: 'h',
        trend: { direction: 'up', label: '+2', tone: 'success' },
        detail: 'since Monday',
        state: { tone: 'warning', label: 'Low' },
    },
    {
        label: 'Waiting for parts',
        value: 9,
        to: '/jobs',
        state: { tone: 'danger', label: 'Act now' },
    },
    {
        label: 'Waiting for parts',
        value: 9,
        press: true,
        state: { tone: 'warning', label: 'Over target' },
    },
    {
        label: 'Waiting for parts',
        value: 9,
        size: 'summary',
        state: { tone: 'danger', label: 'Act now' },
    },
    { label: 'Compressor pressure', value: null, state: { tone: 'neutral', label: 'Stale' } },
    { label: 'Open jobs', error: 'Could not load', state: { tone: 'danger', label: 'Act now' } },
    { label: 'Open jobs', value: 23 },
];

const BASE_HTML = [
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Waiting for parts</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="warning" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-warning/10 text-warning-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-warning"></span>Over target</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">9<!--v-if--></dd></div></dl><!--v-if--><!--v-if--></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Overdue pick-ups</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="danger" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-destructive/10 text-destructive-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-destructive"></span>Act now</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">3<!--v-if--></dd></div></dl><!--v-if--><!--v-if--></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Bikes ready</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="success" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-success/10 text-success-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-success"></span>On track</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">6<!--v-if--></dd></div></dl><!--v-if--><!--v-if--></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Open jobs</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="info" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-info/10 text-info-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-info"></span>New</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">23<!--v-if--></dd></div></dl><!--v-if--><!--v-if--></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Workshop temperature</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="neutral" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-muted text-foreground"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-muted-foreground"></span>Stale</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">18.5 <span data-slot="stat-tile-unit" class="text-[13px] font-semibold tracking-normal text-muted-foreground">°C</span></dd></div></dl><!--v-if--><!--v-if--></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Bench time</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="warning" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-warning/10 text-warning-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-warning"></span>Low</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">31.5 <span data-slot="stat-tile-unit" class="text-[13px] font-semibold tracking-normal text-muted-foreground">h</span></dd></div></dl><div data-slot="stat-tile-detail" class="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground"><span data-slot="stat-tile-trend" class="inline-flex"><span data-slot="badge" data-tone="success" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-success/10 text-success-on-wash"><!--v-if--><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-[11px]"><path d="M7 7h10v10"></path><path d="M7 17 17 7"></path></svg><span class="sr-only">Up </span>+2</span></span><span>since Monday</span></div><!--v-if--></div>',
    '<a aria-label="Waiting for parts, 9, Act now" href="/jobs" data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10 hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span class="m-0 grid gap-1"><span class="grid gap-1"><span data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Waiting for parts</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="danger" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-destructive/10 text-destructive-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-destructive"></span>Act now</span></span></span><span data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">9<!--v-if--></span></span></span><!--v-if--><!--v-if--></a>',
    '<button type="button" aria-label="Waiting for parts, 9, Over target" data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10 hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span class="m-0 grid gap-1"><span class="grid gap-1"><span data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Waiting for parts</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="warning" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-warning/10 text-warning-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-warning"></span>Over target</span></span></span><span data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">9<!--v-if--></span></span></span><!--v-if--><!--v-if--></button>',
    '<div data-slot="stat-tile" data-size="summary" class="grid min-w-[140px] flex-1 content-start -ms-px border-s border-border px-3.5 py-2 text-start text-foreground no-underline first:ms-0 first:border-s-0"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-muted-foreground"><span>Waiting for parts</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="danger" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-destructive/10 text-destructive-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-destructive"></span>Act now</span></span></dt><dd data-slot="stat-tile-value" class="text-base font-bold tabular-nums">9<!--v-if--></dd></div></dl><!--v-if--><!--v-if--></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Compressor pressure</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="neutral" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-muted text-foreground"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-muted-foreground"></span>Stale</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground"><span aria-hidden="true">—</span><span class="sr-only">No data</span></dd></div></dl><!--v-if--><!--v-if--></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><span class="m-0 grid gap-1"><span class="grid gap-1"><span data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Open jobs</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="danger" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-destructive/10 text-destructive-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-destructive"></span>Act now</span></span></span><!--v-if--></span></span><div data-slot="stat-tile-error" role="alert" class="flex items-center gap-1.5 text-xs text-destructive"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5 shrink-0"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg>Could not load</div><!--v-if--></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Open jobs</span><!--v-if--></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">23<!--v-if--></dd></div></dl><!--v-if--><!--v-if--></div>',
];

describe('StatTile without valueTone', () => {
    // Fails if: a tile that does not opt in draws anything other than what it drew before.
    it('renders the markup it rendered before the prop existed', () => {
        BASE_CASES.forEach(({ press, ...props }, index) => {
            const wrapper = mount(StatTile, {
                props: props as never,
                attrs: press ? { onPress: () => {} } : {},
            });
            expect(wrapper.html({ raw: true })).toBe(BASE_HTML[index]);
            wrapper.unmount();
        });
    });
});

describe('StatTile valueTone', () => {
    const INK = {
        info: 'text-info-on-wash',
        success: 'text-success-on-wash',
        warning: 'text-warning-on-wash',
        danger: 'text-destructive-on-wash',
        neutral: 'text-muted-foreground',
    } as const;
    const value = (wrapper: VueWrapper) => wrapper.get(slot('value')).element as HTMLElement;

    // Fails if: a tone does not reach the value, or the card's ink is left beside it.
    it("inks the value in the state tone's ink", () => {
        for (const [tone, ink] of Object.entries(INK)) {
            const wrapper = tile({
                value: 9,
                valueTone: true,
                state: { tone, label: 'Over target' },
            });
            expect(value(wrapper).className).toContain(ink);
            expect(value(wrapper).className).not.toContain('text-card-foreground');
        }
    });

    // Fails if: the badge goes, so the tone would be carried by colour alone.
    it('keeps the badge, which carries the word', () => {
        const wrapper = tile({ valueTone: true, state: { tone: 'danger', label: 'Act now' } });
        expect(wrapper.get(slot('state')).text()).toBe('Act now');
    });

    // Fails if: a tile with no state is inked, or a tile that did not opt in is.
    it("keeps the card's ink without a state or without the prop", () => {
        expect(value(tile({ valueTone: true })).className).toContain('text-card-foreground');
        const plain = tile({ state: { tone: 'danger', label: 'Act now' } });
        expect(value(plain).className).toContain('text-card-foreground');
        expect(value(plain).className).not.toContain('text-destructive-on-wash');
    });

    // Fails if: the summary size, which sits on the page, takes an ink no entry measures there.
    it('leaves the summary size alone', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = tile({
            size: 'summary',
            valueTone: true,
            state: { tone: 'danger', label: 'Act now' },
        });
        expect(value(wrapper).className).toBe('text-base font-bold tabular-nums');
        vi.restoreAllMocks();
    });

    // Fails if: a summary given `valueTone` drops it without a word, or a tile warns.
    it('warns once when the summary size is given valueTone', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        tile({ size: 'summary', valueTone: true, state: { tone: 'danger', label: 'Act now' } });
        expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([
            expect.stringContaining('`summary`'),
        ]);
        warn.mockClear();
        tile({ valueTone: true, state: { tone: 'danger', label: 'Act now' } });
        tile({ size: 'summary', state: { tone: 'danger', label: 'Act now' } });
        expect(warn).not.toHaveBeenCalled();
        vi.restoreAllMocks();
    });
});

describe('StatTile edge', () => {
    const ROOT =
        'grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10';
    const FILLS = {
        info: 'border-s-info',
        success: 'border-s-success',
        warning: 'border-s-warning',
        danger: 'border-s-destructive',
        neutral: 'border-s-muted-foreground',
    } as const;

    it('draws no edge without the prop, the root exactly as before', () => {
        expect(tile().attributes('class')).toBe(ROOT);
    });

    for (const [tone, fill] of Object.entries(FILLS)) {
        it(`draws a 3px start edge in the ${tone} dot fill, with the start padding cut to 13px`, () => {
            expect(tile({ edge: tone }).attributes('class')).toBe(
                `${ROOT} border-s-[3px] ${fill} ps-[13px]`,
            );
        });
    }

    it('names the start side only, so a right-to-left page draws it on the right', () => {
        const wrapper = mount(
            defineComponent(
                () => () =>
                    h('div', { dir: 'rtl' }, [
                        h(StatTile, { label: 'Open jobs', value: 4, edge: 'danger' }),
                    ]),
            ),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        const classes = wrapper.get('[data-slot="stat-tile"]').classes();
        expect(classes).toContain('border-s-[3px]');
        expect(classes).toContain('ps-[13px]');
        expect(classes.some((c) => /^(border-[lr]|pl-|pr-|border-x)/.test(c))).toBe(false);
    });

    it('keeps the edge on an interactive tile, beside the hover ground and the focus ring', () => {
        const classes = tile({ edge: 'warning', onPress: () => {} }).classes();
        expect(classes).toContain('border-s-warning');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('ring-1');
    });

    it('draws no edge while loading or in error', () => {
        for (const state of [{ loading: true }, { error: 'Could not be loaded' }, { error: '' }]) {
            const classes = tile({ edge: 'danger', ...state }).classes();
            expect(classes.filter((c) => c.startsWith('border-s') || c === 'ps-[13px]')).toEqual(
                [],
            );
            expect(classes).toContain('px-4');
        }
    });

    it('drives nothing else: the value keeps the card ink and no state badge is drawn', () => {
        const wrapper = tile({ edge: 'danger' });
        expect(wrapper.find(slot('state')).exists()).toBe(false);
        expect(wrapper.get(slot('value')).classes()).toContain('text-card-foreground');
        expect(wrapper.get(slot('value')).classes()).not.toContain('text-destructive-on-wash');
    });
});

describe('StatTile edge at the summary size', () => {
    const ROOT =
        'grid min-w-[140px] flex-1 content-start -ms-px border-s border-border px-3.5 py-2 text-start text-foreground no-underline first:ms-0 first:border-s-0';
    const BAR =
        'relative before:absolute before:inset-y-2 before:start-[5px] before:rounded-[2px] before:border-s-[3px]';
    const FILLS = {
        info: 'before:border-s-info',
        success: 'before:border-s-success',
        warning: 'before:border-s-warning',
        danger: 'before:border-s-destructive',
        neutral: 'before:border-s-muted-foreground',
    } as const;

    // Fails if: a part without an edge is drawn otherwise than before, `relative` included.
    it('leaves a part without the prop exactly as it was', () => {
        expect(tile({ size: 'summary' }).attributes('class')).toBe(ROOT);
    });

    // Fails if: the divider goes, the padding moves or a tone takes another fill.
    for (const [tone, fill] of Object.entries(FILLS)) {
        it(`draws a bar in the ${tone} dot fill and keeps the divider and the padding`, () => {
            expect(tile({ size: 'summary', edge: tone }).attributes('class')).toBe(
                `${ROOT} ${BAR} ${fill}`,
            );
        });
    }

    it('draws a first, a middle and a last part of a strip the same', () => {
        const wrapper = mount(
            defineComponent(
                () => () =>
                    h(StatSummary, null, () =>
                        ['Overdue', 'In work', 'Ready'].map((label) =>
                            h(StatTile, { size: 'summary', label, value: 4, edge: 'danger' }),
                        ),
                    ),
            ),
        );
        mounted.push(wrapper);
        const parts = wrapper
            .findAll('[data-slot="stat-tile"]')
            .map((part) => part.attributes('class'));
        expect(parts).toEqual(Array(3).fill(`${ROOT} ${BAR} ${FILLS.danger}`));
    });

    it('keeps the hover ground and the focus ring of an interactive part', () => {
        const root = tile({ size: 'summary', edge: 'warning', onPress: () => {} }).classes();
        expect(root).toContain('before:border-s-warning');
        expect(root).toContain('hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]');
        expect(root).toContain('focus-visible:ring-2');
        expect(root).toContain('focus-visible:ring-offset-2');
    });

    it('draws no bar while loading or in error', () => {
        for (const state of [{ loading: true }, { error: 'Could not be loaded' }, { error: '' }]) {
            const root = tile({ size: 'summary', edge: 'danger', ...state }).classes();
            expect(root.filter((c) => c === 'relative' || c.startsWith('before:'))).toEqual([]);
        }
    });

    // Class names alone say neither: this reads the rules Tailwind writes for them. Fails if: the
    // bar is a fill, which a browser leaves out in print, or names a physical side.
    it('compiles to a border on the start side, with no fill', async () => {
        const compiler = await compile(
            '@theme { --spacing: 0.25rem; --color-destructive: #b3261e; }\n@tailwind utilities;',
            { base: '/' },
        );
        const css = compiler.build(`${BAR} ${FILLS.danger}`.split(' '));
        expect(css).toContain('inset-block: calc(var(--spacing) * 2)');
        expect(css).toContain('inset-inline-start: 5px');
        expect(css).toContain('border-inline-start-width: 3px');
        expect(css).toMatch(/border-inline-start-color: [^;]*destructive/);
        expect(css).toContain('content: var(--tw-content)');
        expect(css).not.toMatch(/background|\b(left|right)\b/);
    });
});
