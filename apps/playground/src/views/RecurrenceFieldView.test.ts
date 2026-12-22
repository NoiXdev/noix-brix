import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import RecurrenceFieldView from './RecurrenceFieldView.vue';

enableAutoUnmount(afterEach);

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 40));

describe('the recurrence field page', () => {
    it('renders its sections, the English and the German wording', async () => {
        const page = mount(RecurrenceFieldView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('recurrence-field');
        expect(page.findComponent(FamilyPage).props('openStates')).toHaveLength(2);
        const text = page.text();
        expect(text).toContain('A rule in a form');
        expect(text).toContain('Weekly (every 2) on Monday and Wednesday, until 30 June 2027');
        expect(text).toContain('Every month on the third Monday');
        expect(text).toContain('FREQ=MONTHLY;BYMONTHDAY=1,15');
        expect(text).toContain('Jede 2. Woche am Montag und Mittwoch, bis 30. Juni 2027');
    });

    it('shows the course dates, the standing slot and the season opening', async () => {
        const page = mount(RecurrenceFieldView, { attachTo: document.body });
        await flushPromises();
        const text = page.text();
        expect(text).toContain('9 of 10 kept');
        expect(text).toContain('Closed');
        expect(text).toContain('Bench busy');
        expect(text).toContain('Every week on Saturday');
        expect(text).toContain('Every year on the last Saturday of March');
    });

    it('rewrites the weekday when the start moves', async () => {
        const page = mount(RecurrenceFieldView, { attachTo: document.body });
        await flushPromises();
        const move = page.findAll('button').find((b) => b.text() === 'Move the start')!;
        await move.trigger('click');
        await flushPromises();
        await settle();
        expect(page.text()).toContain('Start 2027-01-26, rule FREQ=WEEKLY;BYDAY=TU');
    });
});
