import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SpinnerView from './SpinnerView.vue';

enableAutoUnmount(afterEach);

describe('the spinner page', () => {
    it('renders its four sections and the family it takes its facts from', async () => {
        const page = mount(SpinnerView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('spinner');
        const text = page.text();
        expect(text).toContain('Sizes');
        expect(text).toContain('Inline status');
        expect(text).toContain("Beside a form's buttons");
        expect(text).toContain("A table's loading row");
    });

    it('hides every drawing and names three status lines', async () => {
        const page = mount(SpinnerView, { attachTo: document.body });
        await flushPromises();

        const drawings = page.findAll('[data-slot="spinner"]');
        expect(drawings).toHaveLength(6);
        for (const drawing of drawings) expect(drawing.attributes('aria-hidden')).toBe('true');
        expect(page.findAll('[role="status"]').map((status) => status.text())).toEqual([
            'Saving…',
            'Saving…',
            'Loading more jobs…',
        ]);
    });
});
