import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ChipView } from './ChipView';

afterEach(cleanup);

describe('the chip page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<ChipView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of ['Five tones', 'Icon and count', 'Removable', 'Toggle'])
            expect(text).toContain(title);
        expect(text).toContain('Locked and disabled');
        expect(text).toContain('Tags under a field');
    });

    it('removes a tag from the live list and puts all three back on reset', () => {
        const { container, getByRole, getAllByRole } = render(<ChipView />);
        const tags = () => container.querySelectorAll('[data-slot="chip-remove"]:not(:disabled)');
        const before = tags().length;

        fireEvent.click(getAllByRole('button', { name: 'Remove tubeless' })[0]!);
        expect(tags()).toHaveLength(before - 1);
        fireEvent.click(getByRole('button', { name: 'Reset' }));
        expect(tags()).toHaveLength(before);
    });

    it('presses one filter at a time and leaves the empty one disabled', () => {
        const { container } = render(<ChipView />);
        const filter = (name: string) =>
            [...container.querySelectorAll<HTMLButtonElement>('[data-kind="toggle"]')].find((el) =>
                (el.textContent ?? '').startsWith(name),
            )!;

        expect(filter('All').getAttribute('aria-pressed')).toBe('true');
        fireEvent.click(filter('Repairs'));
        expect(filter('Repairs').getAttribute('aria-pressed')).toBe('true');
        expect(filter('All').getAttribute('aria-pressed')).toBe('false');
        expect(filter('Returns').disabled).toBe(true);
    });

    it('draws the filters in a chip group named for the job type', () => {
        const { container } = render(<ChipView />);
        const group = container.querySelector('[data-slot="chip-group"]')!;
        expect(group.getAttribute('role')).toBe('group');
        expect(group.getAttribute('aria-label')).toBe('Job type');
        expect(group.querySelectorAll('[data-kind="toggle"]').length).toBeGreaterThan(1);
    });
});
