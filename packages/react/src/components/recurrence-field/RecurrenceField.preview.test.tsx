import type { RecurrenceOccurrence } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type ComponentProps } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RecurrenceField } from './RecurrenceField';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));

// The workshop's evening course: Tuesdays at 18:00 from 19 January 2027, ten times.
const START = '2027-01-19T18:00';
const COURSE = 'FREQ=WEEKLY;BYDAY=TU;COUNT=10';

type Props = ComponentProps<typeof RecurrenceField>;

/** A parent that owns the excluded dates, as an application does. */
function Owned({ heard, ...props }: Props & { heard: string[][] }) {
    const [exdates, setExdates] = useState(props.exdates);
    return (
        <RecurrenceField
            {...props}
            exdates={exdates}
            onExdatesChange={(next) => {
                heard.push(next);
                setExdates(next);
            }}
        />
    );
}

function mountField(props: Partial<Props> = {}, owned = true) {
    const written: string[][] = [];
    const base = {
        start: START,
        timeZone: 'Europe/Berlin',
        locale: 'en-GB',
        value: COURSE,
        preview: true,
        ...props,
    } as Props;
    const view = owned
        ? render(<Owned {...base} heard={written} />)
        : render(<RecurrenceField {...base} onExdatesChange={(next) => written.push(next)} />);
    return { view, written };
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

    it('writes an unticked date into the excluded dates, and takes it out again', () => {
        const { written } = mountField({ exdates: [] });
        fireEvent.click(boxOf(dateRows()[2]!));
        expect(written).toEqual([['2027-02-02T18:00']]);
        expect(dateRows()[2]!.hasAttribute('data-excluded')).toBe(true);
        expect(group()!.textContent).toContain('9 of 10 kept');
        fireEvent.click(boxOf(dateRows()[2]!));
        expect(written[1]).toEqual([]);
    });

    it('takes out an exclusion written in another form when ticked again', () => {
        const { written } = mountField({ exdates: ['2027-01-26', 'X'] });
        expect(dateRows()[1]!.hasAttribute('data-excluded')).toBe(true);
        fireEvent.click(boxOf(dateRows()[1]!));
        expect(written).toEqual([['X']]);
    });

    it('keeps its own excluded dates when the caller gives none', () => {
        const { written } = mountField({}, false);
        fireEvent.click(boxOf(dateRows()[0]!));
        expect(written).toEqual([['2027-01-19T18:00']]);
        expect(dateRows()[0]!.hasAttribute('data-excluded')).toBe(true);
    });

    it('writes the start kind: a day for a day, an instant for an instant', () => {
        const day = mountField({ start: '2027-01-19', exdates: [] });
        fireEvent.click(boxOf(dateRows()[1]!));
        expect(day.written).toEqual([['2027-01-26']]);
        day.view.unmount();
        const instant = mountField({ start: '2027-01-19T17:00:00Z', exdates: [] });
        fireEvent.click(boxOf(dateRows()[1]!));
        expect(instant.written).toEqual([['2027-01-26T17:00:00.000Z']]);
    });

    it('shows the rest on Show more and moves the focus to the first of them', async () => {
        mountField();
        fireEvent.click(more()!);
        await settle();
        expect(dateRows()).toHaveLength(10);
        expect(more()).toBeNull();
        expect(document.activeElement).toBe(boxOf(dateRows()[5]!));
    });

    it('asks for a badge only for the dates shown, and for the rest once they are shown', async () => {
        const asked = new Set<string>();
        mountField({
            occurrenceBadge: (occurrence: RecurrenceOccurrence) => {
                asked.add(occurrence.date);
                return null;
            },
        });
        expect(asked.size).toBe(5);
        fireEvent.click(more()!);
        await settle();
        expect(asked.size).toBe(10);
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
        mountField({ value: 'FREQ=WEEKLY;BYDAY=TU' });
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
            { value: '' },
            { value: 'FREQ=HOURLY' },
            // A rule outside the limits is kept as text, so it lists nothing either.
            { frequencies: ['daily' as const] },
            { ends: ['never' as const] },
            { start: 'soon' },
            { preview: false },
        ]) {
            const { view } = mountField(props);
            expect(group()).toBeNull();
            view.unmount();
        }
    });

    it('greys the checkboxes out while disabled', () => {
        mountField({ disabled: true });
        expect(boxOf(dateRows()[0]!).hasAttribute('disabled')).toBe(true);
    });
});
