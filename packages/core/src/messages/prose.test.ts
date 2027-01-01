import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enhanceProse, enhanceProseTable, type ProseEnhancement } from './prose';

// The module's promises, from its docblock: with `wrapTables` (content that arrived as an HTML
// string), a table not yet in a scroll box is put in one, and nothing else in the content is moved
// or replaced; without it no node is moved at all; a heading offset writes `aria-level` and
// `data-level` and takes back only what it wrote; a scroll box or a code block that overflows
// inline is a named focus stop and one that fits is not; without a `ResizeObserver` nothing is
// made a stop; every content change is read again.

const LABELS = { tableLabel: 'Table', codeLabel: 'Code' };
/** The options of content that arrived as an HTML string, which no framework tracks node by node. */
const HTML = { ...LABELS, wrapTables: true };

/** jsdom lays nothing out: each block's widths are set by hand. */
function widths(element: Element, scroll: number, client: number): void {
    Object.defineProperty(element, 'scrollWidth', { configurable: true, value: scroll });
    Object.defineProperty(element, 'clientWidth', { configurable: true, value: client });
}

/** A `ResizeObserver` that records what it watches and reports when told to. */
class FakeResizeObserver {
    static last: FakeResizeObserver | undefined;
    static all: FakeResizeObserver[] = [];
    readonly watched = new Set<Element>();
    constructor(private readonly callback: ResizeObserverCallback) {
        FakeResizeObserver.last = this;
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

let root: HTMLElement;
let enhancement: ProseEnhancement | undefined;

beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});

afterEach(() => {
    FakeResizeObserver.all = [];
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
            enhancement = enhanceProse(root, HTML);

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
            enhancement = enhanceProse(root, HTML);
            expect(root.innerHTML).toBe(before);
        });

        it('wraps a table the content gains later', async () => {
            enhancement = enhanceProse(root, HTML);
            root.innerHTML = '<table><tr><td>Rim</td></tr></table>';
            await mutationsRead();
            expect(wrappers()).toHaveLength(1);
        });

        it('moves no node at all without wrapTables: a table stays where it is, unboxed', async () => {
            root.innerHTML = '<p>Spoke tension</p><table><tr><td>700c</td></tr></table>';
            const before = root.innerHTML;
            enhancement = enhanceProse(root, LABELS);
            expect(root.innerHTML).toBe(before);

            root.append(root.ownerDocument.createElement('table'));
            await mutationsRead();
            expect(wrappers()).toHaveLength(0);
            enhancement.update({ ...LABELS, wrapTables: false });
            expect(wrappers()).toHaveLength(0);
        });

        it('reads a wrapTables getter on every pass, at the moment it touches the content', async () => {
            // The door as a framework hands it over: asked when a pass runs, never captured.
            let html = false;
            root.innerHTML = '<table><tr><td>Rim</td></tr></table>';
            enhancement = enhanceProse(root, { ...LABELS, wrapTables: () => html });
            expect(wrappers()).toHaveLength(0);

            // The content becomes a string, and the getter says so before the observer reads it.
            html = true;
            root.innerHTML = '<table><tr><td>Hub</td></tr></table>';
            await mutationsRead();
            expect(wrappers()).toHaveLength(1);

            // And back: a table placed while the getter says no is left where it was put.
            html = false;
            root.innerHTML = '';
            const placed = root.ownerDocument.createElement('table');
            root.append(placed);
            await mutationsRead();
            expect(placed.parentElement).toBe(root);
            expect(wrappers()).toHaveLength(0);
        });

        it('leaves a box it did not make to that box, without wrapTables', () => {
            root.innerHTML =
                '<div data-slot="prose-table"><table><tr><td>Hub</td></tr></table></div>';
            enhancement = enhanceProse(root, LABELS);
            const box = wrappers()[0]!;
            widths(box, 900, 320);
            FakeResizeObserver.last?.report(box);
            expect(box.hasAttribute('tabindex')).toBe(false);
            expect(FakeResizeObserver.last?.watched.has(box)).toBe(false);
        });

        it('wraps a table once, whatever the number of passes', () => {
            root.innerHTML = '<table><tr><td>Rim</td></tr></table>';
            enhancement = enhanceProse(root, HTML);
            enhancement.update(HTML);
            enhancement.update(HTML);
            // Read before any observer callback can run, and stop it: a pass that wrapped a boxed
            // table again would wake itself for ever, so the count is taken with a hard stop.
            const count = wrappers().length;
            const nested = root.querySelectorAll(
                '[data-slot="prose-table"] [data-slot="prose-table"]',
            );
            enhancement.destroy();
            enhancement = undefined;
            expect(count).toBe(1);
            expect(nested).toHaveLength(0);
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
            enhancement = enhanceProse(root, HTML);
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
            enhancement = enhanceProse(root, HTML);
            const watched = FakeResizeObserver.last!.watched;
            // Each block, and what is in it: a table can grow with no change to its box.
            expect([...watched].map((element) => element.tagName)).toEqual(['PRE', 'DIV', 'TABLE']);

            root.innerHTML = '<p>Nothing to scroll</p>';
            await mutationsRead();
            expect(watched.size).toBe(0);
        });

        it('reads a box again when its table grows, with no change to the box', () => {
            root.innerHTML = '<table><tr><td><img alt="Rim profile"></td></tr></table>';
            enhancement = enhanceProse(root, HTML);
            const box = wrappers()[0]!;
            const table = box.querySelector('table')!;
            expect(box.hasAttribute('tabindex')).toBe(false);
            // The picture loads: the table is wider, the box keeps its size and reports nothing.
            widths(box, 900, 320);
            FakeResizeObserver.last?.report(table);
            expect(box.getAttribute('tabindex')).toBe('0');
            expect(box.getAttribute('aria-label')).toBe('Table');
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

    describe('merge fields', () => {
        const FIELDS = [
            { token: 'first_name', label: 'First name' },
            { token: 'bike', label: 'Bike' },
            { token: 'total', label: 'Total' },
        ];
        const WORDS = { name: '{label}, field', unknown: '{token}, unknown field' };
        const NOTICE = '<p>Hello {{first_name}}, your {{bike}} is ready. Size {{frame_size}}.</p>';
        const chips = () => [...root.querySelectorAll('[data-type="merge-field"]')];

        it('wraps tokens with a list: a known label, an unknown token marked', () => {
            root.innerHTML = NOTICE;
            enhancement = enhanceProse(root, {
                ...HTML,
                mergeFields: FIELDS,
                mergeFieldWords: WORDS,
            });
            expect(chips().map((chip) => chip.getAttribute('data-token'))).toEqual([
                'first_name',
                'bike',
                'frame_size',
            ]);
            expect(chips()[1]?.querySelector('span[aria-hidden="true"]')?.textContent).toBe('Bike');
            expect(chips()[1]?.querySelector('[data-merge-field-name]')?.textContent).toBe(
                'Bike, field',
            );
            expect(chips()[2]?.hasAttribute('data-unknown')).toBe(true);
            expect(chips().every((chip) => chip.hasAttribute('data-prose-made'))).toBe(true);
        });

        it('draws the raw token with true', () => {
            root.innerHTML = '<p>Your {{bike}}</p>';
            enhancement = enhanceProse(root, {
                ...HTML,
                mergeFields: true,
                mergeFieldWords: WORDS,
            });
            expect(chips()[0]?.hasAttribute('data-raw')).toBe(true);
            expect(chips()[0]?.textContent).toBe('{{bike}}');
        });

        it('wraps nothing without the HTML door', () => {
            root.innerHTML = NOTICE;
            enhancement = enhanceProse(root, {
                ...LABELS,
                mergeFields: FIELDS,
                mergeFieldWords: WORDS,
            });
            expect(chips()).toHaveLength(0);
        });

        it('leaves inline code and a code block untouched', () => {
            root.innerHTML = '<p><code>{{bike}}</code></p><pre>{{total}}</pre>';
            enhancement = enhanceProse(root, {
                ...HTML,
                mergeFields: FIELDS,
                mergeFieldWords: WORDS,
            });
            expect(chips()).toHaveLength(0);
            expect(root.textContent).toBe('{{bike}}{{total}}');
        });

        it('draws a chip again when a label is renamed', () => {
            root.innerHTML = NOTICE;
            enhancement = enhanceProse(root, {
                ...HTML,
                mergeFields: FIELDS,
                mergeFieldWords: WORDS,
            });
            enhancement.update({
                ...HTML,
                mergeFields: [...FIELDS, { token: 'frame_size', label: 'Frame size' }].map(
                    (field) => (field.token === 'bike' ? { ...field, label: 'Bicycle' } : field),
                ),
                mergeFieldWords: WORDS,
            });
            expect(chips()[1]?.querySelector('span[aria-hidden="true"]')?.textContent).toBe(
                'Bicycle',
            );
            expect(chips()[2]?.hasAttribute('data-unknown')).toBe(false);
        });

        it('restores the text when the option is taken away, and leaves a chip of the content', () => {
            root.innerHTML =
                '<p>Your {{bike}}</p><p><span data-type="merge-field" data-token="own">own</span></p>';
            enhancement = enhanceProse(root, {
                ...HTML,
                mergeFields: FIELDS,
                mergeFieldWords: WORDS,
            });
            expect(chips()).toHaveLength(2);
            enhancement.update({ ...HTML });
            expect(root.querySelector('p')?.textContent).toBe('Your {{bike}}');
            expect(chips()).toHaveLength(1);
            expect(chips()[0]?.getAttribute('data-token')).toBe('own');
        });

        it('keeps the content of a stored element that carries the mark of a made chip', () => {
            // The mark is a hook, not a proof: only a chip this module made is drawn again or
            // taken back, so stored HTML that carries it on an ordinary element keeps its words.
            const stored =
                '<p><span data-prose-made="" data-token="bike">Pick up on Friday</span></p>' +
                '<p><strong data-prose-made="">Paid</strong></p>';
            root.innerHTML = stored;
            enhancement = enhanceProse(root, {
                ...HTML,
                mergeFields: FIELDS,
                mergeFieldWords: WORDS,
            });
            expect(root.innerHTML).toBe(stored);
            enhancement.update({ ...HTML });
            expect(root.innerHTML).toBe(stored);
        });

        it('wraps a token that arrives after mount, and a second pass makes nothing', async () => {
            root.innerHTML = NOTICE;
            enhancement = enhanceProse(root, {
                ...HTML,
                mergeFields: FIELDS,
                mergeFieldWords: WORDS,
            });
            root.querySelector('p')?.append(' Total {{total}}');
            await mutationsRead();
            expect(chips().map((chip) => chip.getAttribute('data-token'))).toContain('total');
            // The pass that made the chip woke one more pass, which found nothing: no change left.
            await mutationsRead();
            const seen: MutationRecord[] = [];
            const watcher = new MutationObserver((records) => seen.push(...records));
            watcher.observe(root, { childList: true, subtree: true, characterData: true });
            enhancement.update({ ...HTML, mergeFields: FIELDS, mergeFieldWords: WORDS });
            await mutationsRead();
            watcher.disconnect();
            expect(seen).toEqual([]);
        });
    });

    it('stops reading the content once destroyed', async () => {
        enhancement = enhanceProse(root, { ...HTML, headingOffset: 1 });
        enhancement.destroy();
        root.innerHTML = '<h1>Stand</h1><table><tr><td>Rim</td></tr></table>';
        await mutationsRead();
        expect(root.querySelector('h1')?.hasAttribute('aria-level')).toBe(false);
        expect(wrappers()).toHaveLength(0);
    });

    it('adds no role and no attribute to the container itself', () => {
        root.innerHTML = '<h1>Stand</h1><pre>a</pre><table><tr><td>b</td></tr></table>';
        enhancement = enhanceProse(root, { ...HTML, headingOffset: 2 });
        expect([...root.attributes]).toEqual([]);
    });
});

describe('enhanceProseTable', () => {
    let box: HTMLElement;
    let table: HTMLTableElement;
    let stop: ReturnType<typeof enhanceProseTable> | undefined;

    beforeEach(() => {
        box = document.createElement('div');
        box.innerHTML = '<table><tr><td>700c</td></tr></table>';
        table = box.querySelector('table')!;
        document.body.append(box);
    });
    afterEach(() => {
        stop?.destroy();
        stop = undefined;
    });

    it('makes the box a named stop only while its table overflows', () => {
        stop = enhanceProseTable(box, { tableLabel: 'Table' });
        expect(box.hasAttribute('tabindex')).toBe(false);
        widths(box, 900, 320);
        FakeResizeObserver.last?.report(box);
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('role')).toBe('region');
        expect(box.getAttribute('aria-label')).toBe('Table');
        widths(box, 320, 320);
        FakeResizeObserver.last?.report(box);
        expect(box.hasAttribute('tabindex')).toBe(false);
        expect(box.hasAttribute('role')).toBe(false);
        expect(box.hasAttribute('aria-label')).toBe(false);
    });

    it('takes the caption for a name, and the label when there is none', () => {
        widths(box, 900, 320);
        stop = enhanceProseTable(box, { tableLabel: 'Table' });
        expect(box.getAttribute('aria-label')).toBe('Table');
        stop.update({ tableLabel: 'Tabelle' });
        expect(box.getAttribute('aria-label')).toBe('Tabelle');
        table.createCaption().textContent = 'Spoke tension';
        stop.update({ tableLabel: 'Tabelle' });
        expect(box.getAttribute('aria-label')).toBe('Spoke tension');
    });

    it('watches the table as well as the box, and a table that replaces it', async () => {
        stop = enhanceProseTable(box, { tableLabel: 'Table' });
        const watched = FakeResizeObserver.last!.watched;
        expect(watched.has(box)).toBe(true);
        expect(watched.has(table)).toBe(true);
        widths(box, 900, 320);
        FakeResizeObserver.last?.report(table);
        expect(box.getAttribute('tabindex')).toBe('0');

        const next = document.createElement('table');
        table.replaceWith(next);
        await mutationsRead();
        expect(watched.has(table)).toBe(false);
        expect(watched.has(next)).toBe(true);
    });

    it('moves nothing and adds nothing but the stop', () => {
        const before = box.innerHTML;
        widths(box, 900, 320);
        stop = enhanceProseTable(box, { tableLabel: 'Table' });
        expect(box.innerHTML).toBe(before);
        expect(box.firstElementChild).toBe(table);
    });

    it('stops reading once destroyed, and makes nothing a stop without a ResizeObserver', () => {
        stop = enhanceProseTable(box, { tableLabel: 'Table' });
        const observer = FakeResizeObserver.last!;
        stop.destroy();
        expect(observer.watched.size).toBe(0);
        stop = undefined;

        vi.stubGlobal('ResizeObserver', undefined);
        widths(box, 900, 320);
        stop = enhanceProseTable(box, { tableLabel: 'Table' });
        expect(box.hasAttribute('tabindex')).toBe(false);
    });
});
