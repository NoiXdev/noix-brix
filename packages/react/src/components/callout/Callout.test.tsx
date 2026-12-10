import { cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { stateToneClasses, stateToneEdgeClasses } from '../badge';
import { Callout } from './Callout';

afterEach(cleanup);

const TONES = ['neutral', 'info', 'success', 'warning', 'danger'] as const;

const part = (container: HTMLElement, name: string): HTMLElement | null =>
    container.querySelector(`[data-slot="${name}"]`);
const root = (container: HTMLElement): HTMLElement => part(container, 'callout')!;

/** The path data of the glyph, which is what tells one tone's drawing from another. */
const glyph = (container: HTMLElement): string =>
    [...part(container, 'callout-icon')!.querySelectorAll('path, circle')]
        .map((el) => el.getAttribute('d') ?? el.getAttribute('r'))
        .join('|');

describe('Callout', () => {
    it("draws each tone from the badge's maps", () => {
        for (const tone of TONES) {
            const { container } = render(<Callout tone={tone}>Body</Callout>);
            const classes = [...root(container).classList];
            for (const c of [
                ...stateToneClasses[tone].split(' '),
                ...stateToneEdgeClasses[tone].split(' '),
            ]) {
                expect(classes).toContain(c);
            }
            expect(root(container).getAttribute('data-tone')).toBe(tone);
            cleanup();
        }
    });

    it('defaults to info', () => {
        const { container } = render(<Callout>Body</Callout>);
        expect(root(container).getAttribute('data-tone')).toBe('info');
        expect(root(container).getAttribute('data-variant')).toBe('inline');
        expect(root(container).classList).toContain('text-primary-on-wash');
    });

    it('gives each tone its own glyph', () => {
        const drawn = TONES.map((tone) => {
            const { container } = render(<Callout tone={tone} />);
            const d = glyph(container);
            cleanup();
            return d;
        });
        expect(drawn.every(Boolean)).toBe(true);
        expect(new Set(drawn).size).toBe(TONES.length);
    });

    it('replaces the glyph from the icon slot', () => {
        const { container } = render(<Callout icon={<i data-testid="mine">!</i>} />);
        const icon = part(container, 'callout-icon')!;
        expect(icon.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(icon.querySelector('svg')).toBeNull();
    });

    it('hides the glyph', () => {
        const { container } = render(<Callout hideIcon>Body</Callout>);
        expect(part(container, 'callout-icon')).toBeNull();
        expect(container.querySelector('svg')).toBeNull();
    });

    it('draws the title as the element titleAs names', () => {
        const heading = render(<Callout title="Heads up" titleAs="h2" />);
        const h = part(heading.container, 'callout-title')!;
        expect(h.tagName).toBe('H2');
        expect(h.textContent).toBe('Heads up');
        cleanup();
        const plain = render(<Callout title="Heads up" />);
        const d = part(plain.container, 'callout-title')!;
        expect(d.tagName).toBe('DIV');
        expect([...d.classList]).toEqual(expect.arrayContaining(['block', 'font-bold']));
    });

    it('draws a node title as given', () => {
        const { container } = render(<Callout title={<em>From a node</em>} />);
        expect(part(container, 'callout-title')!.querySelector('em')).not.toBeNull();
    });

    it('draws title, body and actions only when given', () => {
        const bare = render(<Callout />);
        for (const name of [
            'callout-title',
            'callout-body',
            'callout-actions',
            'callout-dismiss',
        ]) {
            expect(part(bare.container, name)).toBeNull();
        }
        cleanup();
        const nothing = render(
            <Callout title={null} actions={false}>
                {null}
            </Callout>,
        );
        for (const name of ['callout-title', 'callout-body', 'callout-actions']) {
            expect(part(nothing.container, name)).toBeNull();
        }
        cleanup();
        const full = render(
            <Callout title="T" actions={<a href="#a">Go</a>}>
                Body
            </Callout>,
        );
        expect(part(full.container, 'callout-title')).not.toBeNull();
        expect(part(full.container, 'callout-body')!.textContent).toBe('Body');
        expect(part(full.container, 'callout-actions')!.textContent).toBe('Go');
    });

    it('has no role unless the caller gives one', () => {
        expect(root(render(<Callout />).container).getAttribute('role')).toBeNull();
        cleanup();
        expect(root(render(<Callout role="alert" />).container).getAttribute('role')).toBe('alert');
    });

    it('draws the dismiss control only when dismissible', () => {
        expect(part(render(<Callout />).container, 'callout-dismiss')).toBeNull();
        cleanup();
        const dismiss = part(render(<Callout dismissible />).container, 'callout-dismiss')!;
        expect(dismiss.tagName).toBe('BUTTON');
        expect(dismiss.getAttribute('type')).toBe('button');
    });

    it('names the dismiss control from the label contract', () => {
        const plain = render(<Callout dismissible />);
        expect(part(plain.container, 'callout-dismiss')!.getAttribute('aria-label')).toBe(
            'Dismiss notice',
        );
        cleanup();
        const given = render(
            <UiLabelsProvider labels={{ dismiss: 'Hinweis schließen' }}>
                <Callout dismissible />
            </UiLabelsProvider>,
        );
        expect(part(given.container, 'callout-dismiss')!.getAttribute('aria-label')).toBe(
            'Hinweis schließen',
        );
    });

    it('reports a dismissal and keeps no state', () => {
        const onDismiss = vi.fn();
        const { container } = render(
            <Callout dismissible title="Still here" onDismiss={onDismiss} />,
        );
        fireEvent.click(part(container, 'callout-dismiss')!);
        expect(onDismiss).toHaveBeenCalledTimes(1);
        expect(onDismiss.mock.calls[0]![0].nativeEvent).toBeInstanceOf(MouseEvent);
        expect(part(container, 'callout-title')).not.toBeNull();
        expect(root(container)).not.toBeNull();
    });

    it('lets the caller hide it through its own state', () => {
        function Host() {
            const [open, setOpen] = useState(true);
            return open ? <Callout dismissible onDismiss={() => setOpen(false)} /> : null;
        }
        const { container } = render(<Host />);
        fireEvent.click(part(container, 'callout-dismiss')!);
        expect(part(container, 'callout')).toBeNull();
    });

    it('draws the banner as a strip with one edge', () => {
        const { container } = render(
            <Callout variant="banner" dismissible title="T" actions="Go">
                Body
            </Callout>,
        );
        expect(root(container).getAttribute('data-variant')).toBe('banner');
        expect([...root(container).classList]).toEqual(
            expect.arrayContaining(['rounded-none', 'border-x-0', 'border-t-0', 'items-center']),
        );
        expect(root(container).classList).not.toContain('rounded-lg');
        expect([...part(container, 'callout-content')!.classList]).toEqual(
            expect.arrayContaining(['flex', 'flex-wrap', 'items-center']),
        );
        expect(part(container, 'callout-actions')!.classList).toContain('mt-0');
        expect(part(container, 'callout-icon')!.classList).toContain('mt-0');
        expect(part(container, 'callout-dismiss')!.classList).toContain('mt-0');
    });

    it('wraps long content and keeps the dismiss its size', () => {
        const { container } = render(<Callout dismissible />);
        expect([...part(container, 'callout-content')!.classList]).toEqual(
            expect.arrayContaining(['min-w-0', '[overflow-wrap:anywhere]']),
        );
        expect(part(container, 'callout-dismiss')!.classList).toContain('shrink-0');
        expect(part(container, 'callout-icon')!.classList).toContain('shrink-0');
    });

    it("gives a link the callout's ink", () => {
        const classes = [...root(render(<Callout />).container).classList];
        expect(classes).toEqual(
            expect.arrayContaining([
                '[&_a:not([data-slot=button])]:text-current',
                '[&_a:not([data-slot=button])]:underline',
                '[&_a:not([data-slot=button])]:font-semibold',
            ]),
        );
        // Nothing restyles what Button draws: every link rule skips its data-slot.
        expect(
            classes
                .filter((c) => c.startsWith('[&_a'))
                .every((c) => c.includes(':not([data-slot=button])')),
        ).toBe(true);
    });

    it('uses the focus recipe on the dismiss control', () => {
        const classes = [
            ...part(render(<Callout dismissible />).container, 'callout-dismiss')!.classList,
        ];
        expect(classes).toEqual(
            expect.arrayContaining([
                'outline-none',
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ]),
        );
    });

    it('takes a className and the rest from its consumer', () => {
        const { container } = render(<Callout className="rounded-xl mb-4" id="n" />);
        expect([...root(container).classList]).toEqual(
            expect.arrayContaining(['rounded-xl', 'mb-4']),
        );
        expect(root(container).classList).not.toContain('rounded-lg');
        expect(root(container).id).toBe('n');
    });
});

// Rendered by the component at the commit before the paragraph gap and the size scale, pinned
// verbatim. The gap fix changes exactly one thing in these bytes: the body's class gains
// `[:where(&>p+p)]:mt-1.5` (see FIXED below). Everything else is the base's markup.
const BASE_CASES: { props: Record<string, unknown>; body?: string[]; actions?: boolean }[] = [
    {
        props: { tone: 'warning', title: 'The air line is off this afternoon' },
        body: [
            'The compressor is being serviced from 14:00 to 16:00.',
            'Inflate tyres with the floor pump at bench 3.',
        ],
    },
    {
        props: { tone: 'info', title: 'Pick-ups move to the side door' },
        body: ['From Monday, collect finished bikes at the side door.'],
        actions: true,
    },
    { props: { tone: 'success', title: 'Saved' } },
    { props: { tone: 'danger', dismissible: true }, body: ['The card reader is offline.'] },
    { props: { tone: 'neutral', titleAs: 'h2', title: 'Notes' }, body: ['One.', 'Two.', 'Three.'] },
    {
        props: { tone: 'info', variant: 'banner', title: 'Closed on Sunday', dismissible: true },
        body: ['Open again on Monday.'],
        actions: true,
    },
    { props: { tone: 'warning', hideIcon: true }, body: ['No glyph here.'] },
];

const BASE_HTML = [
    '<div data-slot="callout" data-tone="warning" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-warning/10 text-warning-on-wash border-warning/40 rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><div data-slot="callout-title" class="block font-bold">The air line is off this afternoon</div><div data-slot="callout-body" class="not-first:mt-0.5"><p>The compressor is being serviced from 14:00 to 16:00.</p><p>Inflate tyres with the floor pump at bench 3.</p></div></div></div>',
    '<div data-slot="callout" data-tone="info" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-primary/10 text-primary-on-wash border-primary/40 rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><div data-slot="callout-title" class="block font-bold">Pick-ups move to the side door</div><div data-slot="callout-body" class="not-first:mt-0.5"><p>From Monday, collect finished bikes at the side door.</p></div><div data-slot="callout-actions" class="mt-2.5 flex flex-wrap items-center gap-3"><a href="#map">See the map</a></div></div></div>',
    '<div data-slot="callout" data-tone="success" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-success/10 text-success-on-wash border-success/40 rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><div data-slot="callout-title" class="block font-bold">Saved</div></div></div>',
    '<div data-slot="callout" data-tone="danger" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-destructive/10 text-destructive-on-wash border-destructive/40 rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><div data-slot="callout-body" class="not-first:mt-0.5"><p>The card reader is offline.</p></div></div><button type="button" data-slot="callout-dismiss" aria-label="Dismiss notice" class="-me-[5px] -mt-[3px] grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-current outline-none hover:bg-current/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div>',
    '<div data-slot="callout" data-tone="neutral" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-muted text-foreground border-border rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><h2 data-slot="callout-title" class="block font-bold">Notes</h2><div data-slot="callout-body" class="not-first:mt-0.5"><p>One.</p><p>Two.</p><p>Three.</p></div></div></div>',
    '<div data-slot="callout" data-tone="info" data-variant="banner" class="flex gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-primary/10 text-primary-on-wash border-primary/40 items-center rounded-none border-x-0 border-t-0 px-4 py-[9px]"><span data-slot="callout-icon" class="shrink-0 [&amp;_svg]:size-[18px] mt-0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere] flex flex-wrap items-center gap-x-3.5 gap-y-1"><div data-slot="callout-title" class="block font-bold">Closed on Sunday</div><div data-slot="callout-body" class="not-first:mt-0"><p>Open again on Monday.</p></div><div data-slot="callout-actions" class="flex flex-wrap items-center gap-3 mt-0"><a href="#map">See the map</a></div></div><button type="button" data-slot="callout-dismiss" aria-label="Dismiss notice" class="-me-[5px] grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-current outline-none hover:bg-current/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background mt-0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div>',
    '<div data-slot="callout" data-tone="warning" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-warning/10 text-warning-on-wash border-warning/40 rounded-lg px-3.5 py-3"><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><div data-slot="callout-body" class="not-first:mt-0.5"><p>No glyph here.</p></div></div></div>',
];

/** The base's markup with the one change the paragraph gap makes. */
const FIXED = (html: string) =>
    html
        .replace(
            'class="not-first:mt-0.5"',
            'class="not-first:mt-0.5 [:where(&amp;&gt;p+p)]:mt-1.5"',
        )
        .replace('class="not-first:mt-0"', 'class="[:where(&amp;&gt;p+p)]:mt-1.5 not-first:mt-0"');

describe('Callout as it was', () => {
    // Fails if: a callout that sets no size draws anything but the base's markup and the gap.
    it('renders the base markup, with the paragraph gap on the body', () => {
        BASE_CASES.forEach(({ props, body, actions }, index) => {
            const { container, unmount } = render(
                <Callout
                    {...(props as object)}
                    actions={actions ? <a href="#map">See the map</a> : undefined}
                >
                    {body ? body.map((text) => <p key={text}>{text}</p>) : undefined}
                </Callout>,
            );
            expect(container.innerHTML).toBe(FIXED(BASE_HTML[index]!));
            unmount();
        });
    });

    // Fails if: two paragraphs of a body run together again.
    it('spaces the paragraphs of a body', () => {
        const { container } = render(
            <Callout>
                <p>One.</p>
                <p>Two.</p>
            </Callout>,
        );
        expect(part(container, 'callout-body')!.className).toContain('[:where(&>p+p)]:mt-1.5');
    });
});

describe('Callout sizes', () => {
    afterEach(() => vi.restoreAllMocks());
    const sized = (props: Record<string, unknown>, withActions = false) =>
        render(
            <Callout
                title="Bench 2 is closed today"
                {...props}
                actions={withActions ? <a href="#map">See the map</a> : undefined}
            >
                <p>The truing stand is being recalibrated.</p>
                <p>Two.</p>
            </Callout>,
        ).container;
    const classes = (element: Element | null) => element!.className.split(' ');

    // Fails if: a size does not reach the part that carries it.
    it('draws lg and display', () => {
        const lg = sized({ size: 'lg' });
        expect(classes(root(lg))).toEqual(
            expect.arrayContaining(['text-[15px]', 'leading-normal', 'px-4.5', 'py-4', 'gap-3.5']),
        );
        expect(classes(root(lg))).not.toContain('text-[13px]');
        expect(classes(part(lg, 'callout-icon'))).toContain('[&_svg]:size-5');
        expect(classes(part(lg, 'callout-body'))).toContain('[:where(&>p+p)]:mt-2');
        cleanup();

        const display = sized({ size: 'display' });
        expect(classes(root(display))).toEqual(
            expect.arrayContaining([
                'text-[22px]',
                'leading-[1.4]',
                'rounded-[14px]',
                'px-7',
                'py-6',
            ]),
        );
        expect(classes(part(display, 'callout-title'))).toEqual(
            expect.arrayContaining(['font-heading', 'text-[28px]', 'font-bold']),
        );
        expect(classes(part(display, 'callout-icon'))).toContain('[&_svg]:size-8');
        expect(classes(part(display, 'callout-body'))).toContain('[:where(&>p+p)]:mt-3');
        expect(classes(part(display, 'callout-body'))).not.toContain('[:where(&>p+p)]:mt-1.5');
    });

    // Fails if: a wall screen draws controls nobody can press, or says nothing about dropping them.
    it('draws no actions and no dismiss at display, with one warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const display = sized({ size: 'display', dismissible: true }, true);
        expect(part(display, 'callout-actions')).toBeNull();
        expect(part(display, 'callout-dismiss')).toBeNull();
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`display`');
    });

    // Fails if: a display callout with nothing to drop warns all the same.
    it('warns about nothing at display without actions or dismiss', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        sized({ size: 'display' });
        expect(warn).not.toHaveBeenCalled();
    });

    // Fails if: a banner grows, or takes a size without a word.
    it('draws a banner at md, with one warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const banner = sized({ size: 'lg', variant: 'banner' });
        expect(classes(root(banner))).toContain('text-[13px]');
        expect(classes(root(banner))).not.toContain('text-[15px]');
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`banner`');
    });

    // Fails if: StrictMode's second run of the mount effect prints each warning again.
    it('warns once under StrictMode', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(
            <StrictMode>
                <Callout size="display" dismissible>
                    <p>Body</p>
                </Callout>
                <Callout size="lg" variant="banner">
                    <p>Body</p>
                </Callout>
            </StrictMode>,
        );
        expect(warn.mock.calls.map((call) => String(call[0]).split('\n')[0])).toEqual([
            expect.stringContaining('`display`'),
            expect.stringContaining('`banner`'),
        ]);
    });

    // Fails if: md draws anything but the callout without a size.
    it('draws md as the callout without a size', () => {
        const md = sized({ size: 'md' }).innerHTML;
        cleanup();
        expect(md).toBe(sized({}).innerHTML);
    });

    // Fails if: the root stops forwarding a consumer's ref.
    it("keeps a consumer's ref", () => {
        let node: HTMLDivElement | null = null;
        render(
            <Callout
                size="display"
                ref={(element) => {
                    node = element;
                }}
            >
                Body
            </Callout>,
        );
        expect((node as unknown as HTMLElement).getAttribute('data-slot')).toBe('callout');
    });
});
