import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import CardView from './CardView.vue';

enableAutoUnmount(afterEach);

describe('the card page', () => {
    it('takes its facts from the card family', async () => {
        const page = mount(CardView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('card');
        expect(page.text()).toContain('Named as a region');
    });

    it('names the two bench cards as regions by their headings', async () => {
        const page = mount(CardView, { attachTo: document.body });
        await flushPromises();
        const cards = [
            ...page.element.ownerDocument.querySelectorAll(
                '[data-demo="region-cards"] [data-slot="card"]',
            ),
        ];
        expect(cards).toHaveLength(2);
        const names = cards.map((card) => {
            expect(card.getAttribute('role')).toBe('region');
            return document.getElementById(card.getAttribute('aria-labelledby')!)?.textContent;
        });
        expect(names).toEqual(['Bench 1', 'Bench 2']);
    });
});
