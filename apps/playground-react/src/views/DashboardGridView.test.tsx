import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DashboardGridView } from './DashboardGridView';

afterEach(cleanup);

const overview = () => document.querySelector<HTMLElement>('[data-testid="dg-overview"]')!;
const widgets = () =>
    [...overview().querySelectorAll<HTMLElement>('[data-slot="dashboard-grid-item"]')].map(
        (item) => item.dataset.item,
    );
const button = (name: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (found) => found.textContent?.trim() === name || found.getAttribute('aria-label') === name,
    )!;
const click = (element: HTMLElement) => act(async () => element.click());

describe('the dashboard grid page', () => {
    it('renders its sections, the six widgets and the narrow frame', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<DashboardGridView />);
        const text = container.textContent ?? '';
        for (const title of [
            'The workshop overview',
            'No gaps',
            'Tiles one row high',
            'Moving and resizing',
            'Empty',
            'A narrow frame',
            'Beside a setting',
        ])
            expect(text).toContain(title);
        expect(widgets()).toEqual(['bench', 'ready', 'parts', 'turnaround', 'trend', 'due']);
        expect(container.querySelector('[data-testid="dg-narrow"]')).not.toBeNull();
        expect(overview().querySelector('[data-slot="dashboard-grid-strip"]')).toBeNull();
    });

    it('turns edit mode on with the switch, removes a widget and adds one back', async () => {
        render(<DashboardGridView />);
        await click(
            document.querySelector<HTMLElement>('[data-testid="dg-controls"] [role="switch"]')!,
        );
        expect(overview().querySelectorAll('[data-slot="dashboard-grid-strip"]')).toHaveLength(6);

        await click(button('Remove Due today'));
        expect(widgets()).not.toContain('due');

        await click(button('Add a widget'));
        expect(widgets()).toContain('due');
        expect(document.querySelector('[data-testid="dg-said"]')!.textContent).toBe(
            'Due today added.',
        );
    });

    it('closes the gap a removed widget leaves, and leaves it with the switch off', async () => {
        render(<DashboardGridView />);
        const demo = document.querySelector<HTMLElement>('[data-testid="dg-compact"]')!;
        const rowOf = (id: string) =>
            demo
                .querySelector<HTMLElement>(`[data-item="${id}"]`)!
                .style.getPropertyValue('--dashboard-grid-row');
        expect(rowOf('turnaround')).toBe('4 / span 2');
        await click(button('Remove the parts tile'));
        expect(rowOf('trend')).toBe('1 / span 3');
        await click(demo.querySelector<HTMLElement>('[role="switch"]')!);
        expect(rowOf('trend')).toBe('3 / span 3');
        expect(rowOf('turnaround')).toBe('6 / span 2');
    });

    it('reaches the empty state with Clear', async () => {
        render(<DashboardGridView />);
        await click(button('Clear'));
        expect(widgets()).toEqual([]);
        expect(
            overview().querySelector('[data-slot="dashboard-grid-empty"]')!.textContent,
        ).toContain('Nothing on the overview yet.');
    });
});
