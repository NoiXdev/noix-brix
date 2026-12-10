import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CronFieldView } from './CronFieldView';

afterEach(cleanup);

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

describe('the cron field page', () => {
    it('renders its sections, the English and the German wording', () => {
        const { container } = render(<CronFieldView />);
        const text = container.textContent ?? '';
        expect(text).toContain('A schedule in a form');
        expect(text).toContain('Monday to Friday at 07:30');
        expect(text).toContain('Hour: 25 is outside 0 to 23.');
        expect(text).toContain('Stunde: 25 liegt außerhalb von 0 bis 23.');
        expect(text).toContain('Montag bis Freitag um 07:30');
    });

    it('saves the normalised schedule, and refuses an invalid one', async () => {
        const { container } = render(<CronFieldView />);
        await settle();
        const form = container.querySelector('form')!;
        const input = form.querySelector<HTMLInputElement>('[data-slot="cron-field-input"]')!;
        act(() => {
            fireEvent.change(input, { target: { value: '@daily' } });
        });
        act(() => {
            fireEvent.submit(form);
        });
        expect(form.textContent).toContain('Last saved: 0 0 * * *');
        act(() => {
            fireEvent.change(input, { target: { value: '0 0 * * 8' } });
        });
        act(() => {
            fireEvent.submit(form);
        });
        expect(form.textContent).toContain('Last saved: refused: the schedule is not valid');
    });
});
