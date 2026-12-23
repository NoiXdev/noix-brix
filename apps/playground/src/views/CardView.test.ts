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

    it('draws the four flush scenes, each a flush card whose table or list reaches its edges', async () => {
        mount(CardView, { attachTo: document.body });
        await flushPromises();
        const cards = [
            ...document.querySelectorAll('[data-demo="flush-cards"] > [data-slot="card"]'),
        ];
        expect(cards.map((card) => card.getAttribute('data-scene'))).toEqual([
            'table-footer',
            'list',
            'table-only',
            'content-first',
        ]);
        for (const card of cards) expect(card.hasAttribute('data-flush')).toBe(true);
        expect(cards[0]!.querySelectorAll('[data-slot="table-row"]').length).toBeGreaterThan(4);
    });

    it('draws three link cards, each named by its heading', async () => {
        const page = mount(CardView, { attachTo: document.body });
        await flushPromises();
        const links = [
            ...document.querySelectorAll('[data-demo="link-cards"] [data-slot="card-link"]'),
        ];
        expect(links).toHaveLength(3);
        expect(links.map((link) => link.closest('h3') !== null)).toEqual([true, true, true]);
        // Each title ends in the family's arrow, after a word joiner, in a hidden wrapper.
        expect(
            links.map(
                (link) =>
                    link.lastElementChild?.lastElementChild?.getAttribute('data-slot') ?? null,
            ),
        ).toEqual(['card-link-arrow', 'card-link-arrow', 'card-link-arrow']);
        expect(links.map((link) => link.textContent?.replace('\u2060', '').trim())).toEqual([
            'Stat tile',
            'Containers',
            'Badge',
        ]);
        const hover = 'hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';
        for (const card of document.querySelectorAll(
            '[data-demo="link-cards"] [data-slot="card"]',
        )) {
            expect(card.classList.contains(hover)).toBe(true);
        }
        // The one footer keeps its rest ground under the pointer.
        const footers = [
            ...document.querySelectorAll('[data-demo="link-cards"] [data-slot="card-footer"]'),
        ];
        expect(footers.map((footer) => footer.textContent)).toEqual(['Five semantic tones']);
        expect(
            footers[0]!.classList.contains('bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))]'),
        ).toBe(true);
        page.unmount();
    });

    it('keeps the action outside the link', async () => {
        const page = mount(CardView, { attachTo: document.body });
        await flushPromises();
        const button = document.querySelector(
            '[data-demo="link-cards"] [data-slot="card-action"] button',
        )!;
        expect(button).not.toBeNull();
        expect(button.closest('[data-slot="card-link"]')).toBeNull();
        page.unmount();
    });
});
