import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enhanceProse, type ProseEnhancement } from './prose';

// The module's promises, from its docblock: a table not yet in a scroll box is put in one, and
// nothing else in the content is moved or replaced; a heading offset writes `aria-level` and
// `data-level` and takes back only what it wrote; a scroll box or a code block that overflows
// inline is a named focus stop and one that fits is not; without a `ResizeObserver` nothing is
// made a stop; every content change is read again.

const LABELS = { tableLabel: 'Table', codeLabel: 'Code' };

/** jsdom lays nothing out: each block's widths are set by hand. */
function widths(element: Element, scroll: number, client: number): void {
    Object.defineProperty(element, 'scrollWidth', { configurable: true, value: scroll });
    Object.defineProperty(element, 'clientWidth', { configurable: true, value: client });
}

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

let root: HTMLElement;
let enhancement: ProseEnhancement | undefined;

beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});

afterEach(() => {
    enhancement?.destroy();
    enhancement = undefined;
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

/** A mutation observer reports after the current task's microtasks. */
const mutationsRead = () => new Promise((resolve) => setTimeout(resolve, 0));

const wrappers = () => [...root.querySelectorAll('[data-slot="prose-table"]')];

describe('enhanceProse', () => {
    describe('tables', () => {
        it('puts every table in a scroll box of its own, and moves nothing else', () => {
            root.innerHTML =
                '<p>Spoke tension</p><table><tr><td>700c</td></tr></table><table><tr><td>29in</td></tr></table>';
            const [first, second] = root.querySelectorAll('table');
            enhancement = enhanceProse(root, LABELS);

            expect(wrappers()).toHaveLength(2);
            expect(wrappers()[0]?.firstElementChild).toBe(first);
            expect(wrappers()[1]?.firstElementChild).toBe(second);
            // The same elements, in the same order, with nothing added but the two boxes.
            expect(root.children[0]?.tagName).toBe('P');
            expect(root.innerHTML).toBe(
                '<p>Spoke tension</p><div data-slot="prose-table"><table><tbody><tr><td>700c</td></tr></tbody></table></div><div data-slot="prose-table"><table><tbody><tr><td>29in</td></tr></tbody></table></div>',
            );
        });

        it('leaves a table alone that already sits in a scroll box', () => {
            root.innerHTML =
                '<div data-slot="prose-table"><table><tr><td>Hub</td></tr></table></div>';
            const before = root.innerHTML;
            enhancement = enhanceProse(root, LABELS);
            expect(root.innerHTML).toBe(before);
        });

        it('wraps a table the content gains later', async () => {
            enhancement = enhanceProse(root, LABELS);
            root.innerHTML = '<table><tr><td>Rim</td></tr></table>';
            await mutationsRead();
            expect(wrappers()).toHaveLength(1);
        });
    });

    describe('headings', () => {
        it('offsets without replacing', () => {
            root.innerHTML = '<h1>Wheel truing stand</h1><h3>Setting up</h3>';
            const [h1, h3] = root.querySelectorAll('h1, h3');
            enhancement = enhanceProse(root, { ...LABELS, headingOffset: 1 });

            expect(root.querySelector('h1')).toBe(h1);
            expect(h1?.getAttribute('aria-level')).toBe('2');
            expect(h1?.getAttribute('data-level')).toBe('2');
            expect(h3?.getAttribute('aria-level')).toBe('4');
            expect(h3?.getAttribute('data-level')).toBe('4');
        });

        it('caps the level at six', () => {
            root.innerHTML = '<h4>Gauge</h4><h6>Arms</h6>';
            enhancement = enhanceProse(root, { ...LABELS, headingOffset: 3 });
            const levels = [...root.querySelectorAll('h4, h6')].map((h) =>
                h.getAttribute('aria-level'),
            );
            expect(levels).toEqual(['6', '6']);
        });

        it('clamps the offset to 0..5, and reads a value that is not a number as 0', () => {
            root.innerHTML = '<h1>Stand</h1>';
            enhancement = enhanceProse(root, { ...LABELS, headingOffset: 9 });
            expect(root.querySelector('h1')?.getAttribute('aria-level')).toBe('6');
            enhancement.update({ ...LABELS, headingOffset: Number.NaN });
            expect(root.querySelector('h1')?.hasAttribute('aria-level')).toBe(false);
            enhancement.update({ ...LABELS, headingOffset: -2 });
            expect(root.querySelector('h1')?.hasAttribute('data-level')).toBe(false);
            enhancement.update({ ...LABELS, headingOffset: 1.7 });
            expect(root.querySelector('h1')?.getAttribute('aria-level')).toBe('2');
        });

        it('writes nothing with no offset, and takes back only what it wrote', () => {
            root.innerHTML = '<h2>Jaws</h2><h2 aria-level="3">Own level</h2>';
            const [ours, theirs] = root.querySelectorAll('h2');
            enhancement = enhanceProse(root, LABELS);
            expect(ours?.hasAttribute('aria-level')).toBe(false);
            expect(ours?.hasAttribute('data-level')).toBe(false);

            enhancement.update({ ...LABELS, headingOffset: 0 });
            expect(theirs?.getAttribute('aria-level')).toBe('3');

            enhancement.update({ ...LABELS, headingOffset: 2 });
            expect(ours?.getAttribute('aria-level')).toBe('4');
            enhancement.update({ ...LABELS, headingOffset: 0 });
            expect(ours?.hasAttribute('aria-level')).toBe(false);
            expect(ours?.hasAttribute('data-level')).toBe(false);
        });

        it('offsets a heading the content gains later', async () => {
            enhancement = enhanceProse(root, { ...LABELS, headingOffset: 1 });
            root.innerHTML = '<h2>Gauge arms</h2>';
            await mutationsRead();
            expect(root.querySelector('h2')?.getAttribute('aria-level')).toBe('3');
        });
    });

    describe('focus stops', () => {
        it('makes an overflowing table a named stop', () => {
            root.innerHTML =
                '<table><caption>Spoke tension</caption><tr><td>700c</td></tr></table><table><tr><td>29in</td></tr></table>';
            // The boxes exist once the enhancement has run; their widths are set, then reported.
            enhancement = enhanceProse(root, LABELS);
            const [captioned, plain] = wrappers();
            for (const box of [captioned, plain]) widths(box!, 900, 320);
            for (const box of [captioned, plain]) FakeResizeObserver.last?.report(box!);

            expect(captioned?.getAttribute('tabindex')).toBe('0');
            expect(captioned?.getAttribute('role')).toBe('region');
            expect(captioned?.getAttribute('aria-label')).toBe('Spoke tension');
            expect(plain?.getAttribute('aria-label')).toBe('Table');
        });

        it('makes an overflowing code block a named stop', () => {
            root.innerHTML = '<pre><code>stand set --gauge 1.0 --rim 700c</code></pre>';
            const pre = root.querySelector('pre')!;
            widths(pre, 600, 300);
            enhancement = enhanceProse(root, LABELS);

            expect(pre.getAttribute('tabindex')).toBe('0');
            expect(pre.getAttribute('role')).toBe('region');
            expect(pre.getAttribute('aria-label')).toBe('Code');
        });

        it('drops the stop when it fits', () => {
            root.innerHTML = '<pre><code>stand zero</code></pre>';
            const pre = root.querySelector('pre')!;
            widths(pre, 600, 300);
            enhancement = enhanceProse(root, LABELS);
            expect(pre.getAttribute('tabindex')).toBe('0');

            widths(pre, 300, 300);
            FakeResizeObserver.last?.report(pre);
            expect(pre.hasAttribute('tabindex')).toBe(false);
            expect(pre.hasAttribute('role')).toBe(false);
            expect(pre.hasAttribute('aria-label')).toBe(false);
        });

        it('adds no stop to a block that fits, and leaves a consumer’s own attributes', () => {
            root.innerHTML = '<pre tabindex="0" aria-label="Log">stand zero</pre>';
            const pre = root.querySelector('pre')!;
            widths(pre, 300, 300);
            enhancement = enhanceProse(root, LABELS);
            expect(pre.getAttribute('tabindex')).toBe('0');
            expect(pre.getAttribute('aria-label')).toBe('Log');
            expect(pre.hasAttribute('role')).toBe(false);
        });

        it('watches every block, and lets go of one that left the content', async () => {
            root.innerHTML = '<pre>a</pre><table><tr><td>b</td></tr></table>';
            enhancement = enhanceProse(root, LABELS);
            const watched = FakeResizeObserver.last!.watched;
            expect([...watched].map((element) => element.tagName)).toEqual(['PRE', 'DIV']);

            root.innerHTML = '<p>Nothing to scroll</p>';
            await mutationsRead();
            expect(watched.size).toBe(0);
        });

        it('renames a stop when the labels change', () => {
            root.innerHTML = '<pre>stand set --gauge 1.0</pre>';
            const pre = root.querySelector('pre')!;
            widths(pre, 600, 300);
            enhancement = enhanceProse(root, LABELS);
            enhancement.update({ tableLabel: 'Tabelle', codeLabel: 'Quelltext' });
            expect(pre.getAttribute('aria-label')).toBe('Quelltext');
        });

        it('makes nothing a stop without a ResizeObserver', () => {
            vi.stubGlobal('ResizeObserver', undefined);
            root.innerHTML = '<pre>stand set --gauge 1.0 --rim 700c</pre>';
            const pre = root.querySelector('pre')!;
            widths(pre, 600, 300);
            enhancement = enhanceProse(root, LABELS);
            expect(pre.hasAttribute('tabindex')).toBe(false);
        });
    });

    it('stops reading the content once destroyed', async () => {
        enhancement = enhanceProse(root, { ...LABELS, headingOffset: 1 });
        enhancement.destroy();
        root.innerHTML = '<h1>Stand</h1><table><tr><td>Rim</td></tr></table>';
        await mutationsRead();
        expect(root.querySelector('h1')?.hasAttribute('aria-level')).toBe(false);
        expect(wrappers()).toHaveLength(0);
    });

    it('adds no role and no attribute to the container itself', () => {
        root.innerHTML = '<h1>Stand</h1><pre>a</pre><table><tr><td>b</td></tr></table>';
        enhancement = enhanceProse(root, { ...LABELS, headingOffset: 2 });
        expect([...root.attributes]).toEqual([]);
    });
});
