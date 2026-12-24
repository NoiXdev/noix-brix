import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RecurrenceFieldView } from './RecurrenceFieldView';

afterEach(cleanup);

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));

describe('the recurrence field page', () => {
    it('renders its sections, the English and the German wording', async () => {
        const { container } = render(<RecurrenceFieldView />);
        await settle();
        const text = container.textContent ?? '';
        expect(text).toContain('A rule in a form');
        expect(text).toContain('Weekly (every 2) on Monday and Wednesday, until 30 June 2027');
        expect(text).toContain('Every month on the third Monday');
        expect(text).toContain('FREQ=MONTHLY;BYMONTHDAY=1,15');
        expect(text).toContain('Jede 2. Woche am Montag und Mittwoch, bis 30. Juni 2027');
    });

    it('shows the course dates, the standing slot and the season opening', async () => {
        const { container } = render(<RecurrenceFieldView />);
        await settle();
        const text = container.textContent ?? '';
        expect(text).toContain('9 of 10 kept');
        expect(text).toContain('Closed');
        expect(text).toContain('Bench busy');
        expect(text).toContain('Every week on Saturday');
        expect(text).toContain('Every year on the last Saturday of March');
    });

    it('rewrites the weekday when the start moves', async () => {
        const { container, getByText } = render(<RecurrenceFieldView />);
        await settle();
        fireEvent.click(getByText('Move the start'));
        await settle();
        expect(container.textContent).toContain('Start 2027-01-26, rule FREQ=WEEKLY;BYDAY=TU');
    });

    it('draws a place the start is not on, and the yearly place in another month', async () => {
        const { container } = render(<RecurrenceFieldView />);
        await settle();
        const text = container.textContent ?? '';
        expect(text).toContain('Every month on the last Friday');
        expect(text).toContain('Every year on the fourth Thursday of November');
    });

    it("lists the caller's dates, while fetching, failed and for a kept rule", async () => {
        const { container, getByText } = render(<RecurrenceFieldView />);
        await settle();
        const text = container.textContent ?? '';
        expect(text).toContain('Bank holiday');
        expect(text).toContain('Excluded: 2027-02-26');
        expect(text).toContain('Updating the dates…');
        expect(
            container.querySelector('[data-slot="recurrence-field-dates"][aria-busy="true"]'),
        ).not.toBeNull();
        expect(text).toContain('The dates could not be listed.');
        expect(text).toContain('FREQ=MONTHLY;BYDAY=1MO,3MO');
        expect(
            container.querySelector('[dir="rtl"] [data-slot="recurrence-field-dates"]'),
        ).not.toBeNull();
        fireEvent.click(getByText('Try again'));
        await settle();
        expect(container.textContent).toContain('Asked again: 1');
    });
});
