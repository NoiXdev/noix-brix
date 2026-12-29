import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import ResultWindowView from './ResultWindowView.vue';

enableAutoUnmount(afterEach);

describe('the result window page', () => {
    it('opens the command palette on Ctrl+K, with the recent list, then asks for more', async () => {
        const page = mount(ResultWindowView, { attachTo: document.body });
        await flushPromises();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));

        const palette = document.body.querySelector<HTMLElement>('[data-testid="result-palette"]')!;
        expect(palette.textContent).toContain('Recent');
        expect(palette.textContent).toContain('Oyelaran, Tomás');
        const input = palette.querySelector<HTMLInputElement>('input')!;
        input.value = 'l';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
        expect(palette.textContent).toContain('Minimum characters to search: 2.');
        page.unmount();
    });

    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ResultWindowView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('result-window');
        const text = page.text();
        expect(text).toContain('Search and jump');
        expect(text).toContain('With rows, empty, and failed');
        expect(text).toContain('Beside a header');
    });

    it('declares the four open states the contrast walk drives', async () => {
        const page = mount(ResultWindowView, { attachTo: document.body });
        await flushPromises();

        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        expect(states.map((state: { name: string }) => state.name)).toEqual([
            'the result window open, with rows and a match',
            'the result window open, empty',
            'the result window open, failed',
            'the command palette open, with its recent list',
        ]);
    });

    it('drives each open state to a window that is on the page, and closes it again', async () => {
        const page = mount(ResultWindowView, { attachTo: document.body });
        await flushPromises();

        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        for (const state of states as { open: () => Promise<void>; close: () => Promise<void> }[]) {
            await state.open();
            expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
            await state.close();
            await flushPromises();
            expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        }
    });

    it('draws no heading for the groups the answer left empty', async () => {
        const page = mount(ResultWindowView, { attachTo: document.body });
        await flushPromises();

        await page.get('[data-testid="result-window-open"]').trigger('click');
        await flushPromises();
        const field = document.body.querySelector<HTMLInputElement>('[data-slot="input"]')!;
        field.value = 'ines';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();

        // The page answers after its own debounce: poll for the answer under a deadline instead of
        // sleeping a fixed time next to it, which is a wall-clock race on a loaded machine.
        const headings = () =>
            [...document.body.querySelectorAll('[data-slot="result-heading"]')].map((el) =>
                el.textContent?.trim(),
            );
        await vi.waitFor(() => expect(headings()).toEqual(['Customers']), {
            timeout: 3000,
            interval: 10,
        });
    });

    // Reddened by changing the state's query to one whose rows have no secondary line, or that
    // leaves only one row: the contrast walk would then lose one of its two colour pairings
    // (the selected row's secondary ink and the unselected row's) and no test would go red.
    it('puts a selected and an unselected secondary line on screen in the rows state', async () => {
        const page = mount(ResultWindowView, { attachTo: document.body });
        await flushPromises();

        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        const withRows = (states as { name: string; open: () => Promise<void> }[]).find((state) =>
            state.name.includes('with rows and a match'),
        )!;
        await withRows.open();

        const secondary = (selected: boolean) =>
            document.body.querySelectorAll(
                `[data-slot="result-row"][aria-selected="${selected}"] [data-slot="result-secondary"]`,
            );
        expect(secondary(true).length).toBeGreaterThanOrEqual(1);
        expect(secondary(false).length).toBeGreaterThanOrEqual(1);
    });

    it('closes the window when a row is chosen, with nothing but v-model:open to do it', async () => {
        const page = mount(ResultWindowView, { attachTo: document.body });
        await flushPromises();

        await page.get('[data-testid="result-window-open"]').trigger('click');
        await flushPromises();
        document.body.querySelector<HTMLElement>('[data-slot="result-row"]')?.click();
        await flushPromises();

        expect(page.get('[data-testid="result-window-log"]').text()).toBe('/orders/2041');
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    });

    it('draws the square in the narrow header only, and names a breakpoint for the other', async () => {
        const page = mount(ResultWindowView, { attachTo: document.body });
        await flushPromises();
        const search = () => page.get('[data-testid="result-header-search"]').element;
        const before = search();
        expect(before.hasAttribute('data-compact')).toBe(false);
        await page.get('[data-testid="result-header-tight"]').trigger('click');
        expect(search().hasAttribute('data-compact')).toBe(false);
        await page.get('[data-testid="result-header-narrow"]').trigger('click');
        expect(search().hasAttribute('data-compact')).toBe(true);
        expect(search()).toBe(before);
        const below = page.get('[data-testid="result-below-search"]').element;
        expect(below.getAttribute('data-compact-below')).toBe('lg');
    });
});
