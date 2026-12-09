import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SpinnerView } from './SpinnerView';

afterEach(cleanup);

describe('the spinner page', () => {
    it('renders its four sections and the family it takes its facts from', () => {
        const { container } = render(<SpinnerView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('Sizes');
        expect(text).toContain('Inline status');
        expect(text).toContain("Beside a form's buttons");
        expect(text).toContain("A table's loading row");
    });

    it('hides every drawing and names three status lines', () => {
        const { container } = render(<SpinnerView />);

        const drawings = Array.from(container.querySelectorAll('[data-slot="spinner"]'));
        expect(drawings).toHaveLength(6);
        for (const drawing of drawings) expect(drawing.getAttribute('aria-hidden')).toBe('true');
        expect(
            Array.from(container.querySelectorAll('[role="status"]')).map((s) => s.textContent),
        ).toEqual(['Saving…', 'Saving…', 'Loading more jobs…']);
    });
});
