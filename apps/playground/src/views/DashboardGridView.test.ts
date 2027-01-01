import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import DashboardGridView from './DashboardGridView.vue';

enableAutoUnmount(afterEach);

async function make() {
    const page = mount(DashboardGridView, { attachTo: document.body });
    await flushPromises();
    return page;
}

const overview = () => document.querySelector<HTMLElement>('[data-testid="dg-overview"]')!;
const widgets = () =>
    [...overview().querySelectorAll<HTMLElement>('[data-slot="dashboard-grid-item"]')].map(
        (item) => item.dataset.item,
    );
const button = (name: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (found) => found.textContent?.trim() === name || found.getAttribute('aria-label') === name,
    )!;

describe('the dashboard grid page', () => {
    it('renders its sections, the six widgets and the narrow frame', async () => {
        const page = await make();
        expect(page.findComponent(FamilyPage).props('family')).toBe('dashboard-grid');
        const text = page.text();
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
        expect(document.querySelector('[data-testid="dg-narrow"]')).not.toBeNull();
        expect(overview().querySelector('[data-slot="dashboard-grid-strip"]')).toBeNull();
    });

    it('turns edit mode on with the switch, removes a widget and adds one back', async () => {
        await make();
        // The first switch on the page is Arrange, above the overview.
        const arrange = document.querySelector<HTMLElement>('[role="switch"]')!;
        arrange.click();
        await flushPromises();
        expect(overview().querySelectorAll('[data-slot="dashboard-grid-strip"]')).toHaveLength(6);

        button('Remove Due today').click();
        await flushPromises();
        expect(widgets()).not.toContain('due');

        button('Add a widget').click();
        await flushPromises();
        expect(widgets()).toContain('due');
        expect(document.querySelector('[data-testid="dg-said"]')!.textContent).toBe(
            'Due today added.',
        );
    });

    it('closes the gap a removed widget leaves, and leaves it with the switch off', async () => {
        await make();
        const demo = document.querySelector<HTMLElement>('[data-testid="dg-compact"]')!;
        const rowOf = (id: string) =>
            demo
                .querySelector<HTMLElement>(`[data-item="${id}"]`)!
                .style.getPropertyValue('--dashboard-grid-row');
        expect(rowOf('turnaround')).toBe('4 / span 2');
        button('Remove the parts tile').click();
        await flushPromises();
        expect(rowOf('trend')).toBe('1 / span 3');
        demo.querySelector<HTMLElement>('[role="switch"]')!.click();
        await flushPromises();
        expect(rowOf('trend')).toBe('3 / span 3');
        expect(rowOf('turnaround')).toBe('6 / span 2');
    });

    it('reaches the empty state with Clear', async () => {
        await make();
        button('Clear').click();
        await flushPromises();
        expect(widgets()).toEqual([]);
        expect(
            overview().querySelector('[data-slot="dashboard-grid-empty"]')!.textContent,
        ).toContain('Nothing on the overview yet.');
    });
});
