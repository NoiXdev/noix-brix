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
        expect(headings()).toEqual(['On this device', 'Europe', 'America']);
        expect(rows().filter((r) => r.textContent?.includes('Berlin'))).toHaveLength(1);
        expect(rows()[0]!.textContent).toContain('Berlin');
    });

    it('describes each option by its generic name and its offset now', async () => {
        mountSelect();
        await open();
        expect(described(rows()[0]!)).toBe('Central European Time, currently UTC+01:00');
    });

    it("starts the search with a key typed on the closed trigger, as the search select's does", async () => {
        mountSelect();
        await new Promise((resolve) => setTimeout(resolve, 5));
        trigger().focus();
        trigger().dispatchEvent(
            new KeyboardEvent('keydown', { key: 'L', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(search().value).toBe('L');
        expect(document.activeElement).toBe(search());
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
        expect(rows().at(-1)!.textContent).toContain('Nordamerikanische');
    });

    it('takes its language from the prop over the document', async () => {
        document.documentElement.lang = 'de';
        mountSelect({ locale: 'en' });
        await open();
        expect(rows().at(-1)!.textContent).toContain('Eastern Time');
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

/** The runtime's own list, as an engine that spells it `spelling` gives it. */
function runtimeList(zones: string[]): void {
    vi.stubGlobal('Intl', Object.create(Intl, { supportedValuesOf: { value: () => zones } }));
}

/** Counts `Intl.DateTimeFormat` constructions from here on, with every cache of core's cold. */
function countFormatters(): () => number {
    let made = 0;
    const Real = Intl.DateTimeFormat;
    const Counting = function (...args: ConstructorParameters<typeof Real>) {
        made += 1;
        return new Real(...args);
    } as unknown as typeof Intl.DateTimeFormat;
    vi.stubGlobal('Intl', Object.create(Intl, { DateTimeFormat: { value: Counting } }));
    return () => made;
}

const LEGACY = ['Asia/Calcutta', 'Europe/Kiev', 'Europe/Berlin', 'America/New_York'];
const MODERN = ['Asia/Kolkata', 'Europe/Kyiv', 'Europe/Berlin', 'America/New_York', 'UTC'];

function mountDefault(props: Record<string, unknown> = {}) {
    return mountSelect({ zones: undefined, ...props });
}

describe('TimeZoneSelect, one zone under two spellings', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('shows a stored modern id as the listed legacy option, chosen', async () => {
        runtimeList(LEGACY);
        const wrapper = mountDefault({ modelValue: 'Asia/Kolkata' });
        await flushPromises();
        expect(trigger().textContent).toContain('Calcutta');
        expect(trigger().querySelector('[data-slot="search-select-unavailable"]')).toBeNull();
        await open();
        const chosen = rows().find((r) => r.getAttribute('aria-selected') === 'true');
        expect(chosen?.textContent).toContain('Calcutta');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('shows a stored legacy id as the listed modern option, chosen', async () => {
        runtimeList(MODERN);
        mountDefault({ modelValue: 'Europe/Kiev' });
        await flushPromises();
        expect(trigger().textContent).toContain('Kyiv');
        expect(trigger().querySelector('[data-slot="search-select-unavailable"]')).toBeNull();
    });

    it('emits the listed id on a new choice, and nothing on the stored zone chosen again', async () => {
        runtimeList(LEGACY);
        const wrapper = mountDefault({ modelValue: 'Asia/Kolkata' });
        await open();
        rows()
            .find((r) => r.getAttribute('aria-selected') === 'true')!
            .click();
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        await open();
        rows()
            .find((r) => r.textContent?.includes('Kiev'))!
            .click();
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toEqual([['Europe/Kiev']]);
    });

    it('offers UTC where the runtime lists none, and finds it by "utc"', async () => {
        runtimeList(LEGACY);
        mountDefault();
        await open();
        search().value = 'utc';
        search().dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 300));
        await flushPromises();
        expect(rows().map((r) => r.getAttribute('data-testid'))).toContain(
            'search-select-option-UTC',
        );
        expect(headings()).toContain('Other');
    });

    it('finds a zone by the other spelling of its city', async () => {
        runtimeList(LEGACY);
        mountDefault();
        await open();
        search().value = 'kolkata';
        search().dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 300));
        await flushPromises();
        expect(rows()).toHaveLength(1);
        expect(rows()[0]!.textContent).toContain('Calcutta');
    });
});

describe('TimeZoneSelect, the fix wave', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('builds at most four formatters for a closed field, and none on a second opening', async () => {
        const count = countFormatters();
        mountDefault({ modelValue: 'Europe/Berlin', locale: 'it' });
        await flushPromises();
        expect(count()).toBeLessThanOrEqual(4);
        await open();
        escape(search());
        await settle();
        const opened = count();
        await open();
        expect(count()).toBe(opened);
    });

    it('treats an empty value as none, not as an unavailable zone', async () => {
        mountSelect({ modelValue: '' });
        await flushPromises();
        expect(trigger().textContent).toContain('Choose a time zone');
        expect(trigger().querySelector('[data-slot="search-select-unavailable"]')).toBeNull();
    });

    it('reads an unreadable now as now', async () => {
        mountSelect({ modelValue: 'Europe/Berlin', now: new Date(Number.NaN) });
        await flushPromises();
        expect(trigger().textContent).toMatch(/UTC\+0[12]:00/);
    });

    it('reads the offsets again when the list opens', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
        mountSelect({ modelValue: 'Europe/Berlin', now: undefined });
        await flushPromises();
        expect(trigger().textContent).toContain('UTC+01:00');
        vi.setSystemTime(new Date('2026-07-15T12:00:00Z'));
        await open();
        const berlin = rows().find((r) => r.textContent?.includes('Berlin'))!;
        expect(berlin.textContent).toContain('UTC+02:00');
    });

    it('drops an abandoned search: the trigger keeps its offset and the next opening its place', async () => {
        mountSelect({ modelValue: 'Europe/Lisbon' });
        await open();
        search().value = 'hel';
        search().dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 300));
        await flushPromises();
        escape(search());
        await settle();
        expect(trigger().textContent).toContain('UTC+00:00');
        await open();
        await settle();
        const active = search().getAttribute('aria-activedescendant');
        expect(active).toBeTruthy();
        expect(document.getElementById(active!)?.textContent).toContain('Lisbon');
    });

    it("names zones in the date families' language when the document gives none it can use", async () => {
        document.documentElement.lang = 'en_US';
        mountSelect();
        await open();
        expect(rows()[0]!.textContent).toContain('Mitteleuropäische');
    });

    it('forwards its three glyph slots', async () => {
        const wrapper = mount(TimeZoneSelect, {
            props: { modelValue: 'Europe/Berlin', zones: ZONES, now: JAN },
            slots: {
                'chevron-icon': () => h('i', { 'data-testid': 'own-chevron' }),
                'clear-icon': () => h('i', { 'data-testid': 'own-clear' }),
                'search-icon': () => h('i', { 'data-testid': 'own-search' }),
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await flushPromises();
        expect(wrapper.find('[data-testid="own-chevron"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="own-clear"]').exists()).toBe(true);
        await open();
        expect(document.querySelector('[data-testid="own-search"]')).not.toBeNull();
    });
});
