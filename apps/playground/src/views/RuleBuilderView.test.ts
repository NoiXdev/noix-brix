import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import RuleBuilderView from './RuleBuilderView.vue';

enableAutoUnmount(afterEach);

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 40));

describe('the rule builder page', () => {
    it('renders its scenes and the family it takes its facts from', async () => {
        const page = mount(RuleBuilderView, { attachTo: document.body });
        await flushPromises();
        await settle();
        expect(page.findComponent(FamilyPage).props('family')).toBe('rule-builder');
        const text = page.text();
        for (const title of [
            'On the page',
            'In a card',
            'Right to left',
            'Narrow, at the touch size',
            'What the fields do not know',
            'Two levels of nesting',
            "A value of the caller's",
            'Read only',
            'Rules in a form',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="rule-builder"]')).toHaveLength(9);
        expect(page.get('[data-testid="rule-builder-words"]').text()).toBe(
            'Customer wants a text is Yes and The bill is paid is Yes and (Job › Total is more than ' +
                'EUR 120.00 or Customer › Tags has any of club, regular or Job › Ready since is before)',
        );
        expect(page.find('[data-testid="rule-builder-own-value"]').exists()).toBe(true);
        expect(page.get('[aria-label="Older rules"]').text()).toContain('frame.size');
    });

    it('shows what is missing when the form is saved', async () => {
        const page = mount(RuleBuilderView, { attachTo: document.body });
        await flushPromises();
        await settle();
        const form = page.get('form');
        expect(form.find('[data-slot="rule-builder-message"]').exists()).toBe(false);
        await form.trigger('submit');
        await settle();
        expect(form.get('[data-slot="rule-builder-message"]').text()).toBe('Choose a value');
        expect(page.get('[data-testid="rule-builder-saved"]').text()).toBe('1 to fix');
    });
});
