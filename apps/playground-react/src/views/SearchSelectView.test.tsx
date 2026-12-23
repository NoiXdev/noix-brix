import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SearchSelectView } from './SearchSelectView';

afterEach(cleanup);

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe('the search select page', () => {
    it('renders its sections', () => {
        const { container } = render(<SearchSelectView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Empty, with a value, and creatable');
        expect(text).toContain('Filtered by the caller');
        expect(text).toContain('Focus, loading, no matches and disabled');
        expect(text).toContain('Among its neighbours, with an error');
        expect(text).toContain('Descriptions and hints');
        expect(text).toContain('Groups');
        expect(text).toContain('A none row');
        expect(text).toContain('A tree of places');
        expect(text).toContain('A mark before the label');
        expect(text).toContain('An unavailable value');
        expect(text).toContain('A kept value');
        expect(text).toContain('Search from open');
        expect(container.querySelectorAll('[role="combobox"]').length).toBe(19);
    });

    it('puts the ids the measured states look for on one trigger each', () => {
        const { container } = render(<SearchSelectView />);
        expect(container.querySelector('#search-select-with-a-value')).not.toBeNull();
        expect(container.querySelector('#search-select-creatable')).not.toBeNull();
        expect(container.querySelector('#search-select-shelf')).not.toBeNull();
    });

    it('chooses a mechanic and then no mechanic from the none row', () => {
        const { container } = render(<SearchSelectView />);
        const trigger = container.querySelector<HTMLElement>('#search-select-none-row')!;
        expect(trigger.textContent).toContain('Assign a mechanic');
        fireEvent.click(trigger);
        const row = () => container.querySelector<HTMLElement>('[data-slot="search-select-none"]')!;
        expect(row().getAttribute('aria-selected')).toBe('true');
        fireEvent.click(container.querySelector('[data-testid="search-select-option-3"]')!);
        expect(trigger.textContent).toContain('Priya Nair');

        fireEvent.click(trigger);
        expect(row().textContent).toBe('No mechanic yet');
        fireEvent.click(row());
        expect(trigger.textContent).toContain('Assign a mechanic');
    });

    it('draws the grouped shelf under its three headings', () => {
        const { container } = render(<SearchSelectView />);
        fireEvent.click(container.querySelector('#search-select-shelf')!);
        const headings = [
            ...container.querySelectorAll('[data-slot="search-select-group-heading"]'),
        ].map((h) => h.textContent);
        expect(headings).toEqual(['Brakes', 'Drivetrain', 'Wheels']);
    });

    it('shows the kept customer with the caller text', () => {
        const { container } = render(<SearchSelectView />);
        expect(container.textContent).toContain('Former customer (removed)');
    });

    it('loads the first page when the search-from-open list opens', async () => {
        const { container } = render(<SearchSelectView />);
        const buttons = container.querySelectorAll<HTMLElement>('[role="combobox"]');
        const opener = [...buttons].find((b) =>
            b.textContent?.includes('Open to load the customer book'),
        )!;
        fireEvent.click(opener);
        expect(container.textContent).toContain('Loading');
        await act(() => wait(500));
        expect(container.querySelectorAll('[data-testid^="search-select-option-"]').length).toBe(
            10,
        );
    });

    it('appends a created entry to the list and selects it', () => {
        const { container } = render(<SearchSelectView />);
        const creatable = container.querySelector<HTMLElement>('#search-select-creatable')!;

        fireEvent.click(creatable);
        fireEvent.change(container.querySelector('[data-testid="search-select-search"]')!, {
            target: { value: 'Alex Nakamura' },
        });
        fireEvent.click(container.querySelector('[data-testid="search-select-create"]')!);

        expect(creatable.textContent).toContain('Alex Nakamura');
    });

    it('narrows the caller-filtered list to what the page answers, after the debounce', async () => {
        const { container } = render(<SearchSelectView />);
        const buttons = container.querySelectorAll<HTMLElement>('[role="combobox"]');
        const remote = [...buttons].find((b) =>
            b.textContent?.includes('Search the customer book'),
        )!;

        fireEvent.click(remote);
        fireEvent.change(container.querySelector('[data-testid="search-select-search"]')!, {
            target: { value: 'priya' },
        });
        await wait(300);

        const rows = container.querySelectorAll('[data-testid^="search-select-option-"]');
        expect([...rows].map((r) => r.textContent)).toEqual(['Priya Nair']);
    });

    it('shows the error on a save with nothing chosen, on the trigger', () => {
        const { container } = render(<SearchSelectView />);

        fireEvent.submit(container.querySelector('form')!);

        const trigger = container.querySelector('form [role="combobox"]')!;
        expect(trigger.getAttribute('aria-invalid')).toBe('true');
        expect(container.textContent).toContain('Choose whose bicycle this is.');
    });

    it('marks the status with a dot and the kept mechanic as unavailable', () => {
        const { container } = render(<SearchSelectView />);
        const buttons = [...container.querySelectorAll<HTMLElement>('[role="combobox"]')];
        const status = buttons.find((b) => b.textContent?.includes('Waiting for parts'))!;
        expect(status.querySelector('[data-slot="search-select-mark"]')).not.toBeNull();
        const mechanic = buttons.find((b) => b.textContent?.includes('Jonas Brandt'))!;
        expect(mechanic.querySelector('[data-slot="search-select-unavailable"]')!.textContent).toBe(
            'Unavailable',
        );
    });
});
