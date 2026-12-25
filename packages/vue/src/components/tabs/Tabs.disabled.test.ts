import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { provideLinkDoor } from '../../linkDoor';
import { providePortalTarget } from '../../portalTarget';
import Tabs from './Tabs.vue';
import type { TabItem } from './tabItem';

const REASON = 'Only the workshop lead can see the invoice.';

const items: TabItem[] = [
    { value: 'jobs', label: 'Jobs', count: 4 },
    { value: 'parts', label: 'Parts', disabled: true, count: 2 },
    { value: 'invoice', label: 'Invoice', disabledReason: REASON },
    { value: 'history', label: 'History' },
];

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];

// The tooltip a reason draws places itself with an observer, which jsdom does not have.
beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

function mountTabs(props: Record<string, unknown> = {}) {
    const wrapper = mount(Tabs, {
        props: { items, modelValue: 'jobs', listLabel: 'Repair job', ...props },
        slots: {
            jobs: () => h('p', { 'data-testid': 'pane-jobs' }, 'Three bikes on the bench.'),
            parts: () => h('p', { 'data-testid': 'pane-parts' }, 'Chains and tyres.'),
        },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const tab = (value: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="tab-${value}"]`)!;
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 20));
async function arrive(value: string): Promise<void> {
    tab(value).focus();
    await nextTick();
}
async function key(value: string, name: string): Promise<void> {
    tab(value).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    await flushPromises();
    await settle();
}
async function press(value: string): Promise<void> {
    tab(value).dispatchEvent(new Event('pointerdown', { bubbles: true }));
    tab(value).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    await flushPromises();
}
const changes = (wrapper: VueWrapper) =>
    (wrapper.emitted<[string, { source: string }]>('update:modelValue') ?? []).map(([v]) => v);

describe('Tabs, a disabled tab', () => {
    it('marks a disabled tab and leaves the others unmarked', () => {
        mountTabs();
        expect(tab('parts').getAttribute('aria-disabled')).toBe('true');
        expect(tab('invoice').getAttribute('aria-disabled')).toBe('true');
        expect(tab('jobs').hasAttribute('aria-disabled')).toBe(false);
        expect(tab('history').hasAttribute('aria-disabled')).toBe(false);
        // Never native: a native `disabled` would take it out of the focus and the arrows.
        expect(tab('parts').hasAttribute('disabled')).toBe(false);
        expect(tab('parts').hasAttribute('data-disabled')).toBe(false);
    });

    it('draws without change when no item is disabled', () => {
        const plain = mountTabs({ items: [{ value: 'jobs', label: 'Jobs' }] });
        expect(plain.find('[aria-disabled]').exists()).toBe(false);
        expect(plain.find('[data-slot="tabs-reason-text"]').exists()).toBe(false);
        expect(plain.find('[aria-describedby]').exists()).toBe(false);
    });

    it('treats an empty or blank reason as no reason', () => {
        mountTabs({
            items: [
                { value: 'jobs', label: 'Jobs' },
                { value: 'parts', label: 'Parts', disabledReason: '  ' },
            ],
        });
        expect(tab('parts').hasAttribute('aria-disabled')).toBe(false);
        expect(document.querySelector('[data-slot="tabs-reason-text"]')).toBeNull();
    });

    it('refuses a pointer press', async () => {
        const wrapper = mountTabs();
        await press('parts');
        await press('invoice');
        expect(changes(wrapper)).toEqual([]);
        await press('history');
        expect(changes(wrapper)).toEqual(['history']);
    });

    it('focuses a disabled tab with the arrows and does not select it', async () => {
        const wrapper = mountTabs();
        await arrive('jobs');
        await key('jobs', 'ArrowRight');
        expect(document.activeElement).toBe(tab('parts'));
        expect(changes(wrapper)).toEqual([]);
        await key('parts', 'ArrowRight');
        expect(document.activeElement).toBe(tab('invoice'));
        expect(changes(wrapper)).toEqual([]);
        await key('invoice', 'ArrowRight');
        expect(document.activeElement).toBe(tab('history'));
        expect(changes(wrapper)).toEqual(['history']);
        // A refused change leaves no key press behind for a later pointer press.
        expect(wrapper.emitted<[string, { source: string }]>('update:modelValue')![0]![1]).toEqual({
            source: 'keyboard',
        });
    });

    it('refuses Enter and Space on a disabled tab in manual mode', async () => {
        const wrapper = mountTabs({ activationMode: 'manual' });
        await arrive('jobs');
        await key('jobs', 'ArrowRight');
        expect(document.activeElement).toBe(tab('parts'));
        await key('parts', 'Enter');
        await key('parts', ' ');
        expect(changes(wrapper)).toEqual([]);
        await key('parts', 'ArrowRight');
        await key('invoice', 'Enter');
        expect(changes(wrapper)).toEqual([]);
        await key('invoice', 'ArrowRight');
        await key('history', 'Enter');
        expect(changes(wrapper)).toEqual(['history']);
    });

    it('lands Home and End on the first and last tab, disabled or not', async () => {
        const wrapper = mountTabs({
            items: [
                { value: 'parts', label: 'Parts', disabled: true },
                { value: 'jobs', label: 'Jobs' },
                { value: 'invoice', label: 'Invoice', disabledReason: REASON },
            ],
        });
        await arrive('jobs');
        await key('jobs', 'End');
        expect(document.activeElement).toBe(tab('invoice'));
        await key('invoice', 'Home');
        expect(document.activeElement).toBe(tab('parts'));
        expect(changes(wrapper)).toEqual([]);
    });

    it('keeps a disabled active tab active, with its panel', async () => {
        mountTabs({ modelValue: 'parts' });
        await settle();
        expect(tab('parts').getAttribute('aria-selected')).toBe('true');
        expect(tab('parts').getAttribute('data-state')).toBe('active');
        expect(document.querySelector('[data-testid="pane-parts"]')).not.toBeNull();
    });

    it('fades the children and the edge, never the tab, so the focus ring stays whole', () => {
        for (const variant of ['underline', 'pill'] as const) {
            const wrapper = mountTabs({ variant });
            const classes = tab('parts').className.split(' ');
            expect(classes).toContain('aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50');
            expect(classes).toContain('aria-disabled:cursor-not-allowed');
            expect(classes).not.toContain('opacity-50');
            expect(classes).not.toContain('aria-disabled:opacity-50');
            expect(classes).toContain('focus-visible:ring-ring');
            expect(classes).toContain(
                variant === 'pill'
                    ? 'aria-disabled:data-[state=active]:bg-accent-tint/50'
                    : 'aria-disabled:data-[state=active]:border-b-primary/50',
            );
            // The same string on every tab: the look is keyed on `aria-disabled`.
            expect(tab('jobs').className).toBe(tab('parts').className);
            wrapper.unmount();
            mounted.splice(0);
        }
    });

    it('reads the reason as the description and shows it on keyboard focus', async () => {
        mountTabs();
        await nextTick();
        const reason = document.querySelector<HTMLElement>('[data-slot="tabs-reason-text"]')!;
        expect(reason.textContent).toBe(REASON);
        expect(reason.hidden).toBe(true);
        expect(tab('invoice').contains(reason)).toBe(true);
        expect(tab('invoice').getAttribute('aria-describedby')).toBe(reason.id);
        expect(tab('parts').hasAttribute('aria-describedby')).toBe(false);
        tab('invoice').focus();
        await settle();
        const tip = document.querySelector('[data-slot="tooltip"]');
        expect(tip?.textContent).toContain(REASON);
        // The reason is read once: the open tooltip is not added to the description.
        expect(tab('invoice').getAttribute('aria-describedby')).toBe(reason.id);
    });

    it('keeps the tab mounted when a reason arrives or leaves', async () => {
        const wrapper = mountTabs({ items: [{ value: 'jobs', label: 'Jobs' }, ...items.slice(3)] });
        const before = tab('history');
        await wrapper.setProps({
            items: [
                { value: 'jobs', label: 'Jobs' },
                { value: 'history', label: 'History', disabledReason: REASON },
            ],
        });
        await nextTick();
        expect(tab('history')).toBe(before);
        expect(tab('history').getAttribute('aria-disabled')).toBe('true');
        expect(tab('history').hasAttribute('aria-describedby')).toBe(true);
        await wrapper.setProps({ items: [{ value: 'jobs', label: 'Jobs' }, ...items.slice(3)] });
        await nextTick();
        expect(tab('history')).toBe(before);
        expect(tab('history').hasAttribute('aria-describedby')).toBe(false);
    });
});

describe('Tabs, a disabled link item', () => {
    const linkItems: TabItem[] = [
        { value: 'jobs', label: 'Jobs', to: '/jobs/1042' },
        { value: 'parts', label: 'Parts', to: '/jobs/1042/parts', disabled: true },
        { value: 'invoice', label: 'Invoice', to: '/jobs/1042/invoice', disabledReason: REASON },
    ];

    it('is no link: a tab stop that navigates nowhere', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mountTabs({ kind: 'links', items: linkItems, modelValue: 'parts' });
        await nextTick();
        const parts = tab('parts');
        expect(parts.tagName).toBe('SPAN');
        expect(parts.hasAttribute('href')).toBe(false);
        expect(parts.getAttribute('role')).toBe('link');
        expect(parts.getAttribute('aria-disabled')).toBe('true');
        expect(parts.tabIndex).toBe(0);
        // The current page may be disabled: it is still the current one.
        expect(parts.getAttribute('aria-current')).toBe('page');
        expect(parts.getAttribute('data-state')).toBe('active');
        const invoice = tab('invoice');
        expect(invoice.tagName).toBe('SPAN');
        expect(invoice.getAttribute('aria-describedby')).toBe(
            document.querySelector('[data-slot="tabs-reason-text"]')!.id,
        );
        expect(tab('jobs').tagName).toBe('A');
        // A disabled item without `to` is not warned about: it draws no link anyway.
        expect(warn).not.toHaveBeenCalled();
    });

    it('navigates nowhere through a link door, on a press or Enter', async () => {
        const navigate = vi.fn();
        const Host = defineComponent({
            setup() {
                provideLinkDoor({ navigate, href: (to) => String(to) });
                return () =>
                    h(Tabs, {
                        kind: 'links',
                        items: linkItems,
                        modelValue: 'jobs',
                        listLabel: 'Repair job',
                    });
            },
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await nextTick();
        for (const value of ['parts', 'invoice']) {
            tab(value).click();
            tab(value).dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
            );
        }
        expect(navigate).not.toHaveBeenCalled();
        // The door is live: the enabled link next to them routes through it.
        tab('jobs').click();
        expect(navigate).toHaveBeenCalledTimes(1);
    });
});

describe('Tabs, a reason under a portal target of null', () => {
    it('draws the tooltip in the tab, outside the fade and outside the name', async () => {
        const Host = defineComponent({
            setup() {
                providePortalTarget(null);
                return () => h(Tabs, { items, modelValue: 'jobs', listLabel: 'Repair job' });
            },
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await nextTick();
        tab('invoice').focus();
        await settle();
        const tip = document.querySelector<HTMLElement>('[data-slot="tooltip"]')!;
        expect(tip.textContent).toContain(REASON);
        // In place: inside the tab, never at the end of the body.
        expect(tab('invoice').contains(tip)).toBe(true);
        // The tab's own child that holds it is the reason's box, which the fade leaves out
        // (`*:not-data-[slot=tabs-reason]`) and which is hidden from assistive technology.
        const box = Array.from(tab('invoice').children).find((child) => child.contains(tip))!;
        expect(box.getAttribute('data-slot')).toBe('tabs-reason');
        expect(box.getAttribute('aria-hidden')).toBe('true');
        expect(box.classList.contains('contents')).toBe(true);
        expect(tab('invoice').className).toContain(
            'aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50',
        );
        // The label is still a faded child.
        const label = Array.from(tab('invoice').children).find((c) => c.textContent === 'Invoice');
        expect(label?.getAttribute('data-slot')).not.toBe('tabs-reason');
    });
});

describe('Tabs, a disabled row in the overflow menu', () => {
    function stubMatchMedia(matches: boolean) {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches,
                media,
                onchange: null,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        );
    }
    const row = (value: string) =>
        document.body.querySelector<HTMLElement>(`[data-testid="tabs-menu-${value}"]`)!;

    it('is a disabled row that cannot be chosen', async () => {
        stubMatchMedia(false);
        const wrapper = mountTabs({ overflow: 'menu' });
        await flushPromises();
        await wrapper.get('[data-testid="tabs-menu"]').trigger('click');
        await flushPromises();
        for (const value of ['parts', 'invoice']) {
            expect(row(value).hasAttribute('data-disabled')).toBe(true);
            expect(row(value).getAttribute('aria-disabled')).toBe('true');
            row(value).click();
            row(value).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        }
        await flushPromises();
        expect(changes(wrapper)).toEqual([]);
        // The reason is the row's second line, in the menu's hint look.
        const reason = row('invoice').querySelector('[data-slot="tabs-menu-reason"]')!;
        expect(reason.textContent).toBe(REASON);
        expect(reason.className).toContain('text-[11px]');
        expect(reason.parentElement!.className).toBe('flex flex-col');
        expect(row('parts').querySelector('[data-slot="tabs-menu-reason"]')).toBeNull();
        expect(row('history').hasAttribute('data-disabled')).toBe(false);
        row('history').click();
        await flushPromises();
        expect(changes(wrapper)).toEqual(['history']);
    });

    it('draws a disabled link row as no link', async () => {
        stubMatchMedia(false);
        const wrapper = mountTabs({
            overflow: 'menu',
            kind: 'links',
            items: [
                { value: 'jobs', label: 'Jobs', to: '/jobs/1042' },
                { value: 'parts', label: 'Parts', to: '/jobs/1042/parts', disabled: true },
            ],
        });
        await flushPromises();
        await wrapper.get('[data-testid="tabs-menu"]').trigger('click');
        await flushPromises();
        expect(row('parts').tagName).toBe('SPAN');
        expect(row('parts').hasAttribute('href')).toBe(false);
        expect(row('parts').getAttribute('role')).toBe('menuitem');
        expect(row('parts').getAttribute('aria-disabled')).toBe('true');
        expect(row('jobs').tagName).toBe('A');
    });
});
