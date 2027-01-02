import { cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { StatSummary } from './StatSummary';
import { StatTile } from './StatTile';
import { RelativeTime } from '../relative-time';
import type { StatTileProps } from './StatTile';

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

function tile(props: Partial<StatTileProps> = {}): HTMLElement {
    const { container } = render(<StatTile label="Open jobs" value={23} {...props} />);
    return container.firstElementChild as HTMLElement;
}

const slot = (name: string) => `[data-slot="stat-tile-${name}"]`;

describe('StatTile', () => {
    // Fails if: the label and the value stop being one fact (a dl pair), or stop being in that order.
    it('reads label and value as one fact in a dl', () => {
        const root = tile();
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
            const dd = tile({ value }).querySelector(slot('value'))!;
            expect(dd.textContent).toContain('—');
            expect(dd.querySelector('.sr-only')?.textContent).toBe('No data');
            expect(dd.querySelector('[aria-hidden="true"]')?.textContent).toBe('—');
            cleanup();
        }
        expect(tile({ value: 0 }).querySelector(slot('value'))!.textContent).toBe('0');
    });

    it('takes the no-data word from the label contract', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ statTileNoValue: 'Keine Daten' }}>
                <StatTile label="Offen" value={null} />
            </UiLabelsProvider>,
        );
        expect(container.querySelector('.sr-only')?.textContent).toBe('Keine Daten');
    });

    // Fails if: the unit moves out of the value or is drawn on a missing value.
    it('draws the unit beside the value', () => {
        const dd = tile({ label: 'Bench time', value: '31.5', unit: 'h' }).querySelector(
            slot('value'),
        )!;
        expect(dd.textContent).toBe('31.5 h');
        expect(dd.querySelector(slot('unit'))?.textContent).toBe('h');
        cleanup();
        expect(tile({ value: null, unit: 'h' }).querySelector(slot('unit'))).toBeNull();
    });

    // Fails if: the trend loses its tone, its arrow, its hidden direction word or its label.
    it("draws the trend as a badge in the caller's tone with a hidden direction word", () => {
        const cases = [
            ['up', 'Up', 'success'],
            ['down', 'Down', 'danger'],
            ['flat', 'No change', 'warning'],
        ] as const;
        for (const [direction, word, tone] of cases) {
            const root = tile({ trend: { direction, label: '+4', tone } });
            const trend = root.querySelector(slot('trend'))!;
            const badge = trend.querySelector('[data-slot="badge"]')!;
            expect(badge.getAttribute('data-tone')).toBe(tone);
            expect(badge.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
            // The hidden word carries its own space, so the badge reads "Up +4", not "Up+4".
            expect(badge.querySelector('.sr-only')?.textContent).toBe(`${word} `);
            expect(badge.textContent).toBe(`${word} +4`);
            expect(root.querySelector('dl')!.contains(trend)).toBe(false);
            expect(trend.closest(slot('detail'))).not.toBeNull();
            cleanup();
        }
    });

    it('defaults the trend tone to neutral', () => {
        const root = tile({ trend: { direction: 'flat', label: '0' } });
        expect(
            root.querySelector(`${slot('trend')} [data-slot="badge"]`)!.getAttribute('data-tone'),
        ).toBe('neutral');
    });

    it('draws the detail line', () => {
        expect(tile({ detail: 'since last week' }).querySelector(slot('detail'))?.textContent).toBe(
            'since last week',
        );
        cleanup();
        expect(tile().querySelector(slot('detail'))).toBeNull();
    });

    // Fails if: the state is not a dotted badge at the end of the label line.
    it('draws the state as a dotted badge on the label line', () => {
        const root = tile({ state: { label: 'Low', tone: 'warning' } });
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
        const link = tile({ to: '/jobs' });
        expect(link.tagName).toBe('A');
        expect(link.getAttribute('href')).toBe('/jobs');
        expect(link.querySelector('dl')).toBeNull();
        cleanup();

        const button = tile({ onPress: () => undefined });
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.querySelector('dl, button, a')).toBeNull();
        cleanup();

        expect(tile({ to: '/jobs', onPress: () => undefined }).tagName).toBe('A');
        cleanup();
        expect(tile().tagName).toBe('DIV');
    });

    // Fails if: the control's name stops being the one explicit string, or depends on layout.
    it('names a control with one explicit string, label first', () => {
        const parts: Partial<StatTileProps> = {
            label: 'Bench time',
            value: '31.5',
            unit: 'h',
            trend: { direction: 'up', label: '+2' },
            detail: 'since Monday',
            state: { label: 'Low', tone: 'warning' },
        };
        const link = tile({ ...parts, to: '/x' });
        expect(link.getAttribute('aria-label')).toBe(
            'Bench time, 31.5 h, Up +2, since Monday, Low',
        );
        expect(link.querySelector(slot('label'))!.tagName).toBe('SPAN');
        cleanup();
        const button = tile({ ...parts, onPress: () => undefined });
        expect(button.getAttribute('aria-label')).toBe(
            'Bench time, 31.5 h, Up +2, since Monday, Low',
        );
        cleanup();
        expect(tile({ value: 23, unit: 'jobs', to: '/x' }).getAttribute('aria-label')).toBe(
            'Open jobs, 23 jobs',
        );
        cleanup();
        expect(tile({ value: null, to: '/x' }).getAttribute('aria-label')).toBe(
            'Open jobs, No data',
        );
        cleanup();
        expect(tile({ error: 'Could not be loaded', to: '/x' }).getAttribute('aria-label')).toBe(
            'Open jobs, Could not be loaded',
        );
        cleanup();
        // A static tile is a dl and needs no name of its own; a consumer's name wins on a control.
        expect(tile().hasAttribute('aria-label')).toBe(false);
        cleanup();
        expect(tile({ to: '/x', 'aria-label': 'Jobs' }).getAttribute('aria-label')).toBe('Jobs');
    });

    // Fails if: the press is not handed on by the link rule: primary, unmodified, not cancelled.
    it('calls onNavigate by the link rule', () => {
        // jsdom does not navigate: the document cancels every press after the tile has seen it.
        const stop = (event: Event) => event.preventDefault();
        document.addEventListener('click', stop);
        const onNavigate = vi.fn();
        const el = tile({ to: '/jobs', onNavigate });
        fireEvent.click(el);
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/jobs');
        for (const init of [
            { metaKey: true },
            { ctrlKey: true },
            { shiftKey: true },
            { altKey: true },
            { button: 1 },
        ]) {
            fireEvent.click(el, init);
        }
        el.setAttribute('target', '_blank');
        fireEvent.click(el);
        el.removeAttribute('target');
        expect(onNavigate).toHaveBeenCalledTimes(1);
        cleanup();

        // A consumer's click handler runs first, and its preventDefault() stops the hand-over.
        const order: string[] = [];
        const other = vi.fn();
        const cancelled = tile({
            to: '/jobs',
            onNavigate: other,
            onClick: (event) => {
                order.push('consumer');
                event.preventDefault();
            },
        });
        fireEvent.click(cancelled);
        expect(order).toEqual(['consumer']);
        expect(other).not.toHaveBeenCalled();
        document.removeEventListener('click', stop);
    });

    // Fails if: pressing the button tile calls nothing, or the consumer's click runs after it.
    it('calls onPress from the button, after the consumer click handler', () => {
        const order: string[] = [];
        const el = tile({
            onPress: () => order.push('press'),
            onClick: () => order.push('consumer'),
        });
        fireEvent.click(el);
        expect(order).toEqual(['consumer', 'press']);
    });

    // Fails if: the status line goes back inside the busy region, or loses its subject.
    it('announces loading from a sibling of the busy region, filled after mount', () => {
        const root = tile({ loading: true, to: '/jobs' });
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
        expect(status.textContent).toBe('Loading Open jobs');
        expect(status.classList.contains('sr-only')).toBe(true);
        expect(root.querySelector(slot('value'))).toBeNull();
        cleanup();
        expect(tile().querySelector('[aria-busy]')).toBeNull();
    });

    // Fails if: the status line is born with its text. A ref callback runs in the commit, before
    // the effect that fills the line, so it reads the line as React drew it.
    it('draws the status line empty and fills it after mount', () => {
        let born: string | null | undefined;
        const { container } = render(
            <div
                ref={(el) => {
                    if (el && born === undefined) {
                        born = el.querySelector('[role="status"]')?.textContent ?? null;
                    }
                }}
            >
                <StatTile label="Open jobs" value={23} loading />
            </div>,
        );
        expect(born).toBe('');
        expect(container.querySelector('[role="status"]')!.textContent).toBe('Loading Open jobs');
    });

    it('announces a loading that starts after mount, with its subject', () => {
        const { container, rerender } = render(<StatTile label="Open jobs" value={23} />);
        rerender(<StatTile label="Open jobs" value={23} loading />);
        expect(container.querySelector('[role="status"]')?.textContent).toBe('Loading Open jobs');
    });

    // Fails if: the retry shows on an interactive tile or without a listener, or does not call.
    it('error prints the message and offers retry only on a static tile', () => {
        const onRetry = vi.fn();
        const root = tile({ error: 'Could not be loaded', onRetry });
        const error = root.querySelector(slot('error'))!;
        expect(error.textContent).toBe('Could not be loaded');
        expect(error.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
        const retry = root.querySelector<HTMLButtonElement>(slot('retry'))!;
        expect(retry.textContent).toBe('Try again');
        expect(retry.getAttribute('type')).toBe('button');
        fireEvent.click(retry);
        expect(onRetry).toHaveBeenCalledTimes(1);
        cleanup();
        const bare = tile({ error: 'Could not be loaded' });
        expect(bare.querySelector(slot('retry'))).toBeNull();
        expect(bare.querySelector(slot('label'))?.textContent).toBe('Open jobs');
    });

    // Fails if: a link or a button tile in error nests a second control.
    it('an interactive tile in error draws no second control', () => {
        const link = tile({ error: 'Could not be loaded', to: '/x', onRetry: () => undefined });
        expect(link.querySelector('button, a')).toBeNull();
        expect(link.querySelector(slot('error'))).not.toBeNull();
        cleanup();
        const button = tile({
            error: 'Could not be loaded',
            onPress: () => undefined,
            onRetry: () => undefined,
        });
        expect(button.querySelector('button, a')).toBeNull();
    });

    // Fails if: an empty error draws a glyph and no words.
    it('falls back to the contract text for an empty error', () => {
        expect(tile({ error: '' }).querySelector(slot('error'))!.textContent).toBe(
            'This figure could not be loaded',
        );
    });

    // Fails if: an error that appears after mount is not announced.
    it('announces an error on a static tile, and a control leaves it to its name', () => {
        const { container, rerender } = render(<StatTile label="Open jobs" value={23} />);
        rerender(<StatTile label="Open jobs" value={23} error="Could not be loaded" />);
        expect(container.querySelector(slot('error'))!.getAttribute('role')).toBe('alert');
        cleanup();
        const link = tile({ error: 'Could not be loaded', to: '/x' });
        expect(link.querySelector(slot('error'))!.hasAttribute('role')).toBe(false);
    });

    // Fails if: a state loses the height that keeps tiles in a row equal.
    it('keeps h-full in every state', () => {
        const states: Partial<StatTileProps>[] = [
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
            expect(tile(props).classList.contains('h-full'), JSON.stringify(props)).toBe(true);
            cleanup();
        }
    });

    // Fails if: the chart draws in the summary, or under the wrong line, or without its prop.
    it('the chart slot is drawn in the tile size only', () => {
        const chart = <i data-testid="chart" />;
        const root = tile({ detail: 'd', chart });
        const wrapper = root.querySelector(slot('chart'))!;
        expect(wrapper.querySelector('[data-testid="chart"]')).not.toBeNull();
        // Decorative unless the caller says the chart means something.
        expect(wrapper.getAttribute('aria-hidden')).toBe('true');
        expect(
            root.querySelector(slot('detail'))!.compareDocumentPosition(wrapper) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        cleanup();
        const meaningful = tile({ chart, chartDecorative: false });
        expect(meaningful.querySelector(slot('chart'))!.hasAttribute('aria-hidden')).toBe(false);
        cleanup();
        expect(tile({ size: 'summary', chart }).querySelector(slot('chart'))).toBeNull();
        cleanup();
        expect(tile().querySelector(slot('chart'))).toBeNull();
    });

    it('summary size draws no card', () => {
        const root = tile({ label: 'Labour', value: '3.5', unit: 'h', size: 'summary' });
        expect(root.getAttribute('data-size')).toBe('summary');
        for (const word of ['bg-card', 'ring-1', 'rounded-xl']) {
            expect(root.classList.contains(word), word).toBe(false);
        }
        expect(root.classList.contains('border-s')).toBe(true);
        expect(root.querySelector(slot('value'))!.classList.contains('text-base')).toBe(true);
    });

    it('lands the class and attributes on the root', () => {
        const root = tile({ className: 'extra', id: 'x' });
        expect(root.classList.contains('extra')).toBe(true);
        expect(root.id).toBe('x');
    });
});

describe('StatSummary', () => {
    it('draws the strip', () => {
        const { container } = render(
            <StatSummary id="strip">
                <StatTile label="Labour" value="3.5" unit="h" size="summary" />
                <StatTile label="Parts" value="61.40" size="summary" />
            </StatSummary>,
        );
        const root = container.firstElementChild!;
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
    const detailNode = () => (
        <RelativeTime
            datetime={new Date(Date.now() - 12 * 60_000).toISOString()}
            focusable={false}
        />
    );

    it('changes nothing when no new prop is given', () => {
        const root = tile({ label: 'Bench time', value: null });
        expect(root.querySelector(slot('value'))!.querySelector('.sr-only')?.textContent).toBe(
            'No data',
        );
        expect(root.querySelector(slot('detail'))).toBeNull();
    });

    it("reads a missing value with the caller's words", () => {
        const root = tile({ label: 'Bench time', value: null, noValueLabel: 'Not reported yet' });
        expect(root.querySelector(slot('value'))!.textContent).toBe('—Not reported yet');
        cleanup();
        const link = tile({
            label: 'Bench time',
            value: null,
            noValueLabel: 'Not reported yet',
            to: '/bench',
        });
        expect(link.getAttribute('aria-label')).toBe('Bench time, Not reported yet');
    });

    it("falls back to the contract's word for an empty noValueLabel, and ignores it with a value", () => {
        const empty = tile({ label: 'Bench time', value: null, noValueLabel: '' });
        expect(empty.querySelector(slot('value'))!.textContent).toBe('—No data');
        cleanup();
        const given = tile({
            label: 'Bench time',
            value: '31.5',
            noValueLabel: 'Not reported yet',
        });
        expect(given.querySelector(slot('value'))!.textContent).toBe('31.5');
    });

    it('draws 0 as a value, not as the dash', () => {
        expect(
            tile({ label: 'Jobs waiting', value: 0 }).querySelector(slot('value'))!.textContent,
        ).toBe('0');
    });

    it('draws a node in the detail line', () => {
        const root = tile({ label: 'Bench time', value: '31.5', unit: 'h', detail: detailNode() });
        expect(root.querySelector(slot('detail'))!.querySelector('time')).not.toBeNull();
    });

    it('draws no detail line for a null node', () => {
        const root = tile({ label: 'Bench time', value: '31.5', detail: null });
        expect(root.querySelector(slot('detail'))).toBeNull();
    });

    it("keeps a node detail out of an interactive tile's name", () => {
        const root = tile({
            label: 'Bench time',
            value: '31.5',
            unit: 'h',
            to: '/bench',
            detail: detailNode(),
        });
        expect(root.getAttribute('aria-label')).toBe('Bench time, 31.5 h');
        expect(root.querySelector('time')?.hasAttribute('tabindex')).toBe(false);
    });

    it('keeps a string detail in that name, as today', () => {
        const root = tile({
            label: 'Bench time',
            value: '31.5',
            unit: 'h',
            to: '/bench',
            detail: 'since Monday',
        });
        expect(root.getAttribute('aria-label')).toBe('Bench time, 31.5 h, since Monday');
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
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Waiting for parts</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="warning" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-warning/10 text-warning-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-warning"></span>Over target</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">9</dd></div></dl></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Overdue pick-ups</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="danger" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-destructive/10 text-destructive-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-destructive"></span>Act now</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">3</dd></div></dl></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Bikes ready</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="success" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-success/10 text-success-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-success"></span>On track</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">6</dd></div></dl></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Open jobs</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="info" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-info/10 text-info-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-info"></span>New</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">23</dd></div></dl></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Workshop temperature</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="neutral" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-muted text-foreground"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-muted-foreground"></span>Stale</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">18.5 <span data-slot="stat-tile-unit" class="text-[13px] font-semibold tracking-normal text-muted-foreground">°C</span></dd></div></dl></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Bench time</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="warning" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-warning/10 text-warning-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-warning"></span>Low</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">31.5 <span data-slot="stat-tile-unit" class="text-[13px] font-semibold tracking-normal text-muted-foreground">h</span></dd></div></dl><div data-slot="stat-tile-detail" class="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground"><span data-slot="stat-tile-trend" class="inline-flex"><span data-slot="badge" data-tone="success" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-success/10 text-success-on-wash"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-[11px]"><path d="M7 7h10v10"></path><path d="M7 17 17 7"></path></svg><span class="sr-only">Up </span>+2</span></span><span>since Monday</span></div></div>',
    '<a href="/jobs" aria-label="Waiting for parts, 9, Act now" data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10 hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span class="m-0 grid gap-1"><span class="grid gap-1"><span data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Waiting for parts</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="danger" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-destructive/10 text-destructive-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-destructive"></span>Act now</span></span></span><span data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">9</span></span></span></a>',
    '<button type="button" aria-label="Waiting for parts, 9, Over target" data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10 hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span class="m-0 grid gap-1"><span class="grid gap-1"><span data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Waiting for parts</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="warning" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-warning/10 text-warning-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-warning"></span>Over target</span></span></span><span data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">9</span></span></span></button>',
    '<div data-slot="stat-tile" data-size="summary" class="grid min-w-[140px] flex-1 content-start -ms-px border-s border-border px-3.5 py-2 text-start text-foreground no-underline first:ms-0 first:border-s-0"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-muted-foreground"><span>Waiting for parts</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="danger" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-destructive/10 text-destructive-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-destructive"></span>Act now</span></span></dt><dd data-slot="stat-tile-value" class="text-base font-bold tabular-nums">9</dd></div></dl></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Compressor pressure</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="neutral" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-muted text-foreground"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-muted-foreground"></span>Stale</span></span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground"><span aria-hidden="true">—</span><span class="sr-only">No data</span></dd></div></dl></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><span class="m-0 grid gap-1"><span class="grid gap-1"><span data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Open jobs</span><span data-slot="stat-tile-state" class="inline-flex shrink-0"><span data-slot="badge" data-tone="danger" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-destructive/10 text-destructive-on-wash"><span data-slot="badge-dot" aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-destructive"></span>Act now</span></span></span></span></span><div data-slot="stat-tile-error" role="alert" class="flex items-center gap-1.5 text-xs text-destructive"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5 shrink-0"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg>Could not load</div></div>',
    '<div data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10"><dl class="m-0 grid gap-1"><div class="grid gap-1"><dt data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Open jobs</span></dt><dd data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">23</dd></div></dl></div>',
];

describe('StatTile without valueTone', () => {
    // Fails if: a tile that does not opt in draws anything other than what it drew before.
    it('renders the markup it rendered before the prop existed', () => {
        BASE_CASES.forEach(({ press, ...props }, index) => {
            const { container, unmount } = render(
                <StatTile
                    {...(props as StatTileProps)}
                    {...(press ? { onPress: () => {} } : {})}
                />,
            );
            expect(container.innerHTML).toBe(BASE_HTML[index]);
            unmount();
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
    const value = (root: HTMLElement) => root.querySelector(slot('value')) as HTMLElement;

    // Fails if: a tone does not reach the value, or the card's ink is left beside it.
    it("inks the value in the state tone's ink", () => {
        for (const [tone, ink] of Object.entries(INK)) {
            const root = tile({
                value: 9,
                valueTone: true,
                state: { tone: tone as keyof typeof INK, label: 'Over target' },
            });
            expect(value(root).className).toContain(ink);
            expect(value(root).className).not.toContain('text-card-foreground');
            cleanup();
        }
    });

    // Fails if: the badge goes, so the tone would be carried by colour alone.
    it('keeps the badge, which carries the word', () => {
        const root = tile({ valueTone: true, state: { tone: 'danger', label: 'Act now' } });
        expect(root.querySelector(slot('state'))?.textContent).toBe('Act now');
    });

    // Fails if: a tile with no state is inked, or a tile that did not opt in is.
    it("keeps the card's ink without a state or without the prop", () => {
        expect(value(tile({ valueTone: true })).className).toContain('text-card-foreground');
        cleanup();
        const plain = tile({ state: { tone: 'danger', label: 'Act now' } });
        expect(value(plain).className).toContain('text-card-foreground');
        expect(value(plain).className).not.toContain('text-destructive-on-wash');
    });

    // Fails if: the summary size, which sits on the page, takes an ink no entry measures there.
    it('leaves the summary size alone', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const root = tile({
            size: 'summary',
            valueTone: true,
            state: { tone: 'danger', label: 'Act now' },
        });
        expect(value(root).className).toBe('text-base font-bold tabular-nums');
        vi.restoreAllMocks();
    });

    // Fails if: a summary given `valueTone` drops it without a word, warns twice under
    // StrictMode, or a tile warns.
    it('warns once when the summary size is given valueTone', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(
            <StrictMode>
                <StatTile
                    label="Open jobs"
                    value={9}
                    size="summary"
                    valueTone
                    state={{ tone: 'danger', label: 'Act now' }}
                />
            </StrictMode>,
        );
        expect(warn.mock.calls.map((call) => String(call[0]).split('\n')[0])).toEqual([
            expect.stringContaining('`summary`'),
        ]);
        cleanup();
        warn.mockClear();
        tile({ valueTone: true, state: { tone: 'danger', label: 'Act now' } });
        tile({ size: 'summary', state: { tone: 'danger', label: 'Act now' } });
        expect(warn).not.toHaveBeenCalled();
        vi.restoreAllMocks();
    });

    // Fails if: the root stops forwarding a consumer's ref.
    it("keeps a consumer's ref", () => {
        let node: HTMLElement | null = null;
        render(
            <StatTile
                ref={(element) => {
                    node = element;
                }}
                label="Open jobs"
                value={9}
                valueTone
                state={{ tone: 'warning', label: 'Over target' }}
            />,
        );
        expect(node).not.toBeNull();
        expect((node as unknown as HTMLElement).getAttribute('data-slot')).toBe('stat-tile');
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
    const classes = (el: HTMLElement) => el.className.split(' ');

    it('draws no edge without the prop, the root exactly as before', () => {
        expect(tile().className).toBe(ROOT);
    });

    for (const [tone, fill] of Object.entries(FILLS)) {
        it(`draws a 3px start edge in the ${tone} dot fill, with the start padding cut to 13px`, () => {
            expect(tile({ edge: tone as keyof typeof FILLS }).className).toBe(
                `${ROOT} border-s-[3px] ${fill} ps-[13px]`,
            );
        });
    }

    it('names the start side only, so a right-to-left page draws it on the right', () => {
        const { container } = render(
            <div dir="rtl">
                <StatTile label="Open jobs" value={4} edge="danger" />
            </div>,
        );
        const root = classes(container.querySelector<HTMLElement>('[data-slot="stat-tile"]')!);
        expect(root).toContain('border-s-[3px]');
        expect(root).toContain('ps-[13px]');
        expect(root.some((c) => /^(border-[lr]|pl-|pr-|border-x)/.test(c))).toBe(false);
    });

    it('keeps the edge on an interactive tile, beside the hover ground and the focus ring', () => {
        const root = classes(tile({ edge: 'warning', onPress: () => {} }));
        expect(root).toContain('border-s-warning');
        expect(root).toContain('focus-visible:ring-2');
        expect(root).toContain('ring-1');
    });

    it('draws no edge while loading or in error', () => {
        for (const state of [{ loading: true }, { error: 'Could not be loaded' }, { error: '' }]) {
            cleanup();
            const root = classes(tile({ edge: 'danger', ...state }));
            expect(root.filter((c) => c.startsWith('border-s') || c === 'ps-[13px]')).toEqual([]);
            expect(root).toContain('px-4');
        }
    });

    it('drives nothing else: the value keeps the card ink and no state badge is drawn', () => {
        const root = tile({ edge: 'danger' });
        expect(root.querySelector(slot('state'))).toBeNull();
        const value = classes(root.querySelector<HTMLElement>(slot('value'))!);
        expect(value).toContain('text-card-foreground');
        expect(value).not.toContain('text-destructive-on-wash');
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
    const classes = (el: HTMLElement) => el.className.split(' ');

    // Fails if: a part without an edge is drawn otherwise than before, `relative` included.
    it('leaves a part without the prop exactly as it was', () => {
        expect(tile({ size: 'summary' }).className).toBe(ROOT);
    });

    // Fails if: the divider goes, the padding moves or a tone takes another fill.
    for (const [tone, fill] of Object.entries(FILLS)) {
        it(`draws a bar in the ${tone} dot fill and keeps the divider and the padding`, () => {
            expect(tile({ size: 'summary', edge: tone as keyof typeof FILLS }).className).toBe(
                `${ROOT} ${BAR} ${fill}`,
            );
        });
    }

    it('draws a first, a middle and a last part of a strip the same', () => {
        const { container } = render(
            <StatSummary>
                {['Overdue', 'In work', 'Ready'].map((label) => (
                    <StatTile key={label} size="summary" label={label} value={4} edge="danger" />
                ))}
            </StatSummary>,
        );
        const parts = [...container.querySelectorAll('[data-slot="stat-tile"]')].map(
            (part) => part.className,
        );
        expect(parts).toEqual(Array(3).fill(`${ROOT} ${BAR} ${FILLS.danger}`));
    });

    it('keeps the hover ground and the focus ring of an interactive part', () => {
        const root = classes(tile({ size: 'summary', edge: 'warning', onPress: () => {} }));
        expect(root).toContain('before:border-s-warning');
        expect(root).toContain('hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]');
        expect(root).toContain('focus-visible:ring-2');
        expect(root).toContain('focus-visible:ring-offset-2');
    });

    it('draws no bar while loading or in error', () => {
        for (const state of [{ loading: true }, { error: 'Could not be loaded' }, { error: '' }]) {
            cleanup();
            const root = classes(tile({ size: 'summary', edge: 'danger', ...state }));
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
