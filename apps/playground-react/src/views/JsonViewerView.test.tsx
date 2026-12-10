import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { JsonViewerView } from './JsonViewerView';

afterEach(cleanup);

describe('the JSON viewer page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<JsonViewerView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'A job payload',
            'Folded by depth',
            'Masked by a predicate',
            'Fold all',
            'Search',
            'Filter',
            'Search, filter and fold all',
            'Odd keys',
            'A large document',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="json-viewer"]')).toHaveLength(10);
        // The first payload masks the phone and the PIN; the predicate one masks every PIN.
        const viewers = container.querySelectorAll('[data-slot="json-viewer"]');
        expect(viewers[0]!.innerHTML).not.toContain('0170 555 0142');
        expect(viewers[0]!.innerHTML).not.toContain('4417');
        expect(viewers[2]!.innerHTML).not.toContain('4417');
        expect(container.querySelectorAll('[data-path^="parts.1999"]')).toHaveLength(0);
        // The search starts with a term, so its hits are on the resting page; the filter with an
        // expression, so its result is; neither draws a masked value.
        expect(
            viewers[4]!.querySelectorAll('[data-slot="json-viewer-hit"]').length,
        ).toBeGreaterThan(0);
        expect(viewers[4]!.innerHTML).not.toContain('0170 555 0142');
        expect(viewers[5]!.querySelector('[data-slot="json-viewer-summary"]')!.textContent).toBe(
            '1 result',
        );
        expect(viewers[6]!.querySelector('[data-slot="json-viewer-modes"]')).not.toBeNull();
    });
});
