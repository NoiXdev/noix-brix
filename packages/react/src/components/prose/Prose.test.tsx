import { act, cleanup, render } from '@testing-library/react';
import { Component, createRef, type ReactNode, StrictMode, startTransition, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import {
    RICH_CONTENT_RULES,
    RICH_IMAGE_RULES,
    RICH_MENTION_RULES,
    RICH_MERGE_FIELD_RULES,
} from './contentRules';
import { Prose } from './Prose';
import { ProseTable } from './ProseTable';

installDomShims();

/** A `ResizeObserver` that records what it watches and reports when told to. */
class FakeResizeObserver {
    static all: FakeResizeObserver[] = [];
    readonly watched = new Set<Element>();
    constructor(private readonly callback: ResizeObserverCallback) {
        FakeResizeObserver.all.push(this);
    }
    observe(target: Element) {
        this.watched.add(target);
    }
    unobserve(target: Element) {
        this.watched.delete(target);
    }
    disconnect() {
        this.watched.clear();
    }
    report(target: Element) {
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
}

/** Reports a resize of `target` to whichever observer watches it, as the browser would. */
function report(target: Element): void {
    for (const observer of FakeResizeObserver.all) {
        if (observer.watched.has(target)) observer.report(target);
    }
}

/** jsdom lays nothing out: a block's widths are set by hand. */
function widths(element: Element, scroll: number, client: number): void {
    Object.defineProperty(element, 'scrollWidth', { configurable: true, value: scroll });
    Object.defineProperty(element, 'clientWidth', { configurable: true, value: client });
}

beforeEach(() => vi.stubGlobal('ResizeObserver', FakeResizeObserver));
afterEach(() => {
    cleanup();
    FakeResizeObserver.all = [];
    vi.unstubAllGlobals();
});

const rootOf = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('[data-slot="prose"]')!;
const classesOf = (element: Element) => new Set((element.getAttribute('class') ?? '').split(/\s+/));

/** The editor's three rules written with a physical side, which Prose draws logically. */
const LOGICAL: Record<string, string> = {
    '[&_:is(ul,ol)]:pl-5': '[&_:is(ul,ol)]:ps-5',
    '[&_blockquote]:border-l-2': '[&_blockquote]:border-s-2',
    '[&_blockquote]:pl-3': '[&_blockquote]:ps-3',
};

/** A mutation observer reports after the current task's microtasks. */
const mutationsRead = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

describe('Prose', () => {
    it('keeps the content’s own structure: a div with the children, no role and no landmark', () => {
        const { container } = render(
            <Prose>
                <h2>Customer note</h2>
                <p>Collects on Friday.</p>
            </Prose>,
        );
        const root = rootOf(container);
        expect(root.tagName).toBe('DIV');
        expect(root.hasAttribute('role')).toBe(false);
        expect(root.innerHTML).toBe('<h2>Customer note</h2><p>Collects on Friday.</p>');
    });

    it('draws the editor’s rules, the three with a side in their logical spelling', () => {
        const classes = classesOf(rootOf(render(<Prose />).container));
        for (const rule of [RICH_CONTENT_RULES, RICH_MENTION_RULES, RICH_IMAGE_RULES]
            .join(' ')
            .split(' ')) {
            const drawn = LOGICAL[rule] ?? rule;
            expect(classes.has(drawn), drawn).toBe(true);
        }
        for (const physical of Object.keys(LOGICAL)) expect(classes.has(physical)).toBe(false);
    });

    it('draws its own additions: a fourth heading, a code block, a table box and its focus stop', () => {
        const classes = classesOf(rootOf(render(<Prose />).container));
        for (const rule of [
            'text-foreground',
            'max-w-[72ch]',
            'wrap-break-word',
            '[&_h4]:text-sm',
            '[&_pre]:bg-(--code-surface)',
            '[&_pre]:text-(--code-foreground)',
            '[&_pre]:overflow-x-auto',
            '[&_pre_code]:bg-transparent',
            '[&_[data-slot=prose-table]]:overflow-x-auto',
            '[&_[data-slot=prose-table]]:ring-border',
            '[&_th]:bg-muted',
            '[&_th]:text-start',
            '[&_td]:border-t',
            // A table the editor stored holds a paragraph in every cell: no margin there.
            '[&_:is(td,th)>p]:my-0',
            '[&_:is(td,th)]:align-top',
            // A link in a code block takes the block's ink, which reads on the code surface.
            '[&_pre_a]:text-inherit',
            "[&_[data-level='2']]:text-lg",
            '[&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-2',
            '[&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-offset-2',
        ]) {
            expect(classes.has(rule), rule).toBe(true);
        }
        // A cell wraps, as in the editor: stored tables hold sentences (issue #361).
        expect([...classes].filter((rule) => /^\[&_t[dh]\]:whitespace/.test(rule))).toEqual([]);
    });

    it('merges a consumer’s className, passes other props to the root and takes a ref', () => {
        const ref = createRef<HTMLDivElement>();
        const { container } = render(<Prose ref={ref} className="max-w-none" id="stand-readme" />);
        const root = rootOf(container);
        expect(classesOf(root).has('max-w-none')).toBe(true);
        expect(classesOf(root).has('max-w-[72ch]')).toBe(false);
        expect(root.id).toBe('stand-readme');
        expect(ref.current).toBe(root);
    });

    it('offsets without replacing', () => {
        const { container } = render(
            <Prose headingOffset={1}>
                <h1>Wheel truing stand</h1>
                <h3>Setting up</h3>
            </Prose>,
        );
        const h1 = container.querySelector('h1')!;
        expect(h1.getAttribute('aria-level')).toBe('2');
        expect(h1.getAttribute('data-level')).toBe('2');
        expect(container.querySelector('h3')!.getAttribute('aria-level')).toBe('4');
    });

    it('caps the level at six, and follows a change of the offset', () => {
        const view = render(
            <Prose headingOffset={5}>
                <h3>Gauge</h3>
            </Prose>,
        );
        const h3 = view.container.querySelector('h3')!;
        expect(h3.getAttribute('aria-level')).toBe('6');
        view.rerender(
            <Prose headingOffset={0}>
                <h3>Gauge</h3>
            </Prose>,
        );
        expect(h3.hasAttribute('aria-level')).toBe(false);
        expect(h3.hasAttribute('data-level')).toBe(false);
    });

    it('puts a table in a scroll box and makes it a named stop when it overflows', () => {
        const { container } = render(
            <Prose
                dangerouslySetInnerHTML={{
                    __html: '<table><caption>Spoke tension</caption><tr><td>700c</td></tr></table>',
                }}
            />,
        );
        const box = container.querySelector('[data-slot="prose-table"]')!;
        expect(box.firstElementChild?.tagName).toBe('TABLE');
        widths(box, 900, 320);
        report(box);
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('role')).toBe('region');
        expect(box.getAttribute('aria-label')).toBe('Spoke tension');
    });

    it('draws a child table as a plain table, and moves no node of it', () => {
        const { container } = render(
            <Prose>
                <p>Spokes</p>
                <table>
                    <tbody>
                        <tr>
                            <td>700c</td>
                        </tr>
                    </tbody>
                </table>
            </Prose>,
        );
        const root = rootOf(container);
        expect(container.querySelector('table')!.parentElement).toBe(root);
        expect(container.querySelector('[data-slot="prose-table"]')).toBeNull();
    });

    it('makes a child table in a ProseTable a named stop when it overflows', () => {
        const { container } = render(
            <Prose>
                <ProseTable>
                    <table>
                        <caption>Spoke tension</caption>
                        <tbody>
                            <tr>
                                <td>700c</td>
                            </tr>
                        </tbody>
                    </table>
                </ProseTable>
            </Prose>,
        );
        const box = container.querySelector('[data-slot="prose-table"]')!;
        expect(box.parentElement).toBe(rootOf(container));
        widths(box, 900, 320);
        report(box);
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('role')).toBe('region');
        expect(box.getAttribute('aria-label')).toBe('Spoke tension');
    });

    it('drops the stop when it fits', () => {
        const { container } = render(
            <Prose>
                <pre>
                    <code>stand set --gauge 1.0 --rim 700c</code>
                </pre>
            </Prose>,
        );
        const pre = container.querySelector('pre')!;
        widths(pre, 600, 300);
        report(pre);
        expect(pre.getAttribute('aria-label')).toBe('Code');
        widths(pre, 300, 300);
        report(pre);
        expect(pre.hasAttribute('tabindex')).toBe(false);
        expect(pre.hasAttribute('role')).toBe(false);
    });

    it('takes the names from the label contract', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ proseTable: 'Tabelle', proseCode: 'Quelltext' }}>
                <Prose
                    dangerouslySetInnerHTML={{
                        __html: '<pre>stand zero</pre><table><tr><td>Rim</td></tr></table>',
                    }}
                />
            </UiLabelsProvider>,
        );
        const pre = container.querySelector('pre')!;
        const box = container.querySelector('[data-slot="prose-table"]')!;
        for (const block of [pre, box]) {
            widths(block, 600, 300);
            report(block);
        }
        expect(pre.getAttribute('aria-label')).toBe('Quelltext');
        expect(box.getAttribute('aria-label')).toBe('Tabelle');
    });

    it('takes stored HTML, and reads it again when it changes', async () => {
        const view = render(
            <Prose headingOffset={1} dangerouslySetInnerHTML={{ __html: '<h1>Stand</h1>' }} />,
        );
        expect(view.container.querySelector('h1')!.getAttribute('aria-level')).toBe('2');

        view.rerender(
            <Prose
                headingOffset={1}
                dangerouslySetInnerHTML={{
                    __html: '<h2>Tension</h2><table><tr><td>700c</td></tr></table>',
                }}
            />,
        );
        await mutationsRead();
        expect(view.container.querySelector('h2')!.getAttribute('aria-level')).toBe('3');
        expect(view.container.querySelector('[data-slot="prose-table"] table')).not.toBeNull();
        expect(() => view.unmount()).not.toThrow();
    });

    it('reads the content once under StrictMode, and stops once unmounted', async () => {
        const view = render(
            <StrictMode>
                <Prose headingOffset={1} dangerouslySetInnerHTML={{ __html: '<h1>Stand</h1>' }} />
            </StrictMode>,
        );
        const root = rootOf(view.container);
        expect(root.querySelectorAll('[data-slot="prose-table"]')).toHaveLength(0);
        expect(root.querySelector('h1')!.getAttribute('aria-level')).toBe('2');

        // The enhancement the second mount builds is the one that reads later changes.
        view.rerender(
            <StrictMode>
                <Prose
                    headingOffset={1}
                    dangerouslySetInnerHTML={{ __html: '<h2>Tension</h2><pre>a</pre>' }}
                />
            </StrictMode>,
        );
        await mutationsRead();
        expect(root.querySelector('h2')!.getAttribute('aria-level')).toBe('3');
        view.unmount();
        document.body.append(root);
        root.innerHTML = '<h1>Stand</h1>';
        await mutationsRead();
        expect(root.querySelector('h1')!.hasAttribute('aria-level')).toBe(false);
        root.remove();
    });

    describe('a change of the children after mount', () => {
        // The sequences that once broke React's own commit: a node before a child table, a removed
        // table, one inserted before another, a keyed swap. Prose moves no node, so every one of
        // them is React's own update, with nothing caught by the boundary and no empty box left.
        class Boundary extends Component<{ children: ReactNode }, { error: unknown }> {
            state = { error: undefined as unknown };
            static getDerivedStateFromError(error: unknown) {
                return { error };
            }
            render() {
                return this.state.error === undefined ? this.props.children : <p>Broken</p>;
            }
        }

        function Host({
            lead = false,
            tail = false,
            tables = ['rim', 'hub'],
            boxed,
        }: {
            lead?: boolean;
            tail?: boolean;
            tables?: string[];
            boxed: boolean;
        }) {
            const tableOf = (key: string) => {
                const body = (
                    <tbody>
                        <tr>
                            <td>{key}</td>
                        </tr>
                    </tbody>
                );
                return boxed ? (
                    <ProseTable key={key}>
                        <table data-key={key}>{body}</table>
                    </ProseTable>
                ) : (
                    <table key={key} data-key={key}>
                        {body}
                    </table>
                );
            };
            return (
                <Boundary>
                    <Prose>
                        {lead ? <p>Lead</p> : null}
                        <table data-key="fixed">
                            <tbody>
                                <tr>
                                    <td>fixed</td>
                                </tr>
                            </tbody>
                        </table>
                        <p>Body</p>
                        {tables.map(tableOf)}
                        {tail ? <p>Tail</p> : null}
                    </Prose>
                </Boundary>
            );
        }

        const order = (container: HTMLElement) =>
            [...container.querySelectorAll('table')].map((table) => table.dataset.key);
        const emptyBoxes = (container: HTMLElement) =>
            [...container.querySelectorAll('[data-slot="prose-table"]')].filter(
                (box) => box.querySelector('table') === null,
            );
        const quiet = () => vi.spyOn(console, 'error').mockImplementation(() => {});

        for (const boxed of [false, true]) {
            const shape = boxed ? 'in ProseTable' : 'bare';
            it(`takes a node before a child table (${shape})`, async () => {
                const errors = quiet();
                const view = render(<Host boxed={boxed} />);
                await mutationsRead();
                view.rerender(<Host boxed={boxed} lead />);
                await mutationsRead();
                view.rerender(<Host boxed={boxed} lead tail />);
                await mutationsRead();
                expect(view.container.textContent).not.toContain('Broken');
                expect(view.container.textContent).toMatch(/^Lead/);
                expect(order(view.container)).toEqual(['fixed', 'rim', 'hub']);
                expect(emptyBoxes(view.container)).toEqual([]);
                expect(errors).not.toHaveBeenCalled();
            });

            it(`removes a table, and inserts one before another (${shape})`, async () => {
                const errors = quiet();
                const view = render(<Host boxed={boxed} />);
                await mutationsRead();
                view.rerender(<Host boxed={boxed} tables={['hub']} />);
                await mutationsRead();
                expect(order(view.container)).toEqual(['fixed', 'hub']);
                view.rerender(<Host boxed={boxed} tables={['rim', 'hub']} />);
                await mutationsRead();
                expect(view.container.textContent).not.toContain('Broken');
                expect(order(view.container)).toEqual(['fixed', 'rim', 'hub']);
                expect(emptyBoxes(view.container)).toEqual([]);
                expect(errors).not.toHaveBeenCalled();
            });

            it(`swaps two keyed tables (${shape})`, async () => {
                const errors = quiet();
                const view = render(<Host boxed={boxed} />);
                await mutationsRead();
                view.rerender(<Host boxed={boxed} tables={['hub', 'rim']} />);
                await mutationsRead();
                expect(view.container.textContent).not.toContain('Broken');
                expect(order(view.container)).toEqual(['fixed', 'hub', 'rim']);
                expect(emptyBoxes(view.container)).toEqual([]);
                expect(() => view.unmount()).not.toThrow();
                expect(errors).not.toHaveBeenCalled();
            });
        }
    });

    describe('a door that changes in an update React does not flush at once', () => {
        // Stored HTML that arrives or goes while children are drawn in the same position, in an
        // ordinary update: a `setState` from a timer, or a transition. The mutation observer is a
        // microtask, so it reads the new content before any passive effect runs; the door has to
        // be what was committed by then, or a table React placed is boxed and React's next
        // update cannot find it. `act` would flush the effects first and hide that, so these run
        // on a plain root.
        class Boundary extends Component<{ children: ReactNode }, { error: unknown }> {
            state = { error: undefined as unknown };
            static getDerivedStateFromError(error: unknown) {
                return { error };
            }
            render() {
                return this.state.error === undefined ? this.props.children : <p>Broken</p>;
            }
        }

        const STORED = '<table><tbody><tr><td>Stored</td></tr></tbody></table>';
        type State = { html: boolean; lead: boolean; table: boolean };
        let setState: (next: State) => void = () => {};

        function Host() {
            const [state, set] = useState<State>({ html: true, lead: false, table: true });
            setState = set;
            return state.html ? (
                <Prose dangerouslySetInnerHTML={{ __html: STORED }} />
            ) : (
                <Prose>
                    {state.lead ? <p>Lead</p> : null}
                    {state.table ? (
                        <table data-key="placed">
                            <tbody>
                                <tr>
                                    <td>Placed</td>
                                </tr>
                            </tbody>
                        </table>
                    ) : null}
                    <p>Body</p>
                </Prose>
            );
        }

        const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 20));
        /** Waits on a real timer until React has committed `done`, then for the observer's pass. */
        async function until(done: () => boolean): Promise<void> {
            for (let waited = 0; !done() && waited < 5000; waited += 10) {
                await new Promise((resolve) => setTimeout(resolve, 10));
            }
            await settle();
        }
        const flag = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
        let before: boolean | undefined;
        beforeEach(() => {
            before = flag.IS_REACT_ACT_ENVIRONMENT;
            flag.IS_REACT_ACT_ENVIRONMENT = false;
        });
        afterEach(() => {
            flag.IS_REACT_ACT_ENVIRONMENT = before;
        });

        const lanes: [string, (next: State) => void, boolean][] = [
            ['a setState from a timer', (next) => setTimeout(() => setState(next), 0), false],
            [
                'a transition',
                (next) => setTimeout(() => startTransition(() => setState(next)), 0),
                false,
            ],
            [
                'a setState from a timer, StrictMode',
                (next) => setTimeout(() => setState(next), 0),
                true,
            ],
        ];

        for (const [lane, update, strict] of lanes) {
            it(`leaves a table React placed where it is, and takes the next change (${lane})`, async () => {
                const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
                const host = document.createElement('div');
                document.body.append(host);
                const root = createRoot(host);
                const tree = (
                    <Boundary>
                        <Host />
                    </Boundary>
                );
                root.render(strict ? <StrictMode>{tree}</StrictMode> : tree);
                const prose = () => host.querySelector<HTMLElement>('[data-slot="prose"]');
                const broken = () => (host.textContent ?? '').includes('Broken');
                await until(() => prose() !== null);
                expect(prose()!.querySelector('[data-slot="prose-table"] table')).not.toBeNull();

                update({ html: false, lead: false, table: true });
                await until(() => broken() || host.querySelector('[data-key="placed"]') !== null);
                const placed = host.querySelector('table[data-key="placed"]')!;
                expect(placed.parentElement).toBe(prose());
                expect(host.querySelectorAll('[data-slot="prose-table"]')).toHaveLength(0);

                // The following change is React's own, and finds every node where it put it.
                update({ html: false, lead: true, table: true });
                await until(() => broken() || /^Lead/.test(prose()?.textContent ?? ''));
                expect(host.textContent).not.toContain('Broken');
                expect(prose()!.textContent).toMatch(/^Lead/);
                expect(host.querySelector('table[data-key="placed"]')!.parentElement).toBe(prose());

                update({ html: false, lead: true, table: false });
                await until(() => broken() || host.querySelector('table') === null);
                expect(host.textContent).not.toContain('Broken');
                expect(host.querySelector('table')).toBeNull();

                // And back to stored HTML, whose table is boxed again.
                update({ html: true, lead: true, table: false });
                await until(() => broken() || (host.textContent ?? '').includes('Stored'));
                expect(prose()!.querySelector('[data-slot="prose-table"] table')).not.toBeNull();
                expect(host.textContent).not.toContain('Broken');

                root.unmount();
                host.remove();
                expect(errors).not.toHaveBeenCalled();
            });
        }

        // Stored HTML loaded after the page is drawn: the door starts closed and opens later.
        let setBody: (next: string | undefined) => void = () => {};
        function Loaded({ initial }: { initial: string | undefined }) {
            const [body, set] = useState(initial);
            setBody = set;
            return (
                <Prose
                    dangerouslySetInnerHTML={body === undefined ? undefined : { __html: body }}
                />
            );
        }

        async function drawLoaded(initial: string | undefined) {
            const host = document.createElement('div');
            document.body.append(host);
            const root = createRoot(host);
            root.render(<Loaded initial={initial} />);
            await until(() => host.querySelector('[data-slot="prose"]') !== null);
            const boxed = () => host.querySelectorAll('[data-slot="prose-table"] table').length;
            // Waits until the root holds what `next` parses to, then for the observer's pass.
            const later = async (next: string | undefined) => {
                const parsed = document.createElement('div');
                parsed.innerHTML = next ?? '';
                setTimeout(() => setBody(next), 0);
                await until(() => host.textContent === parsed.textContent);
            };
            return { host, root, boxed, later };
        }

        it('boxes the tables of HTML that arrives after mount, and of every later string', async () => {
            const { host, root, boxed, later } = await drawLoaded(undefined);
            expect(host.querySelector('[data-slot="prose"]')!.innerHTML).toBe('');
            await later(STORED);
            expect(boxed()).toBe(1);
            await later(`${STORED}<p>Collects on Friday.</p>`);
            expect(boxed()).toBe(1);
            root.unmount();
            host.remove();
        });

        it('boxes them again after the HTML went away and came back (string, undefined, string)', async () => {
            const { host, root, boxed, later } = await drawLoaded(STORED);
            expect(boxed()).toBe(1);
            await later(undefined);
            expect(host.querySelector('table')).toBeNull();
            await later(STORED);
            expect(boxed()).toBe(1);
            root.unmount();
            host.remove();
        });
    });

    it('renders its content on a server and writes nothing', () => {
        const markup = renderToString(
            <Prose headingOffset={1}>
                <h1>Wheel truing stand</h1>
            </Prose>,
        );
        expect(markup).toContain('data-slot="prose"');
        expect(markup).toContain('<h1>Wheel truing stand</h1>');
        expect(markup).not.toContain('aria-level');
    });
});

describe('RICH_MENTION_RULES', () => {
    // Fails if: the mention atom leaves the info tone, or draws it from the primary family.
    it('draws the mention atom in the info tone', () => {
        const tokens = RICH_MENTION_RULES.split(' ');
        expect(tokens).toContain('[&_[data-type=mention]]:bg-info/10');
        expect(tokens).toContain('[&_[data-type=mention]]:text-info-on-wash');
        expect(tokens.some((token) => token.includes('primary'))).toBe(false);
    });
});

describe('merge fields', () => {
    const FIELDS = [
        { token: 'first_name', label: 'First name', group: 'Customer' },
        { token: 'bike', label: 'Bike', group: 'Job' },
        { token: 'total', label: 'Total', group: 'Job' },
    ];
    const NOTICE = '<p>Hello {{first_name}}, your {{bike}} is ready. Size {{frame_size}}.</p>';
    const chipsOf = (container: HTMLElement) => [
        ...container.querySelectorAll('[data-type="merge-field"]'),
    ];
    const shown = (chip: Element | undefined) =>
        chip?.querySelector('span[aria-hidden="true"]')?.textContent;

    it('draws chips with labels, and marks the token the list does not hold', async () => {
        const { container } = render(
            <Prose mergeFields={FIELDS} dangerouslySetInnerHTML={{ __html: NOTICE }} />,
        );
        await mutationsRead();
        const chips = chipsOf(container);
        expect(chips.map((chip) => chip.getAttribute('data-token'))).toEqual([
            'first_name',
            'bike',
            'frame_size',
        ]);
        expect(shown(chips[1])).toBe('Bike');
        expect(chips[1]?.querySelector('[data-merge-field-name]')?.textContent).toBe('Bike, field');
        expect(chips[2]?.hasAttribute('data-unknown')).toBe(true);
        expect(chips[2]?.querySelector('[data-merge-field-name]')?.textContent).toBe(
            'frame_size, unknown field',
        );
    });

    it('draws the token itself with true', async () => {
        const { container } = render(
            <Prose mergeFields dangerouslySetInnerHTML={{ __html: NOTICE }} />,
        );
        await mutationsRead();
        expect(chipsOf(container)[1]?.hasAttribute('data-raw')).toBe(true);
        expect(chipsOf(container)[1]?.textContent).toBe('{{bike}}');
    });

    it('keeps the text as stored without the prop', async () => {
        const { container } = render(<Prose dangerouslySetInnerHTML={{ __html: NOTICE }} />);
        await mutationsRead();
        expect(chipsOf(container)).toHaveLength(0);
        expect(container.textContent).toContain('{{first_name}}');
    });

    it('leaves children as they are', async () => {
        const { container } = render(
            <Prose mergeFields={FIELDS}>
                <p>Your {'{{bike}}'} is ready.</p>
            </Prose>,
        );
        await mutationsRead();
        expect(chipsOf(container)).toHaveLength(0);
        expect(container.textContent).toBe('Your {{bike}} is ready.');
    });

    it('draws a chip again when its label changes', async () => {
        const html = { __html: NOTICE };
        const { container, rerender } = render(
            <Prose mergeFields={FIELDS} dangerouslySetInnerHTML={html} />,
        );
        await mutationsRead();
        rerender(
            <Prose
                mergeFields={FIELDS.map((field) =>
                    field.token === 'bike' ? { ...field, label: 'Bicycle' } : field,
                )}
                dangerouslySetInnerHTML={html}
            />,
        );
        await mutationsRead();
        expect(shown(chipsOf(container)[1])).toBe('Bicycle');
    });

    it('renders the HTML as given on a server', () => {
        const markup = renderToString(
            <Prose mergeFields={FIELDS} dangerouslySetInnerHTML={{ __html: NOTICE }} />,
        );
        expect(markup).toContain('Hello {{first_name}}, your {{bike}}');
        expect(markup).not.toContain('data-token');
    });

    it('draws every utility of the chip on its root', () => {
        const { container } = render(<Prose mergeFields={FIELDS} />);
        const classes = classesOf(rootOf(container));
        for (const token of RICH_MERGE_FIELD_RULES.split(' ')) expect(classes).toContain(token);
    });
});
