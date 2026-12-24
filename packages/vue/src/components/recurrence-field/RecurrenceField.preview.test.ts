import { mount, type VueWrapper } from '@vue/test-utils';
import type { RecurrenceOccurrence } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import RecurrenceField from './RecurrenceField.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

// The workshop's evening course: Tuesdays at 18:00 from 19 January 2027, ten times.
const START = '2027-01-19T18:00';
const COURSE = 'FREQ=WEEKLY;BYDAY=TU;COUNT=10';

function mountField(props: Record<string, unknown> = {}) {
    const written: string[][] = [];
    const held: { wrapper?: VueWrapper } = {};
    const wrapper = mount(RecurrenceField, {
        props: {
            start: START,
            timeZone: 'Europe/Berlin',
            locale: 'en-GB',
            modelValue: COURSE,
            preview: true,
            'onUpdate:exdates': (value: string[]) => {
                written.push(value);
                if ('exdates' in props) void held.wrapper?.setProps({ exdates: value });
            },
            ...props,
        },
        attachTo: document.body,
    });
    held.wrapper = wrapper;
    mounted.push(wrapper);
    return { wrapper, written };
}

const group = () => document.querySelector<HTMLElement>('[data-slot="recurrence-field-dates"]');
const dateRows = () => [
    ...document.querySelectorAll<HTMLElement>('[data-slot="recurrence-field-date"]'),
];
const boxOf = (row: HTMLElement) => row.querySelector<HTMLElement>('[role="checkbox"]')!;
const more = () =>
    document.querySelector<HTMLButtonElement>('[data-slot="recurrence-field-dates-more"]');

describe('RecurrenceField, its dates', () => {
    it('lists the first five dates in a group named by its heading, with the count', () => {
        mountField({ exdates: ['2027-01-26T18:00'] });
        const dates = group()!;
        expect(dates.getAttribute('role')).toBe('group');
        const heading = document.getElementById(dates.getAttribute('aria-labelledby')!);
        expect(heading?.textContent).toBe('Dates');
        const count = document.getElementById(dates.getAttribute('aria-describedby')!);
        expect(count?.textContent).toBe('9 of 10 kept');
        expect(dateRows().map((row) => row.querySelector('label')?.textContent)).toEqual([
            'Tue, 19 Jan 2027, 18:00',
            'Tue, 26 Jan 2027, 18:00',
            'Tue, 2 Feb 2027, 18:00',
            'Tue, 9 Feb 2027, 18:00',
            'Tue, 16 Feb 2027, 18:00',
        ]);
        expect(more()?.textContent?.trim()).toBe('Show 5 more');
        expect(document.querySelector('[data-slot="recurrence-field-dates-limit"]')).toBeNull();
    });

    it('names each checkbox by its date and strikes an excluded one through', () => {
        mountField({ exdates: ['2027-01-26T18:00'] });
        const [first, second] = dateRows();
        const box = boxOf(second!);
        const label = second!.querySelector('label')!;
        expect(label.getAttribute('for')).toBe(box.id);
        expect(box.getAttribute('aria-checked')).toBe('false');
        expect(second!.hasAttribute('data-excluded')).toBe(true);
        expect(label.className).toContain('line-through');
        expect(label.className).toContain('text-muted-foreground');
        expect(boxOf(first!).getAttribute('aria-checked')).toBe('true');
        expect(first!.querySelector('label')!.className).not.toContain('line-through');
    });

    it('writes an unticked date into the excluded dates, and takes it out again', async () => {
        const { written } = mountField({ exdates: [] });
        boxOf(dateRows()[2]!).click();
        await nextTick();
        expect(written).toEqual([['2027-02-02T18:00']]);
        expect(dateRows()[2]!.hasAttribute('data-excluded')).toBe(true);
        expect(group()!.textContent).toContain('9 of 10 kept');
        boxOf(dateRows()[2]!).click();
        await nextTick();
        expect(written[1]).toEqual([]);
    });

    it('takes out an exclusion written in another form when ticked again', async () => {
        const { written } = mountField({ exdates: ['2027-01-26', 'X'] });
        expect(dateRows()[1]!.hasAttribute('data-excluded')).toBe(true);
        boxOf(dateRows()[1]!).click();
        await nextTick();
        expect(written).toEqual([['X']]);
    });

    it('keeps its own excluded dates when the caller gives none', async () => {
        const { written } = mountField();
        boxOf(dateRows()[0]!).click();
        await nextTick();
        expect(written).toEqual([['2027-01-19T18:00']]);
        expect(dateRows()[0]!.hasAttribute('data-excluded')).toBe(true);
    });

    it('writes the start kind: a day for a day, an instant for an instant', async () => {
        const day = mountField({ start: '2027-01-19', exdates: [] });
        boxOf(dateRows()[1]!).click();
        await nextTick();
        expect(day.written).toEqual([['2027-01-26']]);
        day.wrapper.unmount();
        const instant = mountField({ start: '2027-01-19T17:00:00Z', exdates: [] });
        boxOf(dateRows()[1]!).click();
        await nextTick();
        expect(instant.written).toEqual([['2027-01-26T17:00:00.000Z']]);
    });

    it('shows the rest on Show more and moves the focus to the first of them', async () => {
        mountField();
        more()!.click();
        await nextTick();
        await nextTick();
        expect(dateRows()).toHaveLength(10);
        expect(more()).toBeNull();
        expect(document.activeElement).toBe(boxOf(dateRows()[5]!));
    });

    it('asks for a badge once for each date shown, and for the rest once they are shown', async () => {
        const asked: string[] = [];
        mountField({
            occurrenceBadge: (occurrence: RecurrenceOccurrence) => {
                asked.push(occurrence.date);
                return null;
            },
        });
        expect(asked).toHaveLength(5);
        more()!.click();
        await nextTick();
        expect(asked).toHaveLength(15);
        expect(new Set(asked).size).toBe(10);
    });

    it('draws the caller badge at the end of a date row', () => {
        const badge = (occurrence: RecurrenceOccurrence) =>
            occurrence.date === '2027-02-09'
                ? { label: 'Closed', tone: 'danger' as const }
                : occurrence.date === '2027-02-16'
                  ? { label: 'Bench busy', tone: 'warning' as const }
                  : null;
        mountField({ occurrenceBadge: badge });
        const badges = dateRows().map((row) => {
            const found = row.querySelector('[data-slot="badge"]');
            return found ? [found.textContent?.trim(), found.getAttribute('data-tone')] : null;
        });
        expect(badges).toEqual([null, null, null, ['Closed', 'danger'], ['Bench busy', 'warning']]);
        // The badge is outside the label, so the checkbox is named by its date alone.
        expect(dateRows()[3]!.querySelector('label')?.textContent).toBe('Tue, 9 Feb 2027, 18:00');
    });

    it('says the list stops at 100 dates for a rule with no end', () => {
        mountField({ modelValue: 'FREQ=WEEKLY;BYDAY=TU' });
        expect(group()!.textContent).toContain('100 of 100 kept');
        expect(
            document
                .querySelector('[data-slot="recurrence-field-dates-limit"]')
                ?.textContent?.trim(),
        ).toBe('Only the first 100 dates are listed.');
        expect(more()?.textContent?.trim()).toBe('Show 95 more');
    });

    it('lists nothing for no repeat, a kept rule, an unreadable start or without preview', () => {
        for (const props of [
            { modelValue: '' },
            { modelValue: 'FREQ=HOURLY' },
            // A rule outside the limits is kept as text, so it lists nothing either.
            { frequencies: ['daily'] },
            { ends: ['never'] },
            { start: 'soon' },
            { preview: false },
        ]) {
            const { wrapper } = mountField(props);
            expect(group()).toBeNull();
            wrapper.unmount();
        }
    });

    it('greys the checkboxes out while disabled', () => {
        mountField({ disabled: true });
        expect(boxOf(dateRows()[0]!).hasAttribute('disabled')).toBe(true);
    });
});

describe("RecurrenceField, the caller's dates", () => {
    // The dates the workshop's own calendar lists for the course: one moved off its Tuesday.
    const LISTED = [
        { value: '2027-01-19T18:00', date: '2027-01-19', time: '18:00' },
        {
            value: '2027-01-27T18:00',
            date: '2027-01-27',
            time: '18:00',
            badge: { label: 'Moved by the workshop', tone: 'info' as const },
        },
        { value: '2027-02-02T18:00', date: '2027-02-02', time: '18:00', badge: null },
    ];
    const texts = () => dateRows().map((row) => row.querySelector('label')?.textContent);

    it('lists the dates as given, expanding nothing, with their badges', () => {
        const asked: string[] = [];
        mountField({
            occurrences: LISTED,
            exdates: ['2027-02-02T18:00'],
            occurrenceBadge: (occurrence: RecurrenceOccurrence) => {
                asked.push(occurrence.value);
                return null;
            },
        });
        expect(texts()).toEqual([
            'Tue, 19 Jan 2027, 18:00',
            'Wed, 27 Jan 2027, 18:00',
            'Tue, 2 Feb 2027, 18:00',
        ]);
        expect(dateRows()[1]!.querySelector('[data-slot="badge"]')?.textContent?.trim()).toBe(
            'Moved by the workshop',
        );
        // Asked only for the date that gives no badge of its own; `null` is none.
        expect(asked).toEqual(['2027-01-19T18:00']);
        expect(dateRows()[2]!.hasAttribute('data-excluded')).toBe(true);
        expect(group()!.textContent).toContain('2 of 3 kept');
        expect(more()).toBeNull();
    });

    it('writes an unticked date into the excluded dates, as for its own', async () => {
        const { written } = mountField({ occurrences: LISTED, exdates: [] });
        boxOf(dateRows()[1]!).click();
        await nextTick();
        expect(written).toEqual([['2027-01-27T18:00']]);
        expect(dateRows()[1]!.hasAttribute('data-excluded')).toBe(true);
    });

    it('lists them for a rule the field keeps as text, never for no repeat', () => {
        const { wrapper } = mountField({
            modelValue: 'FREQ=MONTHLY;BYDAY=1MO,3MO',
            occurrences: LISTED,
        });
        expect(texts()).toHaveLength(3);
        wrapper.unmount();
        mountField({ modelValue: '', occurrences: LISTED });
        expect(group()).toBeNull();
    });

    it('draws the limit line the caller asks for', () => {
        mountField({ occurrences: LISTED, occurrencesLimited: true });
        expect(
            document
                .querySelector('[data-slot="recurrence-field-dates-limit"]')
                ?.textContent?.trim(),
        ).toBe('Only the first 3 dates are listed.');
    });

    it('keeps the old dates while the caller fetches, their boxes disabled', () => {
        mountField({ occurrences: LISTED, occurrencesPending: true });
        const dates = group()!;
        expect(dates.getAttribute('aria-busy')).toBe('true');
        const count = document.getElementById(dates.getAttribute('aria-describedby')!)!;
        expect(count.textContent?.trim()).toBe('Updating the dates…');
        expect(count.querySelector('[data-slot="spinner"]')).not.toBeNull();
        expect(count.querySelector('[role="status"]')).toBeNull();
        expect(texts()).toHaveLength(3);
        for (const row of dateRows()) expect(boxOf(row).hasAttribute('disabled')).toBe(true);
        expect(dateRows()[0]!.querySelector('label')!.className).not.toContain('opacity');
    });

    it('draws the waiting words with no old dates to keep', () => {
        mountField({ occurrences: [], occurrencesPending: true });
        expect(group()!.getAttribute('aria-busy')).toBe('true');
        expect(group()!.textContent).toContain('Updating the dates…');
        expect(dateRows()).toHaveLength(0);
    });

    it('says the dates could not be listed, and asks again', async () => {
        let retried = 0;
        const { wrapper } = mountField({
            occurrences: LISTED,
            occurrencesError: true,
            onOccurrencesRetry: () => (retried += 1),
        });
        const failed = document.querySelector('[data-slot="recurrence-field-dates-error"]')!;
        expect(failed.textContent).toContain('The dates could not be listed.');
        expect(failed.querySelector('.text-destructive')?.textContent).toBe(
            'The dates could not be listed.',
        );
        expect(dateRows()).toHaveLength(0);
        expect(group()!.hasAttribute('aria-describedby')).toBe(false);
        const retry = document.querySelector<HTMLButtonElement>(
            '[data-slot="recurrence-field-dates-retry"]',
        )!;
        expect(retry.textContent?.trim()).toBe('Try again');
        retry.click();
        expect(retried).toBe(1);
        // While the caller asks again, the waiting look wins over the failure.
        await wrapper.setProps({ occurrencesPending: true });
        expect(document.querySelector('[data-slot="recurrence-field-dates-error"]')).toBeNull();
        expect(group()!.textContent).toContain('Updating the dates…');
    });

    it('moves the focus to the group when Try again goes', async () => {
        const { wrapper } = mountField({ occurrences: LISTED, occurrencesError: true });
        const retry = document.querySelector<HTMLButtonElement>(
            '[data-slot="recurrence-field-dates-retry"]',
        )!;
        retry.focus();
        retry.click();
        await wrapper.setProps({ occurrencesPending: true });
        await nextTick();
        expect(retry.isConnected).toBe(false);
        expect(group()!.getAttribute('tabindex')).toBe('-1');
        expect(document.activeElement).toBe(group());
    });

    it('shows the first five again for a new list', async () => {
        const long = Array.from({ length: 7 }, (_, index) => {
            const day = String(19 + index).padStart(2, '0');
            return { value: `2027-01-${day}T18:00`, date: `2027-01-${day}`, time: '18:00' };
        });
        const { wrapper } = mountField({ occurrences: long });
        more()!.click();
        await nextTick();
        expect(dateRows()).toHaveLength(7);
        await wrapper.setProps({ occurrences: [...long] });
        expect(dateRows()).toHaveLength(5);
        expect(more()?.textContent?.trim()).toBe('Show 2 more');
    });
});
