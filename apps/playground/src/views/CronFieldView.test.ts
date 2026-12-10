import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import CronFieldView from './CronFieldView.vue';

enableAutoUnmount(afterEach);

describe('the cron field page', () => {
    it('renders its sections, the English and the German wording', async () => {
        const page = mount(CronFieldView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('cron-field');
        expect(page.findComponent(FamilyPage).props('openStates')).toHaveLength(2);
        const text = page.text();
        expect(text).toContain('A schedule in a form');
        expect(text).toContain('Monday to Friday at 07:30');
        expect(text).toContain('Hour: 25 is outside 0 to 23.');
        expect(text).toContain('Stunde: 25 liegt außerhalb von 0 bis 23.');
        expect(text).toContain('Montag bis Freitag um 07:30');
    });

    it('saves the normalised schedule, and refuses an invalid one', async () => {
        const page = mount(CronFieldView, { attachTo: document.body });
        await flushPromises();
        const form = page.find('form');
        const input = form.find<HTMLInputElement>('[data-slot="cron-field-input"]');
        await input.setValue('@daily');
        await form.trigger('submit');
        expect(form.text()).toContain('Last saved: 0 0 * * *');
        await input.setValue('0 0 * * 8');
        await form.trigger('submit');
        expect(form.text()).toContain('Last saved: refused: the schedule is not valid');
    });
});
