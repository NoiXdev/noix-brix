import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import RecipientFieldView from './RecipientFieldView.vue';

enableAutoUnmount(afterEach);

describe('the recipient field page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(RecipientFieldView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('recipient-field');
        const text = page.text();
        for (const title of [
            'At rest, on the page',
            'On a card, and many recipients',
            'Chip kinds',
            'Suggestions',
            'Pasting a list',
            'To, Cc and Bcc',
            'States',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="recipient-field"]')).toHaveLength(16);
        expect(text).toContain('Recipients: 3 of 3');
        expect(text).toContain('jonas.brecht@example is not a valid address.');
        expect(text).toContain('Add at least one recipient.');
    });

    it('joins To, Cc and Bcc in one group, with the team expandable', async () => {
        const page = mount(RecipientFieldView, { attachTo: document.body });
        await flushPromises();

        const group = page.find('[data-slot="recipient-field-group"]');
        expect(group.findAll('[data-slot="recipient-field"]')).toHaveLength(3);
        expect(group.findAll('[data-slot="recipient-field-expand"]')).toHaveLength(1);
        const remove = group.find('[data-slot="recipient-field-remove"]');
        expect(remove.attributes('aria-describedby')).toBeTruthy();
    });

    it('declares the open suggestions as a state, and opens and shuts it', async () => {
        const page = mount(RecipientFieldView, { attachTo: document.body });
        await flushPromises();

        const states = page.findComponent(FamilyPage).props('openStates') as {
            name: string;
            open: () => Promise<void>;
            close: () => Promise<void>;
        }[];
        expect(states.map((state) => state.name)).toEqual([
            'the suggestions open, a row highlighted',
        ]);
        await states[0]!.open();
        expect(
            document.querySelector('[data-slot="recipient-field-suggestion"][data-active]'),
        ).not.toBeNull();
        await states[0]!.close();
        expect(document.querySelector('[data-slot="recipient-field-panel"]')).toBeNull();
    });
});
