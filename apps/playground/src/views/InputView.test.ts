import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import InputView from './InputView.vue';

describe('the input page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const page = mount(InputView);
        expect(page.findComponent(FamilyPage).props('family')).toBe('input');
        const text = page.text();
        for (const title of [
            'Every size, every state',
            'With a label, as a form field',
            'In a card, beside a button',
            'A filter bar in a card',
            'The entry surface',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the sm states and the filter bar at 28px', () => {
        const page = mount(InputView);
        const states = page.findAll('[data-testid="input-sm-states"] input');
        expect(states).toHaveLength(4);
        for (const field of states) {
            expect(field.attributes('data-size')).toBe('sm');
            expect(field.classes()).toContain('h-7');
        }
        const bar = page.get('[data-testid="input-filter-bar"]');
        expect(bar.find('input[data-size="sm"]').exists()).toBe(true);
        expect(bar.find('[role="combobox"][data-size="sm"]').exists()).toBe(true);
    });
});
