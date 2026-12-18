import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import FamilyPage from '../components/FamilyPage.vue';
import TreeNavView from './TreeNavView.vue';

enableAutoUnmount(afterEach);

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
});

async function draw() {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/:any(.*)*', component: { render: () => null } }],
    });
    await router.push('/tree-nav');
    const page = mount(TreeNavView, { attachTo: document.body, global: { plugins: [router] } });
    await flushPromises();
    return page;
}

describe('the tree navigation page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = await draw();
        expect(page.findComponent(FamilyPage).props('family')).toBe('tree-nav');
        const text = page.text();
        for (const title of [
            'In a column',
            'In the rail',
            'Two mailboxes',
            'Disabled, capped and taking a drop',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(page.findAll('[data-slot="tree-nav"]')).toHaveLength(5);
    });

    it('opens the current row’s folders, and draws the rail’s glyph rows only', async () => {
        const page = await draw();
        const column = page.get('[data-testid="tree-nav-column"]');
        const current = column.get('[aria-current="page"]');
        expect(current.text()).toContain('Tyres and inner tubes');
        const rail = page.get('[data-testid="tree-nav-rail"]');
        expect(rail.findAll('[data-slot="tree-nav-row"]')).toHaveLength(4);
    });

    it('caps a count at 99 and reports a selected row', async () => {
        const page = await draw();
        const states = page.get('[data-testid="tree-nav-states"]');
        expect(states.text()).toContain('99+');
        const trash = page
            .get('[data-testid="tree-nav-column"]')
            .findAll('[data-slot="tree-nav-row"]')
            .find((row) => row.text().includes('Trash'))!;
        await trash.trigger('click');
        expect(page.text()).toContain('Last row selected: trash');
    });

    // Reddened by dropping a state: a surface silently unmeasured is the defect the walk exists
    // to prevent.
    it('declares the drop mark and the row menu, and drives each open and shut', async () => {
        const page = await draw();
        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        expect(states.map((state) => state.name)).toEqual([
            'a row marked under a drag',
            "a row's menu open, from Shift+F10",
        ]);
        for (const state of states) {
            await state.open();
            await state.close();
        }
        expect(document.querySelector('.outline-dashed')).toBeNull();
        expect(document.querySelector('[role="menu"]')).toBeNull();
    });

    it('offers a part to drag, which carries its name as text', async () => {
        const page = await draw();
        const chip = page.get('[data-testid="tree-nav-chip"]');
        expect(chip.attributes('draggable')).toBe('true');
        const setData = vi.fn();
        const event = new Event('dragstart', { bubbles: true });
        Object.defineProperty(event, 'dataTransfer', { value: { setData } });
        chip.element.dispatchEvent(event);
        expect(setData).toHaveBeenCalledWith('text/plain', 'Rim tape');
    });
});
