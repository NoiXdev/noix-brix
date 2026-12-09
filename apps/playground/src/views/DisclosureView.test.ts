import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import DisclosureView from './DisclosureView.vue';

enableAutoUnmount(afterEach);

const mounted = async () => {
    const page = mount(DisclosureView, { attachTo: document.body });
    await flushPromises();
    return page;
};

describe('the disclosure page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = await mounted();
        expect(page.findComponent(FamilyPage).props('family')).toBe('disclosure');
        const text = page.text();
        for (const title of [
            'In a card',
            'On the page, alone',
            'Controlled',
            'As a heading',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the four rows of a card, one of them open', async () => {
        const page = await mounted();
        const card = page.find('[data-slot="card"]');
        const rows = card.findAll('[data-slot="disclosure"]');
        expect(rows).toHaveLength(4);
        expect(rows.filter((row) => row.attributes('data-state') === 'open')).toHaveLength(1);
    });

    it('closes the controlled one from inside its panel and returns the focus', async () => {
        const page = await mounted();
        const outside = page.findAll('button').find((b) => b.text() === 'Open the notes')!;
        await outside.trigger('click');
        const done = page.findAll('button').find((b) => b.text() === 'Done')!;
        (done.element as HTMLButtonElement).focus();
        await done.trigger('click');
        await flushPromises();
        const notes = page
            .findAll('[data-slot="disclosure"]')
            .find((row) => row.text().includes('Handover notes'))!;
        expect(notes.attributes('data-state')).toBe('closed');
        expect(document.activeElement).toBe(notes.find('[data-slot="disclosure-trigger"]').element);
    });

    it('wraps one button in a heading', async () => {
        const page = await mounted();
        expect(page.find('h3 [data-slot="disclosure-trigger"]').exists()).toBe(true);
    });
});
