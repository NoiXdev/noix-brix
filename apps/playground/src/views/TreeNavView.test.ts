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
            'Moving folders',
            'Folders that load their children',
            'Two mailboxes',
            'Disabled, capped and taking a drop',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(page.findAll('[data-slot="tree-nav"]')).toHaveLength(7);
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

    // Fails if: the shelf is not movable, or its moves are not written back.
    it('moves a shelf folder from the menu and writes the move back', async () => {
        const page = await draw();
        const shelf = page.get('[data-testid="tree-nav-shelf"]');
        const rowNamed = (name: string) =>
            shelf
                .findAll('[data-slot="tree-nav-row"]')
                .find((row) => row.get('[data-slot="tree-nav-label"]').text() === name)!;
        const tyres = rowNamed('Tyres');
        (tyres.element as HTMLElement).focus();
        await tyres.trigger('keydown', { key: 'F10', shiftKey: true });
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        const move = document.querySelector<HTMLElement>('[data-testid="tree-nav-move"]')!;
        move.focus();
        move.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        await rowNamed('Tyres').trigger('keydown', { key: 'ArrowRight' });
        await flushPromises();
        await rowNamed('Tyres').trigger('keydown', { key: 'Enter' });
        await flushPromises();
        // Drawn where it was dropped while the stock list answers.
        expect(rowNamed('Tyres').attributes('aria-level')).toBe('2');
        await new Promise((resolve) => setTimeout(resolve, 450));
        await flushPromises();
        expect(page.text()).toContain('Last move: Tyres into Tools, at 2.');
        expect(rowNamed('Tyres').attributes('aria-level')).toBe('2');
        expect(rowNamed('Returns, locked').find('[data-slot="tree-nav-more"]').exists()).toBe(
            false,
        );
    });

    // Fails if: the stock list's refusal does not put the folder back, or the badges are missing.
    it('puts a folder the locked cabinet refuses back, and shows each row its stock', async () => {
        const page = await draw();
        const shelf = page.get('[data-testid="tree-nav-shelf"]');
        const rowNamed = (name: string) =>
            shelf
                .findAll('[data-slot="tree-nav-row"]')
                .find((row) => row.get('[data-slot="tree-nav-label"]').text() === name)!;
        expect(rowNamed('Brake pads').get('[data-slot="tree-nav-row-end"]').text()).toBe('14');
        expect(rowNamed('Tyres').find('[data-slot="tree-nav-row-end"]').exists()).toBe(false);
        const tyres = rowNamed('Tyres');
        (tyres.element as HTMLElement).focus();
        await tyres.trigger('keydown', { key: 'F10', shiftKey: true });
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        const move = document.querySelector<HTMLElement>('[data-testid="tree-nav-move"]')!;
        move.focus();
        move.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        // Down past the locked cabinet's place, then into it.
        await rowNamed('Tyres').trigger('keydown', { key: 'ArrowDown' });
        await flushPromises();
        await rowNamed('Tyres').trigger('keydown', { key: 'ArrowRight' });
        await flushPromises();
        await rowNamed('Tyres').trigger('keydown', { key: 'Enter' });
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 450));
        await flushPromises();
        expect(page.text()).toContain('Last move: Tyres refused.');
        expect(rowNamed('Tyres').attributes('aria-level')).toBe('1');
        expect(shelf.get('[data-slot="tree-nav-alert"]').text()).toBe(
            'Tyres was not moved: The locked cabinet stays shut until the stocktake.',
        );
    });

    it('asks for a folder’s children, fails Wheels once and tries again', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const page = await draw();
            const store = page.get('[data-testid="tree-nav-store"]');
            const row = (name: string) =>
                store
                    .findAll('[data-slot="tree-nav-row"]')
                    .find((each) => each.find('[data-slot="tree-nav-label"]').text() === name)!;
            await row('Brakes').get('[data-slot="tree-nav-toggle"]').trigger('click');
            expect(row('Brakes').attributes('aria-busy')).toBe('true');
            expect(page.text()).toContain('Last asked for: Brakes.');
            vi.advanceTimersByTime(1500);
            await flushPromises();
            expect(row('Discs')).toBeTruthy();
            await row('Wheels').get('[data-slot="tree-nav-toggle"]').trigger('click');
            vi.advanceTimersByTime(1500);
            await flushPromises();
            const failed = store.get('[data-state="failed"]');
            expect(failed.text()).toBe('The stock list did not answerTry again');
            await failed.trigger('click');
            vi.advanceTimersByTime(1500);
            await flushPromises();
            expect(store.find('[data-state="failed"]').exists()).toBe(false);
            expect(row('Rims')).toBeTruthy();
            await row('Tyres and tubes').get('[data-slot="tree-nav-toggle"]').trigger('click');
            vi.advanceTimersByTime(1500);
            await flushPromises();
            expect(row('Tyres and tubes').attributes('aria-expanded')).toBeUndefined();
        } finally {
            vi.useRealTimers();
        }
    });
});
