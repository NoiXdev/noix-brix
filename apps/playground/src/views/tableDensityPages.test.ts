import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import AppearanceView from './AppearanceView.vue';
import RowActionsView from './RowActionsView.vue';
import TableView from './TableView.vue';

enableAutoUnmount(afterEach);

afterEach(() => {
    delete document.documentElement.dataset.brixTableDensity;
    localStorage.clear();
});

const STEPS = ['Comfortable', 'Normal', 'Compact', 'Dense'];

/** The labels of the density block that holds the comfortable table, in page order. */
function steps(): (string | undefined)[] {
    const block = document.querySelector('[data-brix-table-density="comfortable"]')!.parentElement!;
    return [...block.children].map((step) => step.querySelector('p')?.textContent ?? undefined);
}

// The table density has four ordered steps, roomiest first (CLAUDE.md invariant 5).
describe('the pages that show the table density steps', () => {
    it('draws the table page at the four steps, roomiest first', async () => {
        const page = mount(TableView, { attachTo: document.body });
        await flushPromises();
        expect(page.text()).toContain('At the four table densities');
        expect(steps()).toEqual(STEPS);
        expect(document.querySelectorAll('[data-brix-table-density="normal"]')).toHaveLength(0);
    });

    it('draws a row with a menu at all four steps on the row actions page', async () => {
        const page = mount(RowActionsView, { attachTo: document.body });
        await flushPromises();
        expect(page.text()).toContain('Row height at the four table densities');
        expect(steps()).toEqual(STEPS);
        for (const id of ['comfortable', 'normal', 'compact', 'dense']) {
            expect(document.querySelector(`[data-testid="rowact-height-${id}-menu"]`), id).not.toBe(
                null,
            );
        }
    });

    it('offers comfortable first in the appearance page picker, and shows it applied', async () => {
        const page = mount(AppearanceView, { attachTo: document.body });
        await flushPromises();
        const group = page.get('[data-testid="appearance-density"]');
        expect(
            group.findAll('[role="radio"]').map((option) => option.attributes('data-testid')),
        ).toEqual([
            'appearance-density-comfortable',
            'appearance-density-normal',
            'appearance-density-compact',
            'appearance-density-dense',
        ]);

        await group.get('[data-testid="appearance-density-comfortable"]').trigger('click');
        await flushPromises();

        expect(document.documentElement.dataset.brixTableDensity).toBe('comfortable');
        expect(page.findAll('dl dd').map((cell) => cell.text())).toContain('comfortable');
    });
});
