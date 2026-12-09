import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { provideUiLabels } from '../../labels';
import ChangeDiff from './ChangeDiff.vue';
import type { ChangeEntry } from './changeEntry';

const mounted: VueWrapper[] = [];

/** Every observer the page made, so a suite can say "the element's size changed". */
const observers: Observer[] = [];
class Observer {
    targets: Element[] = [];
    constructor(public callback: () => void) {
        observers.push(this);
    }
    observe(target: Element): void {
        this.targets.push(target);
    }
    unobserve(target: Element): void {
        this.targets = this.targets.filter((el) => el !== target);
    }
    disconnect(): void {}
}

/** The heights a value wrapper reports, in place of a layout engine. */
const heights = { scroll: 0, client: 0 };
const proto = HTMLElement.prototype;
const original = {
    scroll: Object.getOwnPropertyDescriptor(proto, 'scrollHeight'),
    client: Object.getOwnPropertyDescriptor(proto, 'clientHeight'),
};

beforeEach(() => {
    observers.length = 0;
    heights.scroll = 0;
    heights.client = 0;
    vi.stubGlobal('ResizeObserver', Observer);
    Object.defineProperty(proto, 'scrollHeight', {
        configurable: true,
        get(this: HTMLElement) {
            return this.dataset.slot === 'change-diff-values' ? heights.scroll : 0;
        },
    });
    Object.defineProperty(proto, 'clientHeight', {
        configurable: true,
        get(this: HTMLElement) {
            return this.dataset.slot === 'change-diff-values' ? heights.client : 0;
        },
    });
});
afterEach(() => {
    vi.unstubAllGlobals();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    for (const key of ['scrollHeight', 'clientHeight'] as const) {
        const saved = original[key === 'scrollHeight' ? 'scroll' : 'client'];
        if (saved) Object.defineProperty(proto, key, saved);
        else Reflect.deleteProperty(proto, key);
    }
});

const CHANGES: ChangeEntry[] = [
    { field: 'Status', before: 'Waiting for part', after: 'Ready' },
    { field: 'Quote', before: '84.00', after: '96.50' },
    { field: 'Pick-up note', before: 'Call before noon', after: null },
    { field: 'Mechanic', before: undefined, after: 'Pavel Idris' },
    {
        field: 'Parts',
        list: {
            kept: ['Chain, 11-speed'],
            removed: ['Brake pads, front'],
            added: ['Inner tube 700c'],
        },
    },
];

function mountDiff(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(ChangeDiff, {
        props: { changes: CHANGES, ...props },
        slots: slots as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const root = (): HTMLElement | null => document.querySelector('[data-slot="change-diff"]');
const rows = (): HTMLElement[] => [
    ...document.querySelectorAll<HTMLElement>('[data-slot="change-diff-row"]'),
];
const row = (field: string): HTMLElement =>
    rows().find((el) => el.querySelector('dt')!.textContent === field)!;
const toggle = (): HTMLButtonElement | null =>
    document.querySelector('[data-slot="change-diff-toggle"]');
const text = (el: Element): string => el.textContent!.replace(/\s+/g, ' ').trim();

describe('ChangeDiff', () => {
    it('draws one dt and dd per change in a dl', () => {
        mountDiff();
        const dl = document.querySelector('dl')!;
        expect(dl.getAttribute('data-slot')).toBe('change-diff-list');
        expect(rows()).toHaveLength(5);
        for (const item of rows()) {
            expect(item.tagName).toBe('DIV');
            expect([...item.children].map((el) => el.tagName)).toEqual(['DT', 'DD']);
            expect(item.querySelector('dt')!.getAttribute('data-slot')).toBe('change-diff-field');
            expect(item.querySelector('dd')!.getAttribute('data-slot')).toBe('change-diff-change');
        }
        expect(rows().map((el) => el.querySelector('dt')!.textContent)).toEqual([
            'Status',
            'Quote',
            'Pick-up note',
            'Mechanic',
            'Parts',
        ]);
    });

    it('strikes the old value and sets the new one in weight 600', () => {
        mountDiff();
        const before = row('Status').querySelector('del')!;
        const after = row('Status').querySelector('ins')!;
        expect(before.getAttribute('data-slot')).toBe('change-diff-before');
        expect(before.textContent).toBe('Waiting for part');
        expect(before.className).toContain('line-through');
        expect(before.className).toContain('text-muted-foreground');
        expect(after.getAttribute('data-slot')).toBe('change-diff-after');
        expect(after.textContent).toBe('Ready');
        expect(after.className).toContain('font-semibold');
        expect(after.className).toContain('text-foreground');
        expect(after.className).toContain('no-underline');
    });

    it('says from and to in hidden words', () => {
        mountDiff();
        const dd = row('Status').querySelector('dd')!;
        expect(text(dd)).toBe('from Waiting for part to Ready');
        const hidden = [...dd.querySelectorAll('.sr-only')].map((el) => el.textContent!.trim());
        expect(hidden).toEqual(['from', 'to']);
    });

    it('hides the arrow from assistive technology', () => {
        mountDiff();
        const arrow = row('Status').querySelector('[data-slot="change-diff-arrow"]')!;
        expect(arrow.tagName.toLowerCase()).toBe('svg');
        expect(arrow.getAttribute('aria-hidden')).toBe('true');
    });

    it('prints empty for a removed or an added value', () => {
        mountDiff({
            changes: [
                { field: 'A', before: 'x', after: null },
                { field: 'B', before: 'x', after: undefined },
                { field: 'C', before: 'x', after: '' },
                { field: 'D', before: null, after: 'y' },
                { field: 'E', before: undefined, after: 'y' },
                { field: 'F', before: '', after: 'y' },
            ],
        });
        for (const field of ['A', 'B', 'C']) {
            const empty = row(field).querySelector('[data-slot="change-diff-empty"]')!;
            expect(empty.textContent).toBe('empty');
            expect(empty.className).toContain('italic');
            // The empty word sits where the new value would be.
            expect(text(row(field).querySelector('dd')!)).toBe('from x to empty');
        }
        for (const field of ['D', 'E', 'F']) {
            expect(row(field).querySelector('[data-slot="change-diff-empty"]')!.textContent).toBe(
                'empty',
            );
            expect(text(row(field).querySelector('dd')!)).toBe('from empty to y');
        }
        expect(root()!.textContent).not.toContain('—');
    });

    it('draws nothing for an unchanged entry', () => {
        mountDiff({
            changes: [
                { field: 'Same', before: 'a', after: 'a' },
                { field: 'Neither', before: null, after: '' },
                { field: 'Nothing' },
                { field: 'No list change', list: { kept: ['a'], removed: [], added: [] } },
                { field: 'Empty list', list: {} },
                { field: 'Changed', before: 'a', after: 'b' },
            ],
        });
        expect(rows().map((el) => el.querySelector('dt')!.textContent)).toEqual(['Changed']);
    });

    it('renders nothing when every entry is unchanged', () => {
        const wrapper = mountDiff({
            changes: [
                { field: 'Same', before: 'a', after: 'a' },
                { field: 'Neither', before: null, after: null },
            ],
        });
        expect(root()).toBeNull();
        expect(document.querySelector('dl')).toBeNull();
        expect(wrapper.element.nodeType).toBe(8);
        mountDiff({ changes: [] });
        expect(root()).toBeNull();
    });

    it('draws a list change with signs and hidden words', () => {
        mountDiff();
        const dd = row('Parts').querySelector('dd')!;
        expect(text(dd)).toContain('Chain, 11-speed');
        expect(text(dd)).toContain('removed Brake pads, front');
        expect(text(dd)).toContain('added Inner tube 700c');
        const removed = dd.querySelector('del')!;
        const added = dd.querySelector('ins')!;
        expect(removed.querySelector('[aria-hidden="true"]')!.textContent!.trim()).toBe('−');
        expect(added.querySelector('[aria-hidden="true"]')!.textContent!.trim()).toBe('+');
        expect(removed.querySelector('.sr-only')!.textContent!.trim()).toBe('removed');
        expect(added.querySelector('.sr-only')!.textContent!.trim()).toBe('added');
        const dots = [...dd.querySelectorAll('[aria-hidden="true"]')].filter(
            (el) => el.textContent === '·',
        );
        expect(dots).toHaveLength(2);
        // No arrow and no from or to in a list.
        expect(dd.querySelector('[data-slot="change-diff-arrow"]')).toBeNull();
        expect(text(dd)).not.toContain('from');
        // A kept item is plain ink, not struck and not bold.
        const kept = [...dd.querySelectorAll('span')].find(
            (el) => el.textContent === 'Chain, 11-speed',
        )!;
        expect(kept.className).toContain('text-foreground');
        expect(kept.className).not.toContain('line-through');
    });

    it('lets a list win over before and after', () => {
        mountDiff({
            changes: [
                { field: 'Parts', before: 'a', after: 'b', list: { added: ['Inner tube 700c'] } },
            ],
        });
        expect(text(row('Parts').querySelector('dd')!)).not.toContain('from');
        expect(text(row('Parts').querySelector('dd')!)).toContain('added Inner tube 700c');
    });

    it('collapses a long value to two lines with Show more', async () => {
        heights.scroll = 120;
        heights.client = 40;
        mountDiff({
            changes: [
                { field: 'Work done', before: 'Replaced the chain.', after: 'x '.repeat(80) },
            ],
        });
        await flushPromises();
        const values = row('Work done').querySelector<HTMLElement>(
            '[data-slot="change-diff-values"]',
        )!;
        expect(values.className).toContain('line-clamp-2');
        const button = toggle()!;
        expect(button).not.toBeNull();
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.textContent!.trim()).toBe('Show more');
        button.click();
        await flushPromises();
        expect(values.className).not.toContain('line-clamp-2');
        expect(toggle()!.getAttribute('aria-expanded')).toBe('true');
        expect(toggle()!.textContent!.trim()).toBe('Show less');
        // The lifted clamp is not measured as fitting: the toggle stays so it can be put back.
        toggle()!.click();
        await flushPromises();
        expect(values.className).toContain('line-clamp-2');
        expect(toggle()!.textContent!.trim()).toBe('Show more');
    });

    it('offers a toggle only to the row that is cut', async () => {
        heights.scroll = 120;
        heights.client = 40;
        mountDiff({
            changes: [
                { field: 'Work done', before: 'a', after: 'b' },
                { field: 'Status', before: 'c', after: 'd' },
            ],
        });
        await flushPromises();
        expect(document.querySelectorAll('[data-slot="change-diff-toggle"]')).toHaveLength(2);
        // Now only the second value fits.
        heights.scroll = 40;
        for (const observer of observers) observer.callback();
        await flushPromises();
        expect(document.querySelectorAll('[data-slot="change-diff-toggle"]')).toHaveLength(0);
    });

    it('offers no toggle for a value that fits', async () => {
        heights.scroll = 40;
        heights.client = 40;
        mountDiff();
        await flushPromises();
        expect(toggle()).toBeNull();
    });

    it('measures again when a value changes size', async () => {
        mountDiff({ changes: [{ field: 'Work done', before: 'a', after: 'b' }] });
        await flushPromises();
        expect(toggle()).toBeNull();
        heights.scroll = 120;
        heights.client = 40;
        for (const observer of observers) observer.callback();
        await flushPromises();
        expect(toggle()).not.toBeNull();
    });

    it('prints every kind of value, and draws anything that is not text as empty', () => {
        mountDiff({
            changes: [
                { field: 'Spokes', before: 32, after: 36 },
                { field: 'Serial', before: 10n, after: 11n },
                { field: 'Paid', before: false, after: true },
                { field: 'Address', before: { street: 'Mill Lane 4' }, after: 'Mill Lane 6' },
                { field: 'Booked', before: new Date(0), after: new Date(1) },
                { field: 'Hook', before: () => 'a', after: Symbol('b') },
                { field: 'Same', before: 5, after: '5' },
                { field: 'Parts', list: { kept: [42, { part: 'bell' }], added: ['Bell'] } },
            ] as unknown as ChangeEntry[],
        });
        expect(rows().map((el) => el.querySelector('dt')!.textContent)).toEqual([
            'Spokes',
            'Serial',
            'Paid',
            'Address',
            'Parts',
        ]);
        expect(text(row('Spokes').querySelector('del')!)).toBe('32');
        expect(text(row('Spokes').querySelector('ins')!)).toBe('36');
        expect(text(row('Serial').querySelector('ins')!)).toBe('11');
        expect(text(row('Paid').querySelector('del')!)).toBe('false');
        expect(text(row('Paid').querySelector('ins')!)).toBe('true');
        expect(row('Address').querySelector('del')).toBeNull();
        expect(row('Address').querySelector('[data-slot="change-diff-empty"]')).not.toBeNull();
        expect(text(row('Parts'))).toContain('42');
        expect(root()!.textContent).not.toMatch(/Mill Lane 4|object|bell/);
    });

    it('prints zero and NaN, and never stringifies a cyclic value', () => {
        const cyclic: Record<string, unknown> = {};
        cyclic.self = cyclic;
        mountDiff({
            changes: [
                { field: 'Spokes', before: 0, after: 3 },
                { field: 'Pads', before: null, after: 0 },
                { field: 'Pressure', before: Number.NaN, after: 4.5 },
                { field: 'Same', before: Number.NaN, after: Number.NaN },
                { field: 'Owner', before: cyclic, after: 'Lena' },
                { field: 'Parts', list: { kept: [cyclic, 'Bell'], added: ['Light'] } },
            ] as unknown as ChangeEntry[],
        });
        expect(text(row('Spokes').querySelector('del')!)).toBe('0');
        expect(text(row('Spokes').querySelector('ins')!)).toBe('3');
        expect(text(row('Pads').querySelector('ins')!)).toBe('0');
        expect(row('Pads').querySelector('[data-slot="change-diff-empty"]')).not.toBeNull();
        expect(text(row('Pressure').querySelector('del')!)).toBe('NaN');
        expect(rows().map((el) => el.querySelector('dt')!.textContent)).not.toContain('Same');
        expect(row('Owner').querySelector('[data-slot="change-diff-empty"]')).not.toBeNull();
        expect(text(row('Parts'))).toContain('Bell');
        expect(text(row('Parts'))).toContain('Light');
        expect(root()!.textContent).not.toMatch(/object|self/);
    });

    it('draws the rest line alone at a limit of zero', () => {
        mountDiff({ limit: 0 });
        expect(root()).not.toBeNull();
        expect(rows()).toHaveLength(0);
        expect(document.querySelector('[data-slot="change-diff-list"]')).toBeNull();
        expect(document.querySelector('[data-slot="change-diff-rest"]')!.textContent).toBe(
            'and 5 more',
        );
    });

    it('describes each Show more by its field', async () => {
        heights.scroll = 120;
        heights.client = 40;
        mountDiff({ changes: [{ field: 'Work done', before: 'a', after: 'b' }] });
        await flushPromises();
        const id = toggle()!.getAttribute('aria-describedby')!;
        expect(document.getElementById(id)!.textContent).toBe('Work done');
        expect(document.getElementById(id)!.tagName).toBe('DT');
    });

    it('puts the cut back when the text changes or the row leaves and returns', async () => {
        heights.scroll = 120;
        heights.client = 40;
        const wrapper = mountDiff({ changes: [{ field: 'Work done', before: 'a', after: 'b' }] });
        await flushPromises();
        toggle()!.click();
        await flushPromises();
        expect(toggle()!.getAttribute('aria-expanded')).toBe('true');
        await wrapper.setProps({ changes: [{ field: 'Work done', before: 'a', after: 'c' }] });
        await flushPromises();
        expect(toggle()!.getAttribute('aria-expanded')).toBe('false');
        const values = () =>
            row('Work done').querySelector<HTMLElement>('[data-slot="change-diff-values"]')!;
        expect(values().className).toContain('line-clamp-2');
        toggle()!.click();
        await flushPromises();
        await wrapper.setProps({ changes: [{ field: 'Status', before: 'x', after: 'y' }] });
        await flushPromises();
        await wrapper.setProps({ changes: [{ field: 'Work done', before: 'a', after: 'c' }] });
        await flushPromises();
        expect(toggle()!.getAttribute('aria-expanded')).toBe('false');
        expect(values().className).toContain('line-clamp-2');
    });

    it('counts the rest after the limit', () => {
        mountDiff({ limit: 3 });
        expect(rows()).toHaveLength(3);
        const rest = document.querySelector('[data-slot="change-diff-rest"]')!;
        expect(rest.textContent).toBe('and 2 more');
        expect(rest.className).toContain('text-muted-foreground');
    });

    it('counts only the entries it draws against the limit', () => {
        mountDiff({
            limit: 1,
            changes: [{ field: 'Same', before: 'a', after: 'a' }, ...CHANGES.slice(0, 2)],
        });
        expect(rows().map((el) => el.querySelector('dt')!.textContent)).toEqual(['Status']);
        expect(document.querySelector('[data-slot="change-diff-rest"]')!.textContent).toBe(
            'and 1 more',
        );
    });

    it('draws no rest line when everything is shown', () => {
        mountDiff({ limit: 9 });
        expect(document.querySelector('[data-slot="change-diff-rest"]')).toBeNull();
        expect(rows()).toHaveLength(5);
    });

    it('draws the inline form on one line', async () => {
        heights.scroll = 120;
        heights.client = 40;
        mountDiff({ layout: 'inline', limit: 1 });
        await flushPromises();
        expect(root()!.className).toContain('inline');
        expect(root()!.className).not.toContain('@container');
        expect(document.querySelector('dl')!.className).toContain('inline-flex');
        expect(rows()[0]!.className).toContain('inline-flex');
        // The label comes before the values, on the same line.
        expect([...rows()[0]!.children].map((el) => el.tagName)).toEqual(['DT', 'DD']);
        expect(document.querySelector('[data-slot="change-diff-values"]')!.className).not.toContain(
            'line-clamp',
        );
        expect(toggle()).toBeNull();
        expect(document.querySelector('[data-slot="change-diff-rest"]')!.textContent).toBe(
            'and 4 more',
        );
    });

    it('is a container in the rows form', () => {
        mountDiff();
        expect(root()!.className).toContain('@container');
        expect(row('Status').className).toContain('grid-cols-[8.5rem_minmax(0,1fr)]');
    });

    it('takes before and after slots', () => {
        mountDiff(
            { changes: [{ field: 'Status', before: 'Waiting', after: 'Ready' }] },
            {
                before: ({ change, index }: { change: ChangeEntry; index: number }) =>
                    h('b', { 'data-testid': 'b' }, `${change.before}#${index}`),
                after: () => h('i', { 'data-testid': 'a' }, 'Done'),
            },
        );
        const dd = row('Status').querySelector('dd')!;
        expect(dd.querySelector('del [data-testid="b"]')!.textContent).toBe('Waiting#0');
        expect(dd.querySelector('ins [data-testid="a"]')!.textContent).toBe('Done');
        expect(text(dd)).toBe('from Waiting#0 to Done');
    });

    it('falls back to the text when a slot renders nothing', () => {
        mountDiff(
            { changes: [{ field: 'Status', before: 'Waiting', after: 'Ready' }] },
            { before: () => [], after: () => '   ' },
        );
        expect(text(row('Status').querySelector('dd')!)).toBe('from Waiting to Ready');
    });

    it('always draws an entry that has a slot value', () => {
        mountDiff(
            { changes: [{ field: 'Status', before: 'same', after: 'same' }] },
            { after: () => h('b', 'Badge') },
        );
        expect(rows()).toHaveLength(1);
        expect(text(row('Status').querySelector('dd')!)).toBe('from same to Badge');
    });

    it('takes its words from the label contract', () => {
        mount(
            {
                setup() {
                    provideUiLabels({
                        changeFrom: 'von',
                        changeTo: 'zu',
                        changeEmpty: 'leer',
                        changeRest: 'und {count} weitere',
                    });
                    return () =>
                        h(ChangeDiff, {
                            changes: [{ field: 'Notiz', before: 'a', after: null }],
                        });
                },
            },
            { attachTo: document.body },
        );
        const hidden = [...document.querySelectorAll('.sr-only')].map((el) =>
            el.textContent!.trim(),
        );
        expect(hidden).toEqual(['von', 'zu']);
        expect(document.querySelector('[data-slot="change-diff-empty"]')!.textContent).toBe('leer');
    });

    it('puts class and other attributes on the root', () => {
        mountDiff({ class: 'mine', 'data-testid': 'x' });
        expect(root()!.className).toContain('mine');
        expect(root()!.getAttribute('data-testid')).toBe('x');
    });
});
