import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ComboboxView } from './ComboboxView';

afterEach(cleanup);

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe('the combobox page', () => {
    it('renders its sections', () => {
        const { container } = render(<ComboboxView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Empty, and with a value chosen');
        expect(text).toContain('Focus, loading, no matches and disabled');
        expect(text).toContain('Among its neighbours, with an error');
        expect(text).toContain('String ids');
        expect(container.querySelectorAll('[role="combobox"]').length).toBe(10);
    });

    it('reports the string id of the customer chosen', () => {
        const { container } = render(<ComboboxView />);
        const field = [...container.querySelectorAll<HTMLInputElement>('[role="combobox"]')].find(
            (el) => el.value === 'Tomas Weber',
        )!;
        expect(container.textContent).toContain('Chosen id: cus_9b21');
        fireEvent.keyDown(field, { key: 'ArrowDown' });
        fireEvent.keyDown(field, { key: 'ArrowDown' });
        fireEvent.keyDown(field, { key: 'Enter' });
        expect(container.textContent).toContain('Chosen id: cus_c04d');
    });

    it('filters its list by what is typed, after the debounce', async () => {
        const { container } = render(<ComboboxView />);
        const first = container.querySelectorAll<HTMLInputElement>('[role="combobox"]')[0]!;

        fireEvent.change(first, { target: { value: 'priya' } });
        await wait(300);

        const rows = container.querySelectorAll('[data-testid^="combobox-option-"]');
        expect([...rows].map((row) => row.textContent)).toEqual(['Priya Nair']);
    });

    it('shows the error on a save with nothing chosen, on the input and its edge', () => {
        const { container } = render(<ComboboxView />);

        fireEvent.submit(container.querySelector('form')!);

        const assignee = container.querySelector<HTMLInputElement>(
            '[placeholder="Search the bench…"][aria-invalid="true"]',
        )!;
        expect(assignee.parentElement!.getAttribute('aria-invalid')).toBe('true');
        expect(container.textContent).toContain('Choose who takes this job.');
    });

    it('puts the id the measured state looks for on one input', () => {
        const { container } = render(<ComboboxView />);
        expect(container.querySelector('#combobox-with-a-value')).not.toBeNull();
    });

    it('appends a created customer to the list and chooses it', () => {
        const { container } = render(<ComboboxView />);
        const field = container.querySelector<HTMLInputElement>('#combobox-creatable')!;
        fireEvent.change(field, { target: { value: '  Alex Nakamura ' } });
        const row = container.querySelector<HTMLElement>('[data-testid="combobox-create"]')!;
        expect(row.textContent).toContain('Create “Alex Nakamura”');
        fireEvent.click(row);
        expect(field.value).toBe('Alex Nakamura');
        expect(container.querySelector('[data-testid="combobox-create"]')).toBeNull();
    });
});
