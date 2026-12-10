import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PageHeaderView } from './PageHeaderView';

afterEach(cleanup);

describe('the page header page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<PageHeaderView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        expect(container.textContent).toContain('A job record');
        expect(container.textContent).toContain('A heading alone');
    });

    it('draws the job inside a page-shape marker, its badges outside the heading', () => {
        const { container } = render(<PageHeaderView />);

        const header = container.querySelector('[data-brix-page-shape] [data-slot="page-header"]')!;
        expect(header.querySelector('h1, h2')!.textContent).toBe('#1042 Brake service');
        expect(header.textContent).toContain('Waiting for parts');
        expect(header.querySelector('[data-slot="page-header-tabs"]')).not.toBeNull();
    });
});
