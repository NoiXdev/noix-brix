import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DetailLayoutView } from './DetailLayoutView';

afterEach(cleanup);

describe('the detail layout page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<DetailLayoutView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        expect(container.textContent).toContain('A customer record');
        expect(container.textContent).toContain('Stacked');
    });

    it('draws three layouts, each with its column first', () => {
        const { container } = render(<DetailLayoutView />);

        const layouts = [...container.querySelectorAll('[data-slot="detail-layout"]')];
        expect(layouts).toHaveLength(3);
        for (const layout of layouts) {
            expect(layout.firstElementChild?.getAttribute('data-slot')).toBe('detail-layout-nav');
        }
    });
});
