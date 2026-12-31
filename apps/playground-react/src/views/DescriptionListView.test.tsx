import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DescriptionListView } from './DescriptionListView';

afterEach(cleanup);

describe('the description list page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<DescriptionListView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'Stacked',
            'Two columns',
            'Narrow container',
            'On one line',
            'Values as nodes',
            'Above a form',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="record-fields"]')).toHaveLength(2);
        expect(container.querySelectorAll('[data-slot="description-rows"]').length).toBeGreaterThan(
            2,
        );
        expect(
            container.querySelector('[data-brix-page-shape] [data-slot="record-fields"]'),
        ).not.toBeNull();
        expect(text).toContain('Ready');
    });
});
