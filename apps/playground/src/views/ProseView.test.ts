import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProseView from './ProseView.vue';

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

describe('the prose page', () => {
    it('renders the README with an offset, the note on the page and the narrow box', async () => {
        const page = mount(ProseView, { attachTo: document.body });
        await flushPromises();
        const text = page.text();
        for (const title of ['On a card', 'On the page', 'At 375px', "Above a form's fields"])
            expect(text).toContain(title);
        const blocks = page.findAll('[data-slot="prose"]');
        expect(blocks).toHaveLength(4);
        const h1 = blocks[0]!.get('h1');
        expect(h1.text()).toBe('Wheel truing stand');
        expect(h1.attributes('aria-level')).toBe('2');
        expect(blocks[0]!.findAll('[data-slot="prose-table"] table')).toHaveLength(1);
        expect(blocks[1]!.get('a').attributes('href')).toBe('tel:+442079460181');
        // A child table in its ProseTable, which Prose left where Vue put it.
        const box = blocks[1]!.get('[data-slot="prose-table"]');
        expect(box.element.parentElement).toBe(blocks[1]!.element);
        expect(box.get('table th').text()).toBe('Part');
        expect(blocks[2]!.text()).toContain('stand set --gauge 1.0 --rim 700c');
    });
});
