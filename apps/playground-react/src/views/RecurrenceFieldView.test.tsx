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
});
