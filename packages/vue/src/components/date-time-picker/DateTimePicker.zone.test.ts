import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUiLabels } from '../../labels';
import DateTimePicker from './DateTimePicker.vue';

// The reader's zone, as the runtime reports it.
process.env.TZ = 'Europe/Berlin';

const mounted: ReturnType<typeof mount>[] = [];
beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
    document.documentElement.lang = 'en';
});
afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
    vi.useRealTimers();
    document.documentElement.lang = '';
});

function render(props: Record<string, unknown>, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(DateTimePicker, {
        props: { modelValue: null, ...props },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    const box = wrapper.element as HTMLElement;
    const input = box.querySelector('input')!;
    const zone = box.querySelector<HTMLElement>('[data-slot="date-time-zone"]');
    return { wrapper, box, input, zone };
}

function describedText(input: HTMLElement): string {
    return (input.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' | ');
}

describe('DateTimePicker shows its zone when it is not the reader’s', () => {
    it('names a foreign zone in the box, and describes the input with it', () => {
        const { zone, input } = render({
            timeZone: 'Europe/Helsinki',
            modelValue: '2026-12-12T12:30:00.000Z',
        });
        expect(zone).not.toBeNull();
        expect(zone!.querySelector('[data-zone-part="city"]')!.textContent).toBe('Helsinki');
        expect(zone!.querySelector('[data-zone-part="offset"]')!.textContent).toBe('UTC+2');
        expect(zone!.getAttribute('aria-hidden')).toBe('true');
        expect(describedText(input)).toContain('Times in Helsinki, UTC+02:00');
        expect(input.value).toBe('12.12.2026 14:30');
    });

    it('reads the offset at the value, so summer time is in it', () => {
        const { input } = render({
            timeZone: 'Europe/Helsinki',
            modelValue: '2026-07-01T09:00:00.000Z',
        });
        expect(describedText(input)).toContain('Times in Helsinki, UTC+03:00');
    });

    it('reads it for now when there is no value', () => {
        const { input } = render({ timeZone: 'America/New_York' });
        expect(describedText(input)).toContain('Times in New York, UTC−05:00');
    });

    it('says nothing for the reader’s own zone', () => {
        const { zone, input } = render({ timeZone: 'Europe/Berlin' });
        expect(zone).toBeNull();
        expect(input.hasAttribute('aria-describedby')).toBe(false);
    });

    it('draws the reader’s own zone too when asked to always', () => {
        const { zone, input } = render({ timeZone: 'Europe/Berlin', showTimeZone: 'always' });
        expect(zone!.querySelector('[data-zone-part="city"]')!.textContent).toBe('Berlin');
        expect(describedText(input)).toContain('Times in Berlin, UTC+01:00');
    });

    it('draws the device’s zone when asked to always and given none', () => {
        const { zone } = render({ showTimeZone: 'always' });
        expect(zone!.querySelector('[data-zone-part="city"]')!.textContent).toBe('Berlin');
    });

    it('draws nothing when asked never to', () => {
        const { zone, input } = render({ timeZone: 'Europe/Helsinki', showTimeZone: 'never' });
        expect(zone).toBeNull();
        expect(input.hasAttribute('aria-describedby')).toBe(false);
    });

    it('draws nothing for a wall time, which has no zone', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { zone } = render({ model: 'wall', timeZone: 'Europe/Helsinki' });
        expect(zone).toBeNull();
    });

    it('draws nothing for a zone the runtime refuses', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { zone } = render({ timeZone: 'Atlantis/Harbour' });
        expect(zone).toBeNull();
    });

    it('carries no tab stop, and the box can narrow it to the offset', () => {
        const { zone, box } = render({ timeZone: 'Europe/Helsinki' });
        expect(zone!.querySelector('[tabindex]')).toBeNull();
        expect(zone!.hasAttribute('tabindex')).toBe(false);
        // The field is no container: a shrink-to-fit field (a table cell, a w-fit panel) would
        // size to nothing. Nor is the zone, which is as wide as its content up to 30% of the box;
        // the part inside it that fills that width is what the city and the offset query.
        expect(box.className).not.toContain('@container');
        expect(zone!.className.split(/\s+/)).not.toContain('@container');
        expect(zone!.className).toContain('shrink-0');
        expect(
            zone!.querySelector('[data-zone-part="city"]')!.parentElement!.className.split(/\s+/),
        ).toContain('@container');
        expect(zone!.querySelector('[data-zone-part="city"]')!.className).toContain(
            '@[5.4rem]:inline',
        );
        expect(zone!.querySelector('[data-zone-part="offset"]')!.className).toContain(
            '@[5.4rem]:hidden',
        );
    });

    it('takes at most 30% of the box, and less for a short zone', () => {
        const { zone } = render({ timeZone: 'UTC' });
        const classes = zone!.className.split(/\s+/);
        expect(classes).toContain('max-w-[30%]');
        expect(classes).not.toContain('w-[30%]');
        // One grid track, as wide as the sizer asks and no wider than the cap allows.
        expect(classes).toContain('grid');
        expect(classes).toContain('grid-cols-[minmax(0,auto)]');
        const sizer = zone!.querySelector('[data-zone-part="size"]')!;
        expect(sizer.textContent).toBe('UTC');
        // The city's threshold is the sizer's floor, so a short city is still drawn as a city.
        expect(sizer.className.split(/\s+/)).toEqual(
            expect.arrayContaining(['invisible', 'h-0', 'min-w-[5.4rem]']),
        );
        // The visible part truncates inside the track, before the value does.
        const shown = zone!.querySelector('[data-zone-part="city"]')!.parentElement!;
        expect(shown.className.split(/\s+/)).toEqual(
            expect.arrayContaining(['truncate', 'min-w-0']),
        );
        expect(zone!.querySelector('[data-zone-part="city"]')!.textContent).toBe('UTC');
    });

    it('says nothing for the reader’s own zone under its other spelling', () => {
        const Real = Intl.DateTimeFormat;
        const Device = function (locale?: string | string[], options?: Intl.DateTimeFormatOptions) {
            const made = new Real(locale, options);
            if (options?.timeZone === undefined) {
                const resolved = made.resolvedOptions.bind(made);
                made.resolvedOptions = () => ({ ...resolved(), timeZone: 'Asia/Calcutta' });
            }
            return made;
        } as unknown as typeof Intl.DateTimeFormat;
        vi.stubGlobal('Intl', Object.create(Intl, { DateTimeFormat: { value: Device } }));
        try {
            const { zone } = render({ timeZone: 'Asia/Kolkata' });
            expect(zone).toBeNull();
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('joins a consumer’s description, the zone’s and an error’s, in that order', async () => {
        const hint = document.createElement('p');
        hint.id = 'pick-up-hint';
        hint.textContent = 'Opening hours apply';
        document.body.append(hint);
        const { input, wrapper } = render(
            { timeZone: 'Europe/Helsinki' },
            { 'aria-describedby': 'pick-up-hint' },
        );
        await wrapper.find('input').setValue('not a date');
        await wrapper.find('input').trigger('blur');
        const ids = input.getAttribute('aria-describedby')!.split(' ');
        expect(ids).toHaveLength(3);
        expect(ids[0]).toBe('pick-up-hint');
        expect(document.getElementById(ids[1]!)!.textContent).toBe('Times in Helsinki, UTC+02:00');
        expect(document.getElementById(ids[2]!)!.getAttribute('data-testid')).toBe(
            'date-field-error',
        );
    });

    it('follows the zone when it changes', async () => {
        const { wrapper } = render({ timeZone: 'Europe/Helsinki' });
        await wrapper.setProps({ timeZone: 'Europe/Berlin' });
        expect(wrapper.element.querySelector('[data-slot="date-time-zone"]')).toBeNull();
        await wrapper.setProps({ timeZone: 'Asia/Tokyo' });
        expect(wrapper.element.querySelector('[data-zone-part="city"]')!.textContent).toBe('Tokyo');
    });

    it('takes the description from the label contract', () => {
        const wrapper = mount(DateTimePicker, {
            props: { modelValue: null, timeZone: 'Europe/Helsinki' },
            global: { plugins: [createUiLabels({ dateTimeZone: 'Zeiten in {city}, {offset}' })] },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        const input = wrapper.element.querySelector('input')!;
        expect(describedText(input)).toBe('Zeiten in Helsinki, UTC+02:00');
    });
});
