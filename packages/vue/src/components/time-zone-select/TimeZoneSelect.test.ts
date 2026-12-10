import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import * as barrel from '../../index';
import Dialog from '../dialog/Dialog.vue';
import PopoverPanel from '../popover-panel/PopoverPanel.vue';
import TimeZoneSelect from './TimeZoneSelect.vue';

process.env.TZ = 'Europe/Berlin';

const ZONES = [
    'Europe/Berlin',
    'Europe/Lisbon',
    'Europe/London',
    'Europe/Helsinki',
    'America/New_York',
];
const JAN = new Date('2026-01-15T12:00:00Z');

const mounted: VueWrapper[] = [];
beforeEach(() => {
    document.documentElement.lang = 'en';
});
afterEach(() => {
    mounted.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = '';
    document.documentElement.lang = '';
    vi.useRealTimers();
});

function mountSelect(props: Record<string, unknown> = {}) {
    const held: { w?: VueWrapper } = {};
    const wrapper: VueWrapper = mount(TimeZoneSelect, {
        props: {
            modelValue: null,
            zones: ZONES,
            now: JAN,
            ...props,
            'onUpdate:modelValue': (v: string | null) => held.w?.setProps({ modelValue: v }),
        },
        attachTo: document.body,
    });
    held.w = wrapper;
    mounted.push(wrapper);
    return wrapper;
}

const trigger = () => document.querySelector<HTMLElement>('[data-testid="search-select-trigger"]')!;
const search = () =>
    document.querySelector<HTMLInputElement>('[data-testid="search-select-search"]')!;
const rows = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const headings = () =>
    [...document.querySelectorAll<HTMLElement>('[role="group"]')].map((g) =>
        document.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent?.trim(),
    );
const described = (el: Element) =>
    (el.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent?.trim())
        .filter(Boolean)
        .join(', ');

const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};
const escape = (target: Element) =>
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );

async function open() {
    trigger().click();
    await flushPromises();
}

describe('TimeZoneSelect', () => {
    it('is in the barrel', () => {
        expect(barrel.TimeZoneSelect).toBe(TimeZoneSelect);
    });

    it('heads the list with the device zone and does not repeat it under its region', async () => {
        mountSelect();
        await open();
        expect(headings()).toEqual(['On this device', 'America', 'Europe']);
        expect(rows().filter((r) => r.textContent?.includes('Berlin'))).toHaveLength(1);
        expect(rows()[0]!.textContent).toContain('Berlin');
    });

    it('describes each option by its generic name and its offset now', async () => {
        mountSelect();
        await open();
        expect(described(rows()[0]!)).toBe('Central European Time, currently UTC+01:00');
    });

    it('narrows to the zones of an offset typed', async () => {
        mountSelect();
        await open();
        search().value = '+2';
        search().dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 300));
        await flushPromises();
        expect(rows().map((r) => r.getAttribute('data-testid'))).toHaveLength(1);
        expect(rows()[0]!.textContent).toContain('Helsinki');
    });

    it('shows the city and the offset in the trigger, and emits the id on a pick', async () => {
        const wrapper = mountSelect({ modelValue: 'Europe/Berlin' });
        await flushPromises();
        expect(trigger().textContent).toContain('Berlin');
        expect(trigger().textContent).toContain('UTC+01:00');
        await open();
        rows()
            .find((r) => r.textContent?.includes('Lisbon'))!
            .click();
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toEqual([['Europe/Lisbon']]);
    });

    it('reads the offset for the date it is given', async () => {
        mountSelect({ modelValue: 'Europe/Berlin', now: new Date('2026-07-15T12:00:00Z') });
        await flushPromises();
        expect(trigger().textContent).toContain('UTC+02:00');
    });

    it('shows an unknown stored zone as unavailable, never replaced', async () => {
        const wrapper = mountSelect({ modelValue: 'Mars/Olympus' });
        await flushPromises();
        expect(trigger().textContent).toContain('Mars/Olympus');
        expect(trigger().querySelector('[data-slot="search-select-unavailable"]')).not.toBeNull();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('names its regions and its fields from the contract, in the document language', async () => {
        document.documentElement.lang = 'de';
        mountSelect();
        expect(trigger().textContent).toContain('Choose a time zone');
        await open();
        expect(search().placeholder).toBe('Search a city or an offset');
        expect(rows()[1]!.textContent).toContain('Nordamerikanische');
    });

    it('takes its language from the prop over the document', async () => {
        document.documentElement.lang = 'de';
        mountSelect({ locale: 'en' });
        await open();
        expect(rows()[1]!.textContent).toContain('Eastern Time');
    });

    it('closes one layer per Escape inside a dialog and a popover panel', async () => {
        const dialogOpen = ref(true);
        const panelOpen = ref(true);
        const host = mount(
            defineComponent({
                setup: () => () => [
                    h(
                        Dialog,
                        {
                            open: dialogOpen.value,
                            'onUpdate:open': (v: boolean) => (dialogOpen.value = v),
                            title: 'Pick-up',
                        },
                        {
                            default: () =>
                                h(TimeZoneSelect, { modelValue: null, zones: ZONES, now: JAN }),
                        },
                    ),
                ],
            }),
            { attachTo: document.body },
        );
        await flushPromises();
        trigger().click();
        await flushPromises();
        escape(search());
        await settle();
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        expect(dialogOpen.value).toBe(true);
        // The next Escape is not a dead key: it closes the dialog.
        escape(trigger());
        await settle();
        expect(dialogOpen.value).toBe(false);
        host.unmount();

        const second = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        PopoverPanel,
                        {
                            open: panelOpen.value,
                            'onUpdate:open': (v: boolean) => (panelOpen.value = v),
                        },
                        {
                            trigger: () => h('button', { type: 'button' }, 'Zone'),
                            panel: () =>
                                h(TimeZoneSelect, { modelValue: null, zones: ZONES, now: JAN }),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        await flushPromises();
        trigger().click();
        await flushPromises();
        escape(search());
        await settle();
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        expect(panelOpen.value).toBe(true);
        escape(trigger());
        await settle();
        expect(panelOpen.value).toBe(false);
        second.unmount();
    });
});
