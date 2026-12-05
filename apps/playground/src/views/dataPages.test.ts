import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { expand } from '../lib/dataDrive';
import DataTableView from './DataTableView.vue';
import FilterMenuView from './FilterMenuView.vue';

/**
 * The data pages declare the open states the contrast walk is to drive, and a declaration is
 * worth only as much as the state's own refusals. jsdom paints nothing and measures nothing, so
 * what is pinned here is what it can know: that each page declares each surface by name, that the
 * ones with a DOM presence open and close for real, and that the one that needs layout refuses
 * where there is none rather than reporting a pin it never saw.
 */
enableAutoUnmount((hook) => afterEach(hook));

async function declared(view: typeof DataTableView | typeof FilterMenuView): Promise<OpenState[]> {
    const page = mount(view, { attachTo: document.body });
    await flushPromises();

    return page.findComponent(FamilyPage).props('openStates') ?? [];
}

const named = (states: OpenState[], name: string): OpenState => {
    const found = states.find((state) => state.name === name);
    if (found === undefined) throw new Error(`no declared state "${name}"`);

    return found;
};

const present = (id: string): boolean => document.querySelector(`[data-testid="${id}"]`) !== null;

describe('the data table page', () => {
    it('declares the column menu, the sort menu and the pinned cell', async () => {
        const states = await declared(DataTableView);

        expect(states.map((state) => state.name)).toEqual([
            'the column menu open',
            'the sort menu open, an entry active',
            'the table scrolled sideways, the actions cell pinned',
        ]);
    });

    it('opens the column menu to its show-all button and closes it again', async () => {
        const state = named(await declared(DataTableView), 'the column menu open');

        await state.open();
        expect(present('column-menu-show-all')).toBe(true);
        await state.close();
        expect(present('column-menu-panel')).toBe(false);
    });

    it('opens the sort menu with an entry active', async () => {
        const state = named(await declared(DataTableView), 'the sort menu open, an entry active');

        await state.open();
        expect(
            document.querySelector('[data-testid="sortable-head-menu"] [data-active]'),
        ).not.toBeNull();
        await state.close();
        expect(present('sortable-head-menu')).toBe(false);
    });

    it('refuses to call a table that cannot scroll pinned', async () => {
        const state = named(
            await declared(DataTableView),
            'the table scrolled sideways, the actions cell pinned',
        );

        // jsdom has no layout: the scroller has no overflow, so there is nothing pinned.
        await expect(state.open()).rejects.toThrow(/does not scroll sideways/);
        expect(state.addsNoElement).toBe(true);
    });
});

describe('the filter menu page', () => {
    it('declares the full menu and the empty search', async () => {
        const states = await declared(FilterMenuView);

        expect(states.map((state) => state.name)).toEqual([
            'the filter menu open, tail revealed, a group expanded',
            'the filter menu open, a search with no match',
        ]);
    });

    it('reveals the tail and expands a group', async () => {
        const state = named(
            await declared(FilterMenuView),
            'the filter menu open, tail revealed, a group expanded',
        );

        await state.open();
        // Keyed on what the component says a row is, as the drive is: `expand` throws naming
        // its own selector when no row of that kind arrives, so this case is what exercises
        // those two selectors against the real page.
        const rows = (selector: string): number =>
            document.querySelectorAll(`[data-testid^="filter-check-row-"]${selector}`).length;
        expect(rows('[data-row~="tail"]')).toBeGreaterThan(0);
        expect(rows('[data-row~="child"]')).toBeGreaterThan(0);
        expect(
            document
                .querySelector('[data-testid="filter-check-reveal"]')
                ?.getAttribute('aria-expanded'),
        ).toBe('true');
        expect(
            document
                .querySelector('[data-testid^="filter-check-group-toggle-"]')
                ?.getAttribute('aria-expanded'),
        ).toBe('true');
        await state.close();
        expect(present('filter-check-panel')).toBe(false);
    });

    it('drives a query that matches nothing to the empty sentence', async () => {
        const state = named(
            await declared(FilterMenuView),
            'the filter menu open, a search with no match',
        );

        await state.open();
        expect(present('filter-check-empty')).toBe(true);
        await state.close();
    });
});

describe('expand', () => {
    const toggle = (): HTMLButtonElement => {
        const button = document.createElement('button');
        button.setAttribute('aria-expanded', 'true');
        document.body.append(button);

        return button;
    };

    afterEach(() => {
        document.body.replaceChildren();
    });

    it('refuses an element that says it is expanded when its rows are absent', async () => {
        await expect(expand(toggle(), 'the group toggle', '[data-row]')).rejects.toThrow(
            /the group toggle says it is expanded but no row of \[data-row\]/,
        );
    });

    it('lets an already expanded element through when its rows are there', async () => {
        const row = document.createElement('li');
        row.setAttribute('data-row', '');
        document.body.append(row);

        await expect(expand(toggle(), 'the group toggle', '[data-row]')).resolves.toBeUndefined();
    });
});
