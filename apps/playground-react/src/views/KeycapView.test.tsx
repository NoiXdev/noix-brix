import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KeycapView } from './KeycapView';

afterEach(cleanup);

describe('the keycap page', () => {
    it('renders its four sections and the family it takes its facts from', () => {
        const { container } = render(<KeycapView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('One key, a pair, and a chord');
        expect(text).toContain('On the page, and on a muted surface');
        expect(text).toContain('Beside a field and a pair of buttons');
        expect(text).toContain('As a hint at the end of a row');
    });

    it('draws a cap per key and a separator only between keys', () => {
        const { container } = render(<KeycapView />);

        const rows = Array.from(container.querySelectorAll('[data-slot="keycap"]'));
        // Four variants, two on the states block, one beside the field, one in the button and
        // four usage rows.
        expect(rows).toHaveLength(12);
        for (const row of rows) {
            const caps = row.querySelectorAll('kbd').length;
            const separators = row.querySelectorAll('[data-slot="keycap-separator"]').length;
            expect(separators).toBe(caps - 1);
        }
    });

    it('draws its field with the ported form field and input', () => {
        const { container } = render(<KeycapView />);

        const field = Array.from(container.querySelectorAll('[data-slot="form-field"]')).find(
            (el) => el.querySelector('[data-slot="label"]')?.textContent === 'Search the jobs',
        );
        expect(field).toBeDefined();
        const input = field!.querySelector<HTMLInputElement>('input[data-slot="input"]')!;
        expect(input).not.toBeNull();
        expect(field!.querySelector('label')!.htmlFor).toBe(input.id);
        // The note is announced with the field, and carries the shortcut.
        const note = document.getElementById(input.getAttribute('aria-describedby')!)!;
        expect(note.querySelector('[data-slot="keycap"]')).not.toBeNull();
    });
});
