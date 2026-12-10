import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import CalloutView from './CalloutView.vue';

enableAutoUnmount(afterEach);

const mounted = async () => {
    const page = mount(CalloutView, { attachTo: document.body });
    await flushPromises();
    return page;
};

describe('the callout page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = await mounted();
        expect(page.findComponent(FamilyPage).props('family')).toBe('callout');
        const text = page.text();
        for (const title of ['The five tones', 'On a card', 'The banner', 'Announced', 'Usage']) {
            expect(text).toContain(title);
        }
    });

    it('draws all five tones and the banner', async () => {
        const page = await mounted();
        const tones = page.findAll('[data-slot="callout"]').map((el) => el.attributes('data-tone'));
        for (const tone of ['neutral', 'info', 'success', 'warning', 'danger']) {
            expect(tones).toContain(tone);
        }
        expect(page.find('[data-slot="callout"][data-variant="banner"]').exists()).toBe(true);
    });

    it('hides a callout the page dismisses, because the page holds the state', async () => {
        const page = await mounted();
        const before = page.findAll('[data-slot="callout"]').length;
        await page.find('[data-slot="callout-dismiss"]').trigger('click');
        expect(page.findAll('[data-slot="callout"]')).toHaveLength(before - 1);
    });

    it('inserts a callout with role status when the button is pressed', async () => {
        const page = await mounted();
        const region = page.find('[role="status"]');
        expect(region.exists()).toBe(true);
        expect(region.find('[data-slot="callout"]').exists()).toBe(false);
        const button = page.findAll('button').find((b) => b.text() === 'Book the job in')!;
        await button.trigger('click');
        expect(page.find('[role="status"] [data-slot="callout"]').exists()).toBe(true);
    });

    it('draws the three sizes, the display one without actions', async () => {
        const page = mount(CalloutView, { attachTo: document.body });
        await flushPromises();
        const callouts = page.findAll('[data-demo="callout-sizes"] [data-slot="callout"]');
        expect(callouts.map((callout) => callout.classes().includes('text-[15px]'))).toEqual([
            false,
            true,
            false,
        ]);
        expect(callouts[2]!.classes()).toContain('text-[22px]');
        expect(callouts[2]!.find('[data-slot="callout-actions"]').exists()).toBe(false);
    });
});
