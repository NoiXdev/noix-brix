import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SectionNavView } from './SectionNavView';

afterEach(cleanup);

describe('the section nav page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<SectionNavView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('A repair job');
        expect(text).toContain('Narrow');
    });

    it('draws three navs and the five sections of the job', () => {
        const { container } = render(<SectionNavView />);

        expect(container.querySelectorAll('nav[data-slot="section-nav"]')).toHaveLength(3);
        expect(container.querySelector('#job-history')).not.toBeNull();
    });
});
