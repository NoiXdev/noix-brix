import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ContextMenuView from './ContextMenuView.vue';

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
afterEach(() => vi.unstubAllGlobals());

describe('the context menu page', () => {
    it('opens a part card menu on a right-click and holds its wash', async () => {
        const page = mount(ContextMenuView, { attachTo: document.body });
        await flushPromises();
        expect(page.text()).toContain('Part cards');
        const card = document.querySelector<HTMLElement>('[data-testid="part-Rear wheel"]')!;
        card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        const rows = [...document.querySelectorAll('[role="menuitem"]')].map(
            (row) => row.textContent,
        );
        expect(rows).toEqual(['Rename', 'Duplicate', 'Remove']);
        expect(card.hasAttribute('data-menu-open')).toBe(true);
    });
});
