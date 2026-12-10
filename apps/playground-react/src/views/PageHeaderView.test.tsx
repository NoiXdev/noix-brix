import { cleanup, fireEvent, render } from '@testing-library/react';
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

    // Fails if: the job's actions do not follow the active tab. The header owns no tab state:
    // the page holds the tab and draws both the tabs and the actions from it.
    it('draws the actions of the active tab', () => {
        const { container } = render(<PageHeaderView />);
        const header = container.querySelector('[data-brix-page-shape] [data-slot="page-header"]')!;
        const actions = () =>
            Array.from(
                header.querySelectorAll('[data-slot="page-head"] [data-slot="button"]'),
                (button) => button.textContent,
            );
        const tab = (label: string) =>
            Array.from(header.querySelectorAll('[data-slot="page-header-tabs"] a')).find(
                (link) => link.textContent === label,
            )!;
        expect(actions()).toEqual(['Print', 'Mark ready']);
        fireEvent.click(tab('Parts'));
        expect(actions()).toEqual(['Print', 'Order a part']);
        fireEvent.click(tab('History'));
        expect(actions()).toEqual(['Print']);
    });
});
