import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { provideUiLabels } from '../../labels';
import DescriptionList from './DescriptionList.vue';
import type { DescriptionItem } from './descriptionItem';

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
        unobserved.push(target);
    }
    disconnect(): void {}
}
const unobserved: Element[] = [];

/** The widths every value element reports, in place of a layout engine. */
const widths = { scroll: 0, client: 0 };
const proto = HTMLElement.prototype;
const original = {
    scroll: Object.getOwnPropertyDescriptor(proto, 'scrollWidth'),
    client: Object.getOwnPropertyDescriptor(proto, 'clientWidth'),
};

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    observers.length = 0;
    unobserved.length = 0;
    widths.scroll = 0;
    widths.client = 0;
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
    Object.defineProperty(proto, 'scrollWidth', {
        configurable: true,
        get(this: HTMLElement) {
            return this.dataset.slot === 'description-value' ? widths.scroll : 0;
        },
    });
    Object.defineProperty(proto, 'clientWidth', {
        configurable: true,
        get(this: HTMLElement) {
            return this.dataset.slot === 'description-value' ? widths.client : 0;
        },
    });
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    for (const key of ['scrollWidth', 'clientWidth'] as const) {
        const saved = original[key === 'scrollWidth' ? 'scroll' : 'client'];
        if (saved) Object.defineProperty(proto, key, saved);
        else Reflect.deleteProperty(proto, key);
    }
});

/** The accessible name of `el`: `aria-labelledby`, else `aria-label`, else its text; hidden parts skipped. */
function nameOf(el: Element): string {
    const text = (node: Node): string => {
        if (node.nodeType === 3) return node.textContent ?? '';
        if (!(node instanceof Element) || node.getAttribute('aria-hidden') === 'true') return '';
        return [...node.childNodes].map(text).join('');
    };
    const ids = el.getAttribute('aria-labelledby');
    if (ids) {
        return ids
            .split(/\s+/)
            .map((id) => document.getElementById(id))
            .filter((node): node is HTMLElement => node !== null)
            .map((node) => [...node.childNodes].map(text).join(''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
    }
    return el.getAttribute('aria-label') ?? text(el).trim();
}

const FACTS: DescriptionItem[] = [
    { label: 'Customer', value: 'Mara Linden' },
    { label: 'Frame number', value: 'WKS-54-7781-0429', copy: true },
    { label: 'Pick-up note', value: null },
];

function mountList(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(DescriptionList, {
        props: { items: FACTS, ...props },
        slots: slots as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const settle = async (ms = 0): Promise<void> => {
    await vi.advanceTimersByTimeAsync(ms);
    await flushPromises();
};
const list = (): HTMLElement => document.querySelector('[data-slot="description-list"]')!;
const values = (): HTMLElement[] => [
    ...document.querySelectorAll<HTMLElement>('[data-slot="description-value"]'),
];
const resize = async (): Promise<void> => {
    for (const observer of observers) {
        if (observer.targets.some((el) => el.getAttribute('data-slot') === 'description-value')) {
            observer.callback();
        }
    }
    await settle();
};

describe('DescriptionList', () => {
    it('draws a real dl with dt and dd grouped in divs', () => {
        mountList();
        const dl = list().querySelector('dl')!;
        expect(dl).not.toBeNull();
        const items = [...dl.children];
        expect(items).toHaveLength(3);
        for (const item of items) {
            expect(item.tagName).toBe('DIV');
            expect(item.getAttribute('data-slot')).toBe('description-item');
            expect([...item.children].slice(0, 2).map((el) => el.tagName)).toEqual(['DT', 'DD']);
            expect(item.querySelector('dt')!.getAttribute('data-slot')).toBe('description-term');
            expect(item.querySelector('dd')!.getAttribute('data-slot')).toBe('description-details');
        }
        expect(items[0]!.querySelector('dt')!.textContent).toBe('Customer');
        expect(items[0]!.querySelector('dd')!.textContent).toBe('Mara Linden');
    });

    it('is the record-fields slot when stacked', () => {
        mountList();
        expect(list().getAttribute('data-slot')).toBe('description-list');
        expect(list().classList.contains('@container')).toBe(true);
        const dl = list().querySelector('dl')!;
        expect(dl.getAttribute('data-slot')).toBe('record-fields');
        expect(dl.className).toContain('grid gap-x-6 gap-y-2.5 text-[13.5px]');
        expect([...dl.children].every((el) => el.tagName === 'DIV')).toBe(true);
        expect(dl.querySelector('dt')!.className).toContain('text-[11.5px] font-semibold');
        expect(dl.querySelector('dd')!.className).toContain('m-0 flex min-w-0 items-center gap-1');
    });

    it('lays out two and three columns by container width', () => {
        mountList({ columns: 1 });
        expect(list().querySelector('dl')!.className).not.toContain('grid-cols');
        mounted.pop()!.unmount();
        mountList({ columns: 2 });
        const two = list().querySelector('dl')!.className;
        expect(two).toContain('@min-[22rem]:grid-cols-2');
        expect(two).not.toContain('@min-[36rem]:grid-cols-3');
        mounted.pop()!.unmount();
        mountList({ columns: 3 });
        const three = list().querySelector('dl')!.className;
        expect(three).toContain('@min-[22rem]:grid-cols-2');
        expect(three).toContain('@min-[36rem]:grid-cols-3');
    });

    it('draws label left and value right in columns, outside the density rules', () => {
        mountList({ layout: 'columns', columns: 3 });
        const dl = list().querySelector('dl')!;
        expect(dl.getAttribute('data-slot')).toBe('description-rows');
        expect(document.querySelector('[data-slot="record-fields"]')).toBeNull();
        expect(dl.className).not.toContain('grid-cols');
        const item = dl.firstElementChild!;
        expect(item.className).toContain('grid-cols-[8.5rem_minmax(0,1fr)]');
        expect(item.className).toContain('border-b border-border');
        expect(item.className).toContain('last:border-b-0');
        expect(item.querySelector('dt')!.className).toContain('text-[12.5px] font-medium');
    });

    it('falls back to stacked under 22rem', () => {
        mountList({ layout: 'columns' });
        const item = list().querySelector('dl')!.firstElementChild!;
        expect(item.className).toContain('@max-[22rem]:grid-cols-1');
        expect(item.className).toContain('@max-[22rem]:gap-0.5');
    });

    it('sets pair after pair on one wrapping line inline, outside the density rules', () => {
        mountList({ layout: 'inline', columns: 3 });
        // No size container: it would take no width from its content in a shrinking header.
        expect(list().className).not.toContain('@container');
        const dl = list().querySelector('dl')!;
        expect(dl.getAttribute('data-slot')).toBe('description-inline');
        expect(document.querySelector('[data-slot="record-fields"]')).toBeNull();
        expect(dl.className).toBe('flex flex-wrap gap-x-5 gap-y-1 text-[13.5px]');
        const item = dl.firstElementChild!;
        expect(item.className).toBe('flex min-w-0 max-w-full items-baseline gap-1.5');
        expect(item.querySelector('dt')!.className).toContain('shrink-0 text-[12.5px]');
        expect(document.querySelectorAll('[data-slot="copy-button"]')).toHaveLength(1);
        expect(document.querySelector('[data-slot="description-empty"]')).not.toBeNull();
    });

    it('cuts a long inline value into a tooltip, unless it wraps', async () => {
        widths.scroll = 300;
        widths.client = 120;
        const path = '/workshop/2026/repairs/linden/gravel-bike/photos';
        mountList({
            layout: 'inline',
            items: [
                { label: 'Folder', value: path },
                { label: 'Photos', value: path, wrap: true },
            ],
        });
        await settle();
        const [cut, wrapped] = values();
        expect(cut!.className).toContain('truncate');
        expect(cut!.getAttribute('tabindex')).toBe('0');
        expect(wrapped!.hasAttribute('data-wrap')).toBe(true);
        expect(wrapped!.hasAttribute('tabindex')).toBe(false);
    });

    it.each([null, undefined, ''])('prints a dash that reads Not set for %j', (value) => {
        mountList({ items: [{ label: 'Pick-up note', value }] });
        const empty = document.querySelector('[data-slot="description-empty"]')!;
        expect(empty).not.toBeNull();
        expect(empty.className).toContain('text-muted-foreground');
        const dash = empty.querySelector('[aria-hidden="true"]')!;
        expect(dash.textContent).toBe('—');
        expect(empty.querySelector('.sr-only')!.textContent).toBe('Not set');
        expect(nameOf(empty)).toBe('Not set');
        expect(values()).toHaveLength(0);
    });

    it('takes the empty wording from the label contract', () => {
        const wrapper = mount(
            {
                setup() {
                    provideUiLabels({ descriptionEmpty: 'Nicht gesetzt' });
                    return () => h(DescriptionList, { items: [{ label: 'Notiz', value: null }] });
                },
            },
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        expect(
            document.querySelector('[data-slot="description-empty"] .sr-only')!.textContent,
        ).toBe('Nicht gesetzt');
    });

    it('cuts a long value and makes it reachable only while cut', async () => {
        widths.scroll = 300;
        widths.client = 120;
        mountList({ items: [{ label: 'Bike', value: 'Gravel 700c, size 54' }] });
        await settle();
        expect(values()[0]!.getAttribute('tabindex')).toBe('0');
        expect(values()[0]!.hasAttribute('title')).toBe(false);

        widths.scroll = 100;
        await resize();
        expect(values()[0]!.hasAttribute('tabindex')).toBe(false);

        widths.scroll = 400;
        await resize();
        expect(values()[0]!.getAttribute('tabindex')).toBe('0');
    });

    it('leaves a value that fits out of the tab order, with no tooltip', async () => {
        widths.scroll = 100;
        widths.client = 120;
        mountList({ items: [{ label: 'Bike', value: 'Gravel' }] });
        await settle();
        expect(values()[0]!.hasAttribute('tabindex')).toBe(false);
        values()[0]!.focus();
        values()[0]!.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
        await settle(600);
        expect(document.querySelector('[data-slot="tooltip"]')).toBeNull();
    });

    it('stops observing a value that is replaced or removed, not only on unmount', async () => {
        widths.scroll = 300;
        widths.client = 120;
        const wrapper = mountList({ items: [{ label: 'Bike', value: 'Gravel 700c, size 54' }] });
        await settle();
        const first = values()[0]!;
        await wrapper.setProps({ items: [{ label: 'Bike', value: null }] });
        await settle();
        expect(unobserved).toContain(first);
        await wrapper.setProps({ items: [{ label: 'Bike', value: 'Gravel 700c, size 54' }] });
        await settle();
        const second = values()[0]!;
        expect(second).not.toBe(first);
        expect(observers.some((o) => o.targets.includes(second))).toBe(true);
        await wrapper.setProps({ items: [] });
        await settle();
        expect(unobserved).toContain(second);
    });

    it('does not make the open tooltip a second description of the value', async () => {
        widths.scroll = 300;
        widths.client = 120;
        mountList({ items: [{ label: 'Bike', value: 'Gravel 700c, size 54' }] });
        await settle();
        values()[0]!.focus();
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')).not.toBeNull();
        expect(values()[0]!.hasAttribute('aria-describedby')).toBe(false);
        // A `span` with no role may carry no name, and the text is whole in the document (#374).
        expect(values()[0]!.hasAttribute('aria-labelledby')).toBe(false);
        expect(document.querySelector('[data-slot="tooltip-name"]')).toBeNull();
    });

    it('keeps an unbroken long value from widening the list', () => {
        mountList({ items: [{ label: 'Id', value: 'x'.repeat(80) }] });
        const value = values()[0]!;
        expect(value.className).toContain('truncate');
        expect(value.className).toContain('min-w-0');
        expect(value.closest('[data-slot="description-item"]')!.className).toContain('min-w-0');
        expect(value.closest('dd')!.className).toContain('min-w-0');
        expect(value.className).toContain('focus-visible:ring-2');
        expect(value.className).toContain('focus-visible:ring-offset-2');
    });

    it('shows the full value in the tooltip, on focus and on hover', async () => {
        widths.scroll = 300;
        widths.client = 120;
        const full = 'Gravel 700c, size 54, with the long-reach brake calipers';
        mountList({ items: [{ label: 'Bike', value: full }] });
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')).toBeNull();
        values()[0]!.focus();
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(full);
        values()[0]!.blur();
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')).toBeNull();
        values()[0]!.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
        await settle(600);
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(full);
    });

    it('draws a copy button named from the label', () => {
        mountList({ items: [{ label: 'frame number', value: 'WKS-54', copy: true }] });
        const button = document.querySelector('[data-slot="copy-button"]')!;
        expect(nameOf(button)).toBe('Copy frame number');
        expect(button.className).toContain('-my-1 text-muted-foreground hover:text-foreground');
        expect(button.closest('dd')).not.toBeNull();
    });

    it('copies copyValue over value', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        mountList({
            items: [
                { label: 'Quote', value: '84.00 EUR', copy: true, copyValue: '8400' },
                { label: 'Frame', value: 'WKS-54', copy: true },
            ],
        });
        const [quote, frame] = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="copy-button"]'),
        ];
        quote!.click();
        await settle();
        expect(writeText).toHaveBeenLastCalledWith('8400');
        frame!.click();
        await settle();
        expect(writeText).toHaveBeenLastCalledWith('WKS-54');
    });

    it('prints a number, a bigint and a boolean, and draws anything else as empty', () => {
        const kinds: [string, unknown, string | null][] = [
            ['text', 'Ready', 'Ready'],
            ['number', 42, '42'],
            ['zero', 0, '0'],
            ['bigint', 10n, '10'],
            ['true', true, 'true'],
            ['false', false, 'false'],
            ['null', null, null],
            ['undefined', undefined, null],
            ['empty string', '', null],
            ['object', { street: 'Mill Lane 4' }, null],
            ['date', new Date(0), null],
            ['function', () => 'Ready', null],
            ['symbol', Symbol('part'), null],
        ];
        mountList({
            items: kinds.map(([label, value]) => ({ label, value }) as DescriptionItem),
        });
        const details = [...document.querySelectorAll('[data-slot="description-details"]')];
        kinds.forEach(([label, , drawn], index) => {
            const dd = details[index]!;
            if (drawn === null) {
                expect(dd.querySelector('[data-slot="description-empty"]'), label).not.toBeNull();
                expect(dd.querySelector('[data-slot="description-value"]'), label).toBeNull();
            } else {
                expect(
                    dd.querySelector('[data-slot="description-value"]')?.textContent,
                    label,
                ).toBe(drawn);
            }
        });
        expect(list().textContent).not.toContain('Mill Lane');
    });

    it('prints 0 and NaN, copies 0, and draws a cyclic object as empty without throwing', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        const cyclic: Record<string, unknown> = {};
        cyclic.self = cyclic;
        mountList({
            items: [
                { label: 'Spokes missing', value: 0, copy: true },
                { label: 'Pressure', value: Number.NaN },
                { label: 'Owner', value: cyclic },
            ] as unknown as DescriptionItem[],
        });
        const item = (label: string) =>
            [...document.querySelectorAll('[data-slot="description-item"]')].find(
                (el) => el.querySelector('dt')?.textContent === label,
            )!;
        const valueOf = (label: string) =>
            item(label).querySelector('[data-slot="description-value"]');
        expect(valueOf('Spokes missing')?.textContent).toBe('0');
        expect(valueOf('Pressure')?.textContent).toBe('NaN');
        expect(item('Owner').querySelector('[data-slot="description-empty"]')).not.toBeNull();
        expect(list().textContent).not.toMatch(/object|self/);
        const copy = item('Spokes missing').querySelector<HTMLElement>('[data-slot="copy-button"]');
        expect(copy).not.toBeNull();
        copy!.click();
        await settle();
        expect(writeText).toHaveBeenLastCalledWith('0');
    });

    it('copies a printed number, and says only that a failed copy did not work', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        mountList({ items: [{ label: 'Spokes', value: 32, copy: true }] });
        document.querySelector<HTMLElement>('[data-slot="copy-button"]')!.click();
        await settle();
        expect(writeText).toHaveBeenLastCalledWith('32');
        vi.stubGlobal('navigator', { platform: 'Win32' });
        await settle(2100);
        document.querySelector<HTMLElement>('[data-slot="copy-button"]')!.click();
        await settle();
        const status = document.querySelector('[data-slot="copy-status"]')!.textContent;
        expect(status).toBe('Copying did not work.');
    });

    it('draws no copy button for an empty value or without the flag', () => {
        mountList({
            items: [
                { label: 'A', value: null, copy: true },
                { label: 'B', value: '', copy: true },
                { label: 'C', value: 'text' },
            ],
        });
        expect(document.querySelector('[data-slot="copy-button"]')).toBeNull();
    });

    it('takes a value slot and falls back when it renders nothing', () => {
        mountList(
            {
                items: [
                    { label: 'Status', value: 'ready', copy: true },
                    { label: 'Mechanic', value: 'Pavel Idris' },
                ],
            },
            {
                value: ({ item, index }: { item: DescriptionItem; index: number }) =>
                    index === 0 ? h('b', { id: 'slotted' }, `${item.label}!`) : [],
            },
        );
        const details = [...document.querySelectorAll('dd')];
        expect(details[0]!.querySelector('#slotted')!.textContent).toBe('Status!');
        // The slot value is drawn as given: no measuring, no value element, and copy still works.
        expect(details[0]!.querySelector('[data-slot="description-value"]')).toBeNull();
        expect(details[0]!.querySelector('[data-slot="copy-button"]')).not.toBeNull();
        expect(details[1]!.querySelector('[data-slot="description-value"]')!.textContent).toBe(
            'Pavel Idris',
        );
    });

    it('keys an item by its key, or by its index and label', () => {
        mountList({
            items: [
                { label: 'A', value: '1', key: 'first' },
                { label: 'A', value: '2' },
            ],
        });
        expect(document.querySelectorAll('dt')).toHaveLength(2);
    });

    it('puts class on the root and passes other attributes on', () => {
        mountList({ class: 'mt-4' }, {});
        expect(list().classList.contains('mt-4')).toBe(true);
        expect(list().classList.contains('@container')).toBe(true);
    });
});

describe('DescriptionList with wrap', () => {
    const LONG = 'Gravel 700c, size 54, with the long-reach brake calipers and a dynamo hub';
    const WRAP_VALUE = 'min-w-0 whitespace-normal [overflow-wrap:anywhere] text-foreground';
    const isWrapped = (value: HTMLElement): boolean =>
        value.className === WRAP_VALUE && value.closest('dd')!.className.includes('items-start');

    it('wraps every text value when the list says so, in both layouts', async () => {
        widths.scroll = 300;
        widths.client = 120;
        for (const layout of ['stacked', 'columns'] as const) {
            const wrapper = mountList({
                wrap: true,
                layout,
                items: [{ label: 'Bike', value: LONG }],
            });
            await settle();
            const value = values()[0]!;
            expect(isWrapped(value)).toBe(true);
            expect(value.className).not.toContain('truncate');
            expect(value.closest('dd')!.className).toBe('m-0 flex min-w-0 items-start gap-1');
            expect(value.closest('dd')!.className).not.toContain('items-center');
            expect(value.textContent).toBe(LONG);
            wrapper.unmount();
            mounted.splice(mounted.indexOf(wrapper), 1);
        }
    });

    it('wraps one item when the item says so', async () => {
        mountList({
            items: [
                { label: 'Bike', value: LONG, wrap: true },
                { label: 'Customer', value: 'Mara Linden' },
            ],
        });
        await settle();
        const [wrapped, plain] = values();
        expect(isWrapped(wrapped!)).toBe(true);
        expect(plain!.className).toContain('truncate');
        expect(plain!.closest('dd')!.className).toBe('m-0 flex min-w-0 items-center gap-1');
    });

    it('lets an item override the list, in both directions', async () => {
        mountList({ wrap: true, items: [{ label: 'Bike', value: LONG, wrap: false }] });
        await settle();
        expect(values()[0]!.className).toContain('truncate');
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());

        mountList({ wrap: false, items: [{ label: 'Bike', value: LONG, wrap: true }] });
        await settle();
        expect(isWrapped(values()[0]!)).toBe(true);
    });

    it('never makes a wrapped value a tab stop or a tooltip trigger', async () => {
        widths.scroll = 300;
        widths.client = 120;
        mountList({ wrap: true, items: [{ label: 'Bike', value: LONG }] });
        await settle();
        const value = values()[0]!;
        expect(value.hasAttribute('tabindex')).toBe(false);
        await resize();
        expect(value.hasAttribute('tabindex')).toBe(false);
        value.focus();
        value.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
        await settle(600);
        expect(document.querySelector('[data-slot="tooltip"]')).toBeNull();
    });

    it('keeps the copy button beside a wrapped value', () => {
        mountList({ wrap: true, items: [{ label: 'frame number', value: LONG, copy: true }] });
        const button = document.querySelector('[data-slot="copy-button"]')!;
        expect(nameOf(button)).toBe('Copy frame number');
        expect(button.closest('dd')).toBe(values()[0]!.closest('dd'));
    });

    // Fails if: the touch size cannot tell a wrapped value beside its copy button, so a one-line
    // value sits above the 48px button's centre instead of on it.
    it('marks a wrapped value with data-wrap, right before its copy button', () => {
        mountList({
            items: [
                { label: 'Bike', value: LONG, wrap: true, copy: true },
                { label: 'Frame', value: 'WKS-54-7781-0429-XL', copy: true },
                { label: 'Customer', value: 'Mara Linden', wrap: true },
            ],
        });
        const [wrapped, plain, alone] = values();
        expect(wrapped!.getAttribute('data-wrap')).toBe('');
        expect(wrapped!.nextElementSibling!.getAttribute('data-slot')).toBe('copy-button');
        expect(plain!.hasAttribute('data-wrap')).toBe(false);
        expect(alone!.getAttribute('data-wrap')).toBe('');
        expect(alone!.nextElementSibling).toBeNull();
    });

    it('still measures a cut value beside a wrapped one, and never observes the wrapped one', async () => {
        widths.scroll = 300;
        widths.client = 120;
        const wrapper = mountList({
            items: [
                { label: 'Bike', value: LONG, wrap: true },
                { label: 'Frame', value: 'WKS-54-7781-0429-XL' },
            ],
        });
        await settle();
        const [wrapped, cut] = values();
        expect(cut!.getAttribute('tabindex')).toBe('0');
        expect(wrapped!.hasAttribute('tabindex')).toBe(false);
        expect(observers.some((o) => o.targets.includes(wrapped!))).toBe(false);
        expect(observers.some((o) => o.targets.includes(cut!))).toBe(true);

        widths.scroll = 100;
        await resize();
        expect(cut!.hasAttribute('tabindex')).toBe(false);

        // Turning wrap on for the cut one stops watching it; off again watches the new element.
        await wrapper.setProps({
            items: [
                { label: 'Bike', value: LONG, wrap: true },
                { label: 'Frame', value: 'WKS-54-7781-0429-XL', wrap: true },
            ],
        });
        await settle();
        expect(unobserved).toContain(cut);
        expect(observers.some((o) => o.targets.some((el) => el.isConnected))).toBe(false);

        await wrapper.setProps({
            items: [
                { label: 'Bike', value: LONG, wrap: true },
                { label: 'Frame', value: 'WKS-54-7781-0429-XL' },
            ],
        });
        await settle();
        const [stillWrapped, again] = values();
        expect(again).not.toBe(cut);
        expect(observers.some((o) => o.targets.includes(again!))).toBe(true);
        expect(observers.some((o) => o.targets.includes(stillWrapped!))).toBe(false);
    });

    it('leaves a slot value as the caller drew it', () => {
        mountList(
            { wrap: true, items: [{ label: 'Status', value: 'ready', copy: true }] },
            { value: () => h('b', { id: 'slotted' }, 'Ready') },
        );
        const dd = document.querySelector('dd')!;
        expect(dd.querySelector('#slotted')).not.toBeNull();
        expect(dd.className).toBe('m-0 flex min-w-0 items-center gap-1');
        expect(dd.querySelector('[data-slot="description-value"]')).toBeNull();
    });

    it('renders exactly today without wrap', () => {
        const markup = (): string => list().outerHTML.replace(/v-\d+/g, 'v-id');
        mountList();
        const before = markup();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountList({ wrap: false });
        expect(markup()).toBe(before);
    });
});

describe('DescriptionList with a mono value', () => {
    const NUMBER = 'WKS-54-7781-0429-XL-2026-12';

    it('draws the face and wraps, beside a copy button that still copies', async () => {
        mountList({
            items: [
                { label: 'Frame number', value: NUMBER, mono: true, copy: true },
                { label: 'Bike', value: 'Gravel 700c' },
            ],
        });
        await settle();
        const [mono, plain] = values();
        expect(mono!.className).toBe(
            'min-w-0 whitespace-normal [overflow-wrap:anywhere] text-foreground font-mono',
        );
        expect(mono!.getAttribute('data-wrap')).toBe('');
        // A break after each part, and not a character more.
        expect(mono!.querySelectorAll('wbr')).toHaveLength(6);
        expect(mono!.textContent).toBe(NUMBER);
        expect(plain!.querySelector('wbr')).toBeNull();
        expect(mono!.closest('dd')!.className).toContain('items-start');
        expect(mono!.nextElementSibling!.getAttribute('data-slot')).toBe('copy-button');
        expect(plain!.className).not.toContain('font-mono');
        expect(plain!.className).toContain('truncate');
    });

    it('stays one cut line where the item turns wrap off, whatever the list says', async () => {
        widths.scroll = 300;
        widths.client = 120;
        mountList({
            wrap: true,
            items: [{ label: 'Frame number', value: NUMBER, mono: true, wrap: false }],
        });
        await settle();
        const value = values()[0]!;
        expect(value.className).toContain('truncate');
        expect(value.className).toContain('font-mono');
        expect(value.getAttribute('tabindex')).toBe('0');
    });

    it('leaves the empty mark in the body face', async () => {
        mountList({ items: [{ label: 'Frame number', value: null, mono: true }] });
        await settle();
        expect(document.querySelector('[data-slot="description-empty"]')!.className).toBe(
            'text-muted-foreground',
        );
    });
});
