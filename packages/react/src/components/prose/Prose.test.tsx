import { act, cleanup, render } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import {
    RICH_CONTENT_RULES,
    RICH_IMAGE_RULES,
    RICH_MENTION_RULES,
} from '../rich-editor/contentRules';
import { Prose } from './Prose';

installDomShims();

/** A `ResizeObserver` that records what it watches and reports when told to. */
class FakeResizeObserver {
    static last: FakeResizeObserver | undefined;
    readonly watched = new Set<Element>();
    constructor(private readonly callback: ResizeObserverCallback) {
        FakeResizeObserver.last = this;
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

/** jsdom lays nothing out: a block's widths are set by hand. */
function widths(element: Element, scroll: number, client: number): void {
    Object.defineProperty(element, 'scrollWidth', { configurable: true, value: scroll });
    Object.defineProperty(element, 'clientWidth', { configurable: true, value: client });
}

beforeEach(() => vi.stubGlobal('ResizeObserver', FakeResizeObserver));
afterEach(() => {
    cleanup();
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
            '[&_pre]:bg-code-surface',
            '[&_pre]:text-code-foreground',
            '[&_pre]:overflow-x-auto',
            '[&_pre_code]:bg-transparent',
            '[&_[data-slot=prose-table]]:overflow-x-auto',
            '[&_[data-slot=prose-table]]:ring-border',
            '[&_th]:bg-muted',
            '[&_th]:text-start',
            '[&_td]:border-t',
            "[&_[data-level='2']]:text-lg",
            '[&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-2',
            '[&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-offset-2',
        ]) {
            expect(classes.has(rule), rule).toBe(true);
        }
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
        FakeResizeObserver.last?.report(box);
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
        FakeResizeObserver.last?.report(pre);
        expect(pre.getAttribute('aria-label')).toBe('Code');
        widths(pre, 300, 300);
        FakeResizeObserver.last?.report(pre);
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
            FakeResizeObserver.last?.report(block);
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
        view.unmount();
        document.body.append(root);
        root.innerHTML = '<h1>Stand</h1>';
        await mutationsRead();
        expect(root.querySelector('h1')!.hasAttribute('aria-level')).toBe(false);
        root.remove();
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
