import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import TagInputView from './TagInputView.vue';

enableAutoUnmount(afterEach);

describe('the tag input page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(TagInputView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('tag-input');
        const text = page.text();
        for (const title of [
            'Job tags',
            'Suggestions',
            'Paste and the limit',
            'Disabled and read only',
            'Required, with the refusal as the error',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="tag-input"]')).toHaveLength(7);
        expect(
            page
                .findAll('[data-slot="tag-input-input"]')
                .map((input) => input.attributes('placeholder')),
        ).toContain('3 of 3 tags');
    });

    it('hands a refusal to the form field and takes it away on the next keystroke', async () => {
        const page = mount(TagInputView, { attachTo: document.body });
        await flushPromises();

        const input = page.findAll('[data-slot="tag-input-input"]').at(-1)!;
        await input.setValue('Rear Brake!');
        await input.trigger('keydown', { key: 'Enter' });
        expect(page.text()).toContain('Tags take lowercase letters, digits and dashes.');
        await input.setValue('Rear Brake!x');
        expect(page.text()).not.toContain('Tags take lowercase letters, digits and dashes.');
    });

    it('declares the open suggestions as a state, and opens and shuts it', async () => {
        const page = mount(TagInputView, { attachTo: document.body });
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
            document.querySelector('[data-slot="tag-input-suggestion"][data-active]'),
        ).not.toBeNull();
        await states[0]!.close();
        expect(document.querySelector('[data-slot="tag-input-panel"]')).toBeNull();
    });
});
