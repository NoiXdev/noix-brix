import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import MenuView from './MenuView.vue';

enableAutoUnmount(afterEach);

async function declared(): Promise<OpenState[]> {
    const page = mount(MenuView, { attachTo: document.body });
    await flushPromises();

    return page.findComponent(FamilyPage).props('openStates') ?? [];
}

const panels = (): number => document.body.querySelectorAll('[role="menu"]').length;

describe('the menu page', () => {
    it('renders its sections, each part on its own, and the trigger the contrast walk drives', async () => {
        const page = mount(MenuView, { attachTo: document.body });
        await flushPromises();

        const text = page.text();
        expect(text).toContain('Menu');
        expect(text).toContain('Root, trigger, content and rows');
        expect(text).toContain('A group with a heading');
        expect(text).toContain('A radio group');
        expect(text).toContain('A sub-menu, three levels deep');
        expect(text).toContain('Tickable rows');
        expect(text).toContain('A disabled row, and driven from outside');
        expect(text).toContain("Beside a form's actions");
        expect(text).toContain('Usage');
        expect(page.findAll('[data-testid="menu-measured"]')).toHaveLength(1);
        // The panel is drawn only while open, so a closed page holds no menu.
        expect(document.body.querySelector('[role="menu"]')).toBeNull();
    });

    it('shows the heading as the name of its group once the labelled menu is open', async () => {
        const page = mount(MenuView, { attachTo: document.body });
        await flushPromises();
        const trigger = document.body.querySelector<HTMLElement>('[data-testid="menu-labelled"]');
        trigger?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        const group = document.body.querySelector<HTMLElement>('[role="group"]');
        const heading = document.getElementById(group?.getAttribute('aria-labelledby') ?? '');
        expect(heading?.textContent).toBe('Sort by');
        page.unmount();
    });

    // The depth is the point of the demo, so the page's own case walks it: one key per level
    // in, and the deepest row reachable at the end of it. A cascade that renders but cannot be
    // stepped through is what this catches, since the page is where a reader will try it.
    it('opens all three levels of the cascade from the keyboard', async () => {
        const page = mount(MenuView, { attachTo: document.body });
        await flushPromises();
        const step = async (id: string, key: string) => {
            const row = document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
            row?.focus();
            row?.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
            );
            await flushPromises();
        };

        await step('menu-cascade', 'Enter');
        await step('menu-cascade-bench', 'ArrowRight');
        await step('menu-cascade-store', 'ArrowRight');
        expect(document.body.querySelectorAll('[data-slot="menu-sub-content"]')).toHaveLength(2);
        expect(
            document.body.querySelector('[data-testid="menu-cascade-rack"]')?.textContent,
        ).toContain('Wheel rack');
        page.unmount();
    });

    // One open menu reads one ground, and this family publishes five. The names are pinned
    // because a state silently dropped is a surface silently unmeasured, which is the shape of
    // defect that let the sub-panel — the one ground the slice added — go unread.
    it('declares the five surfaces the contrast walk is to measure', async () => {
        expect((await declared()).map((state) => state.name)).toEqual([
            'the menu open, the first row highlighted',
            'the cascade one level in, a sub-panel over the menu',
            'the cascade two levels in, a panel over a panel over the menu',
            'the tickable menu open, a tick drawn and a row in the third state',
            'the labelled menu open, its group heading over the panel',
        ]);
    });

    // Each state asserts its own surface and throws, naming it, when it is absent — so driving
    // them is the verification, and driving them IN TURN is the one the walk does: the second
    // state's open refuses outright if the first one left its panel standing. Reddened by any
    // state whose panel does not open under the keys it sends, which is how a hand-written
    // `until` with too short a budget would show up.
    it('opens and closes each declared surface in turn, as the walk drives them', async () => {
        const states = await declared();
        expect(panels()).toBe(0);

        for (const state of states) {
            await state.open();
            expect(panels(), `${state.name}: panels on the page`).toBeGreaterThan(0);
            await state.close();
            expect(panels(), `${state.name}: panels left behind`).toBe(0);
        }
    });

    it('draws a sub-panel over the panel that holds its trigger, not inside it', async () => {
        const states = await declared();
        const cascade = states[1]!;
        await cascade.open();

        const sub = document.body.querySelector('[data-testid="menu-cascade-sub"]');
        const above = document.body.querySelector('[data-testid="menu-cascade-panel"]');
        expect(sub).not.toBeNull();
        expect(above?.contains(sub ?? null)).toBe(false);
        await cascade.close();
    });

    it('reports a tickable row in its third state as mixed', async () => {
        const page = mount(MenuView, { attachTo: document.body });
        await flushPromises();
        const trigger = document.body.querySelector<HTMLElement>('[data-testid="menu-tickable"]');
        trigger?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        const notes = document.body.querySelector<HTMLElement>(
            '[data-testid="menu-tickable-notes"]',
        );
        expect(notes?.getAttribute('role')).toBe('menuitemcheckbox');
        expect(notes?.getAttribute('aria-checked')).toBe('mixed');
        page.unmount();
    });
});
